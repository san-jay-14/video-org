// Removes everything the tests created: ads and collections whose name starts with __e2e__,
// their R2 videos and their Storage images. Safe to re-run. Usage: npm run cleanup:e2e
import { createClient } from "@supabase/supabase-js";
import { DeleteObjectsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";

const PREFIX = "__e2e__";

async function cleanup() {
  const env = process.env;
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const chunk = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

  const { data: ads, error } = await db.from("ads").select("id").like("title", `${PREFIX}%`);
  if (error) throw error;
  const adIds = ads.map((a) => a.id);

  const { data: versions } = adIds.length
    ? await db.from("versions").select("id, video_key, thumb_path").in("ad_id", adIds)
    : { data: [] };
  const versionIds = versions.map((v) => v.id);
  const { data: comments } = versionIds.length
    ? await db.from("comments").select("frame_path").in("version_id", versionIds).not("frame_path", "is", null)
    : { data: [] };

  // R2: every video of a test ad, plus anything under the test prefix.
  const r2Keys = new Set(versions.map((v) => v.video_key));
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: env.R2_BUCKET, Prefix: `${PREFIX}/` }));
  listed.Contents?.forEach((o) => r2Keys.add(o.Key));
  for (const keys of chunk([...r2Keys], 1000)) {
    await s3.send(
      new DeleteObjectsCommand({ Bucket: env.R2_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }),
    );
  }

  // Storage: thumbnails, comment frames and the test folder.
  const paths = new Set([...versions.map((v) => v.thumb_path), ...comments.map((c) => c.frame_path)].filter(Boolean));
  const folder = await db.storage.from("frames").list(PREFIX, { limit: 1000 });
  folder.data?.forEach((f) => paths.add(`${PREFIX}/${f.name}`));
  for (const batch of chunk([...paths], 100)) await db.storage.from("frames").remove(batch);

  if (adIds.length) await db.from("ads").delete().in("id", adIds);
  await db.from("collections").delete().like("name", `${PREFIX}%`);

  return { ads: adIds.length, r2Objects: r2Keys.size, storageFiles: paths.size };
}

const result = await cleanup();
console.log(`Removed ${result.ads} ads, ${result.r2Objects} R2 objects, ${result.storageFiles} stored images.`);
