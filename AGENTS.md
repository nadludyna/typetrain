# Rules for AI agents working on typeTrain

- **Be concise.** Code, comments and commits are in English.
- **Settle unclear terms, data or flow before writing code.**
- **Write plainly.** Commits, PRs, comments and docs: the point first, in normal technical English. Commit subject = imperative verb + what (+ where), one topic per commit. Don't copy the riddle style of older commits ("focus: while you type, all but the text steps back"); write "Dim everything except the text while typing".
- **Run locally:** `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` → http://localhost:3000. For the page with hot reload: `npm run dev` in `web/`. With `DATABASE_URL=postgres://…` data is stored in PostgreSQL, otherwise in memory.
- **Before a PR, run the quick checks only** (seconds): in `web/`, `npx svelte-check --fail-on-warnings`, `npx biome check .`, `npx knip`, `npx vitest run`; `go test ./...` when Go changed; the browser tests of what you touched (`npx playwright test -g "<name>"`). CI runs everything on the pull request: do not repeat its ten minutes locally. `go run ./tools/check` is the whole set, for a failure CI shows that you cannot find otherwise. Where Playwright's own browser is missing (a cloud session), point it at another Chromium: `TT_CHROMIUM=/opt/pw-browsers/chromium go run ./tools/check`; `look.ts` and `perf.ts` read the same variable.
- **A failure or a flake in CI: look before you guess.** Download `trace.zip` from the run's `browser-checks` artifact (`gh api repos/nadludyna/typetrain/actions/runs/<run>/artifacts`, then `…/artifacts/<id>/zip`) and look at its frames (`screencast/`) and `error-context.md`, then form a theory. In a cloud session the artifact's storage host (`*.blob.core.windows.net`, named in the proxy's refusal) has to be allowed first.
- **Follow `DESIGN.md` for interface changes** and check the result against it before showing it.
- **Look at every interface change.** Photograph the screen you changed, `node e2e/look.ts --only <state>` in `web/`, and look at it: nothing sticks out, overlaps, jumps or leaves an empty hole; the layout check it prints must find nothing. Put the after photo in the PR. Photograph every screen (`node e2e/look.ts --against origin/main`, minutes) only for a change to what every screen shares: the frame, the header, the footer, the scaling.
- **Read the output before you report it.** Never write "clean", "passed" or a number you did not read in the tool's full output (`tail` hides errors printed above it).
- **Put every tunable number in `internal/config`.**
- **Comments explain why, not history.** History is in git.
- **Code that runs on every key press** (what a key changes on the typing screen: the caret, the text, the keyboard's highlight, the live numbers): measure performance against `main` before the PR: `node e2e/perf.ts --against main` in `web/`. Other changes to the typing screen need no measuring.
- **Word selection changes:** show `go run ./tools/sim` output before and after.
- **Ask before** adding a dependency, changing a mode's algorithm, or removing or adding a feature.
- **One topic = one branch from fresh `main` = one PR.** Never push to `main`.
- **PR description:** what changed, what else it affects, how it was checked (commands and numbers).
- **Use the project's terms.** Names follow `DESIGN.md` and the words already shown on the page. If a term and an identifier don't match, raise it instead of working around it.
- **Before changing an engine or a mode,** read its tests and its `git log` to understand why it works that way.
- **Delete data only where the user asked for it** (resetting progress). Everywhere else, mark it as deleted instead of dropping it.
- **Prototype, then rewrite.** When unsure about an interface, build throwaway variants first. Then rewrite the chosen one to these rules; never copy the prototype code as is.
- **Order changes bigger than one PR by dependency.** Shared code first. Additive changes first (a new migration, a new component), destructive last (dropping a column, changing the API).
- **No comments that excuse a workaround.** Fix the adapter, or cover the edge case with a test.
- **TypeScript:** in the page (`web/src`), use `as` only where external data enters (`core/api.ts`, `core/stored.ts`). Tests and `e2e/` narrow what they read from the page with `as const`, `querySelector<T>` or `instanceof`; `as` only where no type can be known (a global on `window`). `interface extends`, not `&`; no magic strings for routes and keys.
- **Call the server only through `core/api.ts`** and handle every promise. Put new `$effect`s in a `.svelte.ts` module, not in a component.
- **Leave files no worse.** In any file you touch, add no new `as`, no new effect in a component, no new warning.
- **Reproduce a bug before fixing it.** Write a failing test or e2e check first, then fix it, then show the same check passing.
- **Save context.** Hand searches, logs and self-contained tasks to sub-agents. Write decisions into the repo before `/compact`.
- **Shared kit.** The README layout, repo settings, topics, description and social preview follow the profile repo, [nadludyna/nadludyna](https://github.com/nadludyna/nadludyna); read its `AGENTS.md` before changing any of them.
- **`AGENTS.local.md`**, if present, contains the maintainer's personal rules and overrides this file.

## Shared with every nadludyna project

Word for word the rules in the profile's [AGENTS.md](https://github.com/nadludyna/nadludyna/blob/main/AGENTS.md) ("Working in this repo"): change them there and here together.

- **Ask about forks, not steps.** A clear task is done and shown, not announced. Ask only where there is a real choice (what to build, a design direction, a name for something new: a project, a feature, a mode) or before anything hard to undo (deleting, publishing, a release): once, with a recommendation. Rewording a label that is already there, so that it fits, is not a fork: do it and say so in the summary.
- **The agent merges its own work.** Work goes through a pull request; once its checks are green and the diff, read again, does what was asked, the agent squash-merges it. Green CI shows nothing broke, not that the right thing was done: that re-read is the agent's job. Talk about the change in plain words, not by PR number.
