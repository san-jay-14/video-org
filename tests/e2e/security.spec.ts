import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

function filesUnder(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full) : [full];
  });
}

test("N3 the production build ships no secret values to the browser", () => {
  const secrets = [
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_ACCESS_TOKEN",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_ACCOUNT_ID",
    "E2E_PASSWORD",
  ].map((name) => [name, process.env[name]] as const);
  for (const [name, value] of secrets) expect(value, `${name} is set`).toBeTruthy();

  const files = filesUnder(".next/static").filter((f) => /\.(js|css|html|json|txt|map)$/.test(f));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const [name, value] of secrets) {
      expect(text.includes(value!), `${name} found in ${file}`).toBe(false);
    }
    // A service-role key is a JWT whose payload names that role.
    expect(/"role"\s*:\s*"service_role"/.test(text) || text.includes("eyJyb2xlIjoic2VydmljZV9yb2xl"), `service role JWT in ${file}`).toBe(false);
  }
});
