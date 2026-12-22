// What perf.ts and look.ts share: their options, and building and serving this code and the git ref beside it.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const repo = fileURLToPath(new URL("../..", import.meta.url));
const windows = process.platform === "win32";

/** args is the options of the command: { port: "3000", bare: "1" } for --port 3000 --bare. */
export const args: Record<string, string> = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split("--")
    .filter(Boolean)
    .map((a) => a.trim().split(/\s+/))
    .map(([k = "", v]) => [k, v ?? "1"]),
);

/** HERE is the name of this code's side. */
export const HERE = "this code";

/** Side is one version of the site, built: this code, or the ref it is compared with. */
export interface Side {
  name: string;
  tree: string;
  server: string;
}

const git = (cwd: string, ...a: string[]) => execFileSync("git", a, { cwd, stdio: "pipe" }).toString().trim();

/** stale says why ref is not what it names: a local branch behind the branch it tracks, as "main" is in a clone that only
 * fetches. Undefined for one up to date, a remote branch, a tag or a commit. */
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

/** build makes the page and the server of the code in tree. */
function build(tree: string, server: string) {
  const web = join(tree, "web");
  const npm = (...a: string[]) =>
    execFileSync(windows ? "npm.cmd" : "npm", a, { cwd: web, stdio: "inherit", shell: true });
  if (!existsSync(join(web, "node_modules"))) npm("ci");
  npm("run", "build");
  execFileSync("go", ["build", "-o", server, "./cmd/typetrain"], { cwd: tree, stdio: "inherit" });
}

/** answers says whether a server of the site runs on the port. */
async function answers(port: number) {
  try {
    return (await fetch(`http://localhost:${port}/api/layout`)).ok;
  } catch {
    return false;
  }
}

const busy = (port: number) => `something already serves :${port}: stop it and run again`;

/** sides builds the ref of --against, if there is one, and this code, and runs `use` with them. What it made is gone at
 * the end. The port they are to be served on must be free. */
export async function sides(port: number, use: (all: Side[]) => Promise<void>) {
  const wrong = (args.against && stale(args.against, repo)) || ((await answers(port)) && busy(port));
  if (wrong) {
    console.error(wrong);
    process.exit(1);
  }
  const dir = mkdtempSync(join(tmpdir(), "typetrain-"));
  // Windows starts a program only by a name that ends in .exe
  const side = (name: string, tree: string, file: string): Side => ({
    name,
    tree,
    server: join(dir, windows ? `${file}.exe` : file),
  });
  const here = side(HERE, repo, "server");
  const base = args.against ? side(args.against, join(dir, "base"), "base-server") : undefined;
  const run = async (all: Side[]) => {
    for (const s of all) build(s.tree, s.server);
    await use(all);
  };
  try {
    if (!base) return await run([here]);
    git(repo, "worktree", "add", "--detach", base.tree, base.name);
    try {
      await run([base, here]);
    } finally {
      git(repo, "worktree", "remove", "--force", base.tree);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** serve runs a side's server on the port while `use` works with it. */
export async function serve({ tree, server }: Side, port: number, use: () => Promise<void>) {
  const until = async (ok: () => Promise<boolean>) => {
    for (let i = 0; i < 300; i++) {
      if (await ok()) return;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`the server on :${port} did not start or stop in a minute`);
  };
  if (await answers(port)) throw new Error(busy(port)); // started during the build: its pages are not this side's
  const running = spawn(server, [], {
    cwd: tree,
    env: { ...process.env, ADDR: `localhost:${port}` },
    stdio: "ignore",
  });
  let failed: Error | undefined;
  running.on("error", (err) => {
    failed = err;
  });
  running.on("exit", () => {
    failed ??= new Error(`the server on :${port} stopped: is the port taken?`);
  });
  try {
    await until(async () => {
      if (failed) throw failed;
      return answers(port);
    });
    await use();
  } finally {
    running.kill();
    await until(async () => !(await answers(port)));
  }
}
