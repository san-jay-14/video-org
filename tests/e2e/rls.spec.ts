import { test, expect } from "@playwright/test";
import { anonClient, e2eUser, serviceClient, sql } from "./helpers/supabase";

const TABLES = ["profiles", "collections", "ads", "versions", "comments"] as const;
const service = serviceClient();

let e2eId: string;
let otherId: string;
let adId: string;
let versionId: string;
let otherCommentId: string;
const collectionIds: string[] = [];

test.beforeAll(async () => {
  const { userId } = await e2eUser();
  e2eId = userId;

  const { data: users } = await service.auth.admin.listUsers({ perPage: 200 });
  const other = users!.users.find((u) => u.id !== e2eId);
  if (!other) throw new Error("rls tests need a second user (run npm run check-env)");
  otherId = other.id;

  const ad = await service.from("ads").insert({ title: "__e2e__ rls ad" }).select().single();
  adId = ad.data!.id;
  const version = await service
    .from("versions")
    .insert({ ad_id: adId, number: 1, video_key: "__e2e__/none.webm", content_type: "video/webm" })
    .select()
    .single();
  versionId = version.data!.id;
  const comment = await service
    .from("comments")
    .insert({ version_id: versionId, author_id: otherId, body: "__e2e__ from someone else", timestamp_sec: 1 })
    .select()
    .single();
  otherCommentId = comment.data!.id;
});

test.afterAll(async () => {
  await service.from("ads").delete().eq("id", adId);
  if (collectionIds.length) await service.from("collections").delete().in("id", collectionIds);
});

test.describe("schema", () => {
  test("tables, policies, bucket and realtime publication exist", async () => {
    const tables = await sql<{ tablename: string; rowsecurity: boolean }>(
      "select tablename, rowsecurity from pg_tables where schemaname = 'public'",
    );
    for (const name of TABLES) {
      expect(tables.find((t) => t.tablename === name), `${name} exists`).toBeTruthy();
      expect(tables.find((t) => t.tablename === name)?.rowsecurity, `${name} has RLS`).toBe(true);
    }

    const policies = await sql<{ tablename: string }>(
      "select tablename from pg_policies where schemaname in ('public', 'storage')",
    );
    for (const name of [...TABLES, "objects"]) {
      expect(policies.some((p) => p.tablename === name), `${name} has a policy`).toBe(true);
    }

    const bucket = await sql<{ public: boolean }>("select public from storage.buckets where id = 'frames'");
    expect(bucket).toEqual([{ public: false }]);

    const published = await sql<{ tablename: string }>(
      "select tablename from pg_publication_tables where pubname = 'supabase_realtime'",
    );
    expect(published.map((p) => p.tablename)).toContain("comments");

    const identity = await sql<{ relreplident: string }>(
      "select relreplident from pg_class where oid = 'public.comments'::regclass",
    );
    expect(identity[0].relreplident).toBe("f");
  });
});

test.describe("anon without a session", () => {
  for (const table of TABLES) {
    test(`reads nothing from ${table}`, async () => {
      const { data, error } = await anonClient().from(table).select("*").limit(5);
      expect(error ? [] : data).toEqual([]);
    });
  }

  test("cannot insert", async () => {
    const { error } = await anonClient().from("collections").insert({ name: "__e2e__ anon" });
    expect(error).not.toBeNull();
  });

  test("cannot read the frames bucket", async () => {
    const { data } = await anonClient().storage.from("frames").list();
    expect(data ?? []).toEqual([]);
  });

  test("AC-03 public sign-up fails", async () => {
    const { data, error } = await anonClient().auth.signUp({
      email: `__e2e__signup-${Date.now()}@videorg.test`,
      password: "Throwaway-pass-12345",
    });
    if (data.user?.id) await service.auth.admin.deleteUser(data.user.id);
    expect(error).not.toBeNull();
  });
});

test.describe("signed-in teammate", () => {
  test("reads shared content", async () => {
    const { client } = await e2eUser();
    for (const table of ["ads", "versions", "comments"] as const) {
      const { data, error } = await client.from(table).select("id").limit(1);
      expect(error).toBeNull();
      expect(data!.length).toBe(1);
    }
    const { data: profiles } = await client.from("profiles").select("id");
    expect(profiles!.length).toBeGreaterThanOrEqual(2);
  });

  test("creates, renames and deletes a collection", async () => {
    const { client } = await e2eUser();
    const created = await client.from("collections").insert({ name: "__e2e__ crud" }).select().single();
    expect(created.error).toBeNull();
    collectionIds.push(created.data!.id);
    expect(created.data!.created_by).toBe(e2eId);

    const renamed = await client
      .from("collections")
      .update({ name: "__e2e__ crud renamed" })
      .eq("id", created.data!.id)
      .select()
      .single();
    expect(renamed.data!.name).toBe("__e2e__ crud renamed");

    const removed = await client.from("collections").delete().eq("id", created.data!.id).select();
    expect(removed.data).toHaveLength(1);
  });

  test("keeps ads when their collection is deleted", async () => {
    const { client } = await e2eUser();
    const collection = await client.from("collections").insert({ name: "__e2e__ keeps ads" }).select().single();
    collectionIds.push(collection.data!.id);
    await client.from("ads").update({ collection_id: collection.data!.id }).eq("id", adId);
    await client.from("collections").delete().eq("id", collection.data!.id);
    const ad = await client.from("ads").select("collection_id").eq("id", adId).single();
    expect(ad.data!.collection_id).toBeNull();
  });

  test("can comment as self but not as someone else", async () => {
    const { client } = await e2eUser();
    const mine = await client
      .from("comments")
      .insert({ version_id: versionId, body: "__e2e__ mine", timestamp_sec: 2 })
      .select()
      .single();
    expect(mine.error).toBeNull();
    expect(mine.data!.author_id).toBe(e2eId);

    const forged = await client
      .from("comments")
      .insert({ version_id: versionId, author_id: otherId, body: "__e2e__ forged", timestamp_sec: 3 });
    expect(forged.error).not.toBeNull();
  });

  test("can resolve another user's comment", async () => {
    const { client } = await e2eUser();
    const res = await client.from("comments").update({ resolved: true }).eq("id", otherCommentId).select();
    expect(res.data).toHaveLength(1);
    expect(res.data![0].resolved).toBe(true);
  });

  test("deleting another user's comment affects 0 rows", async () => {
    const { client } = await e2eUser();
    const res = await client.from("comments").delete().eq("id", otherCommentId).select();
    expect(res.error).toBeNull();
    expect(res.data).toEqual([]);
    const still = await service.from("comments").select("id").eq("id", otherCommentId);
    expect(still.data).toHaveLength(1);
  });

  test("uploads and deletes a frame in the private bucket", async () => {
    const { client } = await e2eUser();
    const path = `__e2e__/${Date.now()}.jpg`;
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const up = await client.storage.from("frames").upload(path, bytes, { contentType: "image/jpeg" });
    expect(up.error).toBeNull();
    const signed = await client.storage.from("frames").createSignedUrl(path, 60);
    expect(signed.data?.signedUrl).toBeTruthy();
    const del = await client.storage.from("frames").remove([path]);
    expect(del.error).toBeNull();
  });
});
