import { defineConfig } from "@playwright/test";

// The browser checks: real rounds typed in a real browser against the built
// page served by the Go server (npx playwright test). TT_BROWSER=msedge
// or chrome uses an installed browser where Playwright's Chromium is missing;
// TT_CHROMIUM names a Chromium to run instead (a cloud session has one of
// another version, which Playwright does not find by itself).
// A test with @full in its title says a thing again in one more window, theme
// or language (e2e/full.ts): --grep-invert @full leaves those out, as a pull
// request does.
const PORT = Number(process.env.TT_PORT) || 3100; // another port lets two checkouts run at once

const CI = !!process.env.CI;
// how often the screen may change is a matter of safety: a test of it never passes by a second try
const FLASHES = /twice a second|blink|more often/;

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  // most tests wait for the typist's pauses, not for the processor: CI's four cores take four at a time
  workers: CI ? 4 : undefined,
  reporter: CI ? "github" : "list",
  projects: [
    { name: "flashes", grep: FLASHES, retries: 0 },
    // the words of a round come by chance: a test that fails once and then passes is reported as flaky
    {
      name: "page",
      grepInvert: FLASHES,
      retries: CI ? 1 : 0,
      use: { trace: CI ? "on-first-retry" : "retain-on-failure" }, // to record every test costs a third of the time
    },
  ],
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
