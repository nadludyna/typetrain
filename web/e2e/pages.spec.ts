// The GitHub Pages build, which no server answers: the Go program runs in a worker and the browser keeps the data. It is
// built as .github/workflows/pages.yml builds it and served as files, under a path as GitHub does.

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { startOver } from "./page.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
};

let dir = "";
let server: Server;
let site = "";

test.beforeAll(async () => {
  test.setTimeout(180_000); // the program is compiled for the browser
  dir = mkdtempSync(join(tmpdir(), "tt-pages-"));
  const go = (args: string[], env = {}) =>
    execFileSync("go", args, { encoding: "utf8", env: { ...process.env, ...env } });
  execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--mode", "pages", "--outDir", dir]);
  go(["-C", "..", "build", "-o", join(dir, "app.wasm"), "./cmd/typetrain"], { GOOS: "js", GOARCH: "wasm" });
  copyFileSync(join(go(["env", "GOROOT"]).trim(), "lib/wasm/wasm_exec.js"), join(dir, "wasm_exec.js"));
  server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname.replace(/^\/typetrain\//, "");
    const file = join(dir, path || "index.html");
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  site = `http://localhost:${(server.address() as AddressInfo).port}/typetrain/`;
});

test.afterAll(() => {
  server?.close();
  rmSync(dir, { recursive: true, force: true });
});

const text = (page: Page) => page.locator("[data-text] > span[data-m='0']");

/** typeRound types what is shown until the round's numbers are there. */
async function typeRound(page: Page) {
  const numbers = page.locator("[data-last-round]");
  for (let tries = 0; tries < 40 && !(await numbers.count()); tries++) {
    for (const c of await text(page).allTextContents()) {
      await page.keyboard.press(c === " " ? "Space" : c);
      await page.waitForTimeout(30);
    }
    await expect(page.getByRole("region", { name: "Text to type" })).toHaveAttribute("aria-busy", "false");
  }
  await expect(numbers).toBeVisible();
}

/** says waits for the stats, open on the page, to say this. */
const says = (page: Page, text: string) =>
  expect(page.getByRole("region", { name: "Practice Stats" }).getByText(text)).toBeVisible();

test("on GitHub Pages a round stays after a reload, and another tab shows it and what is erased there", async ({
  page,
  context,
}) => {
  test.slow(); // a whole round at a human pace, beside the other tests
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await context.addInitScript(() => {
    localStorage.setItem("tt.checkedIn", "true");
    localStorage.setItem("tt.screen", '"practice"');
  });
  await page.goto(site);
  await expect(text(page).first()).toBeVisible();
  await typeRound(page);
  await page.reload();
  await expect(text(page).first()).toBeVisible();
  await page.keyboard.press("Backquote");
  await says(page, "1 round");

  const other = await context.newPage();
  await other.goto(site);
  await expect(text(other).first()).toBeVisible();
  await other.keyboard.press("Backquote");
  await says(other, "1 round");
  await (await startOver(other)).getByRole("button", { name: "Reset all" }).click();
  await says(other, "Finish a round");
  // back to the first tab
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await says(page, "Finish a round");
  expect(errors).toEqual([]);
});
