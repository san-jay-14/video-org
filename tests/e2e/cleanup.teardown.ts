import { test as teardown } from "@playwright/test";
import { execFileSync } from "node:child_process";

teardown("remove __e2e__ data from the database, R2 and Storage", () => {
  execFileSync(process.execPath, ["scripts/cleanup-e2e.mjs"], { stdio: "inherit" });
});
