import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 15_000,
  expect: { timeout: 4_000 },
  forbidOnly: true,
  retries: 0,
  reporter: [["line"], ["json", { outputFile: "test-results/results.json" }]],
  use: {
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    screenshot: "on",
    viewport: { width: 1000, height: 640 },
  },
});
