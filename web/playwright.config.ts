import { defineConfig } from "@playwright/test";

// The browser checks: real rounds typed in a real browser against the built
// page served by the Go server (npx playwright test). TT_BROWSER=msedge
// or chrome uses an installed browser where Playwright's Chromium is missing;
// TT_CHROMIUM names a Chromium to run instead (a cloud session has one of
// another version, which Playwright does not find by itself).
const PORT = Number(process.env.TT_PORT) || 3100; // another port lets two checkouts run at once

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  retries: 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.TT_BROWSER || undefined,
    launchOptions: { executablePath: process.env.TT_CHROMIUM || undefined },
    viewport: { width: 1366, height: 820 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run build && go -C .. run ./cmd/typetrain`,
    env: { ADDR: `localhost:${PORT}` },
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
