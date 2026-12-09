// The ref perf.ts and look.ts compare against: "main" is the local branch, which in a clone that only fetches
// stays where it was cloned, so "this code against main" can measure days of others' work as this change's.

import { execFileSync } from "node:child_process";

const git = (cwd: string, ...a: string[]) => execFileSync("git", a, { cwd, stdio: "pipe" }).toString().trim();

/** stale says why ref is not what it names: a local branch behind the branch it tracks. Undefined for one up to
 * date, a remote branch, a tag or a commit. */
export function stale(ref: string, cwd: string): string | undefined {
  let upstream: string;
  try {
    upstream = git(cwd, "rev-parse", "--abbrev-ref", `${ref}@{upstream}`);
  } catch {
    return undefined; // tracks nothing: taken as named
  }
  const behind = Number(git(cwd, "rev-list", "--count", `${ref}..${upstream}`));
  if (!behind) return undefined;
  return `${ref} is ${behind} commit${behind === 1 ? "" : "s"} behind ${upstream}: pull it, or pass --against ${upstream}`;
}
