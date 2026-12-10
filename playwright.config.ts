import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

const port = 3100;
const storageState = ".auth/e2e.json";

export default defineConfig({
  testDir: "tests",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    { name: "setup", testDir: "tests/e2e", testMatch: /auth\.setup\.ts/ },
    {
      name: "e2e",
      testDir: "tests/e2e",
      testIgnore: /auth\.setup\.ts/,
      use: { storageState },
      dependencies: ["setup"],
    },
    { name: "shots", testDir: "tests/shots", use: { storageState }, dependencies: ["setup"] },
  ],
  webServer: {
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}/login`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
