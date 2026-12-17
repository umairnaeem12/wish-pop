import { defineConfig } from "@playwright/test";

// The dev server is started separately, so there is no webServer block.
export default defineConfig({
  testDir: "e2e",
  // .e2e.ts keeps these out of vitest, which picks up *.spec.ts and *.test.ts.
  testMatch: "**/*.e2e.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [["list"]],
  // Creates real test users in Supabase and deletes them when the run ends.
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: { browserName: "chromium", viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true },
      // The signed-in money flow runs once, on desktop.
      testIgnore: "**/flow.e2e.ts",
    },
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
  ],
});
