import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { stale } from "./sides.ts";

const git = (cwd: string, ...a: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd, stdio: "pipe" })
    .toString()
    .trim();

/** clone is a repository whose main is a clone's, with the origin's main some commits ahead once fetched. */
function clone(ahead: number) {
  const dir = mkdtempSync(join(tmpdir(), "tt-ref-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const origin = join(dir, "origin");
  git(dir, "init", "-q", "-b", "main", origin);
  git(origin, "commit", "-q", "--allow-empty", "-m", "first");
  git(dir, "clone", "-q", origin, "here");
  const here = join(dir, "here");
  for (let i = 0; i < ahead; i++) git(origin, "commit", "-q", "--allow-empty", "-m", `next ${i}`);
  git(here, "fetch", "-q", "origin");
  return here;
}

test("a main behind the origin's is named stale, with how far behind", () => {
  expect(stale("main", clone(3))).toMatch(/main is 3 commits behind origin\/main/);
});

test("a main up to date, the origin's own and a commit are measured as named", () => {
  const here = clone(0);
  expect(stale("main", here)).toBeUndefined();
  const behind = clone(2);
  expect(stale("origin/main", behind)).toBeUndefined();
  expect(stale(git(behind, "rev-parse", "HEAD"), behind)).toBeUndefined();
});
