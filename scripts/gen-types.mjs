// Regenerates src/lib/db-types.ts from the live schema. Usage: npm run gen-types
import fs from "node:fs";

const { SUPABASE_PROJECT_REF: ref, SUPABASE_ACCESS_TOKEN: token } = process.env;
const res = await fetch(
  `https://api.supabase.com/v1/projects/${ref}/types/typescript?included_schemas=public`,
  { headers: { Authorization: `Bearer ${token}` } },
);
if (!res.ok) throw new Error(`Type generation failed: HTTP ${res.status}`);
const { types } = await res.json();
fs.writeFileSync("src/lib/db-types.ts", types);
console.log("wrote src/lib/db-types.ts");
