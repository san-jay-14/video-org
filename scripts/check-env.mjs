// Live checks for every external service. Safe to re-run. Never prints secret values.
// Usage: npm run check-env   (loads .env.local through node --env-file)
import fs from "node:fs";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  PutBucketCorsCommand,
} from "@aws-sdk/client-s3";

const env = process.env;
const APP_NAME = "Videorg";
const TEAM = [{ email: "admin@videorg.test", name: "Admin" }];
const E2E = { email: "e2e@videorg.test", name: "E2E Test" };

let failed = false;
const pass = (name, note = "") => console.log(`PASS  ${name}${note ? ` (${note})` : ""}`);
const fail = (name, why) => {
  failed = true;
  console.log(`FAIL  ${name}: ${why}`);
};

async function check(name, fn) {
  try {
    const note = await fn();
    pass(name, note);
    return true;
  } catch (err) {
    fail(name, err instanceof Error ? err.message : String(err));
    return false;
  }
}

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_PROJECT_REF",
  "SUPABASE_ACCESS_TOKEN",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "MAX_UPLOAD_MB",
];
const missing = required.filter((k) => !env[k]?.trim());
if (missing.length) {
  console.log(`FAIL  env: missing ${missing.join(", ")}`);
  process.exit(1);
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(supabaseUrl, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(supabaseUrl, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

const mgmt = (path, init = {}) =>
  fetch(`https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
  });

function setEnvLocal(key, value) {
  const file = ".env.local";
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (i === -1) lines.push(`${key}=${value}`);
  else lines[i] = `${key}=${value}`;
  fs.writeFileSync(file, lines.join("\n"));
}

function readCredentials() {
  if (!fs.existsSync(".credentials.local")) return {};
  return Object.fromEntries(
    fs
      .readFileSync(".credentials.local", "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes(" : "))
      .map((l) => l.split(" : ").map((s) => s.trim())),
  );
}

function writeCredentials(creds) {
  const body = Object.entries(creds)
    .map(([email, pw]) => `${email} : ${pw}`)
    .join("\n");
  fs.writeFileSync(".credentials.local", `# ${APP_NAME} logins. Never commit.\n${body}\n`);
}

const generatePassword = () => crypto.randomBytes(15).toString("base64url").slice(0, 20);

// 1. Supabase
await check("supabase: reachable with anon key", async () => {
  const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}; check NEXT_PUBLIC_SUPABASE_URL and the anon key`);
});

await check("supabase: service-role key can list users", async () => {
  const { error } = await admin.auth.admin.listUsers({ perPage: 1 });
  if (error) throw new Error(`${error.message}; check SUPABASE_SERVICE_ROLE_KEY`);
});

// 2. R2 round trip
await check("r2: put, get and delete an object", async () => {
  const Key = "__e2e__/check.txt";
  const Body = `check ${Date.now()}`;
  await s3.send(new PutObjectCommand({ Bucket: env.R2_BUCKET, Key, Body, ContentType: "text/plain" }));
  const got = await s3.send(new GetObjectCommand({ Bucket: env.R2_BUCKET, Key }));
  if ((await got.Body.transformToString()) !== Body) throw new Error("read back a different body");
  await s3.send(new DeleteObjectCommand({ Bucket: env.R2_BUCKET, Key }));
});

// 3. R2 CORS
const cors = JSON.parse(fs.readFileSync("scripts/r2-cors.json", "utf8"));
const corsOk = await check("r2: CORS applied", async () => {
  await s3.send(new PutBucketCorsCommand({ Bucket: env.R2_BUCKET, CORSConfiguration: cors }));
});
if (!corsOk) {
  console.log("      Paste this into R2, bucket Settings, CORS Policy:");
  console.log(JSON.stringify(cors.CORSRules, null, 2));
}

// 4. Migration
const tablesExist = async () => {
  const res = await fetch(`${supabaseUrl}/rest/v1/ads?select=id&limit=1`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });
  return res.ok;
};
await check("supabase: migration 0001 applied", async () => {
  if (await tablesExist()) return "already present";
  const sql = fs.readFileSync("supabase/migrations/0001_init.sql", "utf8");
  const res = await mgmt("/database/query", { method: "POST", body: JSON.stringify({ query: sql }) });
  if (!res.ok) throw new Error(`Management API HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  // PostgREST caches the schema; give it a moment to reload.
  for (let i = 0; i < 10; i++) {
    if (await tablesExist()) return "applied";
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("SQL ran but the tables are not visible through the API");
});

// Later migrations are written to be repeatable, so they are applied every time.
const later = fs.readdirSync("supabase/migrations").filter((f) => /^000[2-9]_.*\.sql$/.test(f)).sort();
for (const file of later) {
  await check(`supabase: migration ${file.slice(0, 4)} applied`, async () => {
    const sql = fs.readFileSync(`supabase/migrations/${file}`, "utf8");
    const res = await mgmt("/database/query", { method: "POST", body: JSON.stringify({ query: sql }) });
    if (!res.ok) throw new Error(`Management API HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return "applied";
  });
}

// 5 and 7. Users
await check("supabase: team and e2e users exist", async () => {
  const creds = readCredentials();
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (error) throw new Error(error.message);
  const existing = new Map(data.users.map((u) => [u.email, u]));
  const created = [];

  for (const person of [...TEAM, E2E]) {
    const user = existing.get(person.email);
    if (user && creds[person.email]) continue;

    const password = generatePassword();
    if (user) {
      const { error: e } = await admin.auth.admin.updateUserById(user.id, { password });
      if (e) throw new Error(`${person.email}: ${e.message}`);
    } else {
      const { error: e } = await admin.auth.admin.createUser({
        email: person.email,
        password,
        email_confirm: true,
        user_metadata: { display_name: person.name },
      });
      if (e) throw new Error(`${person.email}: ${e.message}`);
    }
    creds[person.email] = password;
    created.push(person.email);
  }

  writeCredentials(creds);
  setEnvLocal("E2E_EMAIL", E2E.email);
  setEnvLocal("E2E_PASSWORD", creds[E2E.email]);
  setEnvLocal("NEXT_PUBLIC_APP_NAME", APP_NAME);
  return created.length ? `created or reset ${created.length}; logins in .credentials.local` : "already present";
});

// 6. Sign-ups
await check("supabase: public sign-up disabled", async () => {
  const res = await mgmt("/config/auth", { method: "PATCH", body: JSON.stringify({ disable_signup: true }) });
  if (!res.ok) throw new Error(`Management API HTTP ${res.status}; check SUPABASE_ACCESS_TOKEN`);
  const probe = `__e2e__signup-${Date.now()}@videorg.test`;
  const { data, error } = await anon.auth.signUp({ email: probe, password: generatePassword() });
  if (!error) {
    if (data.user?.id) await admin.auth.admin.deleteUser(data.user.id);
    throw new Error("anon sign-up still succeeds");
  }
});

console.log(failed ? "\nSome checks failed." : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
