import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

const port = 3100;
const storageState = ".auth/e2e.json";

export default defineConfig({
  testDir: "tests",
  fullyParallel: false,
  workers: 1,
  // Supabase and R2 are remote; a single round trip from CI or a laptop can take a second.
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    // Headless Chromium draws WebGL in software, where the glass engine's endless spring animation saturates the main thread.
    // Reduced motion is a supported mode of the kit: the glass is still drawn, but nothing keeps animating at rest.
    reducedMotion: "reduce",
  },
  projects: [
    { name: "setup", testDir: "tests/e2e", testMatch: /auth\.setup\.ts/, teardown: "cleanup" },
    { name: "cleanup", testDir: "tests/e2e", testMatch: /cleanup\.teardown\.ts/ },
    {
      name: "e2e",
      testDir: "tests/e2e",
      testIgnore: /(auth\.setup|cleanup\.teardown)\.ts/,
      use: { storageState },
      dependencies: ["setup"],
    },
    { name: "shots", testDir: "tests/shots", use: { storageState }, dependencies: ["setup"] },
    { name: "shots-dark", testDir: "tests/shots", use: { storageState, colorScheme: "dark" }, dependencies: ["setup"] },
  ],
  webServer: {
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}/login`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
