# Rules for AI agents on typeTrain

`AGENTS.local.md`, if present, overrides this file.

## Work
- One topic = one branch from fresh `main` = one PR. Never push to `main`.
- Ask before adding a dependency, removing or adding a feature, or changing a mode's algorithm.
- Reproduce a bug with a failing test first, then fix it, then show the test passing.
- README, repo settings and the social preview follow the profile repo, [nadludyna/nadludyna](https://github.com/nadludyna/nadludyna); read its `AGENTS.md` before changing them.

## Run and check
- Run: `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` → http://localhost:3000. Hot reload: `npm run dev` in `web/`. `DATABASE_URL=postgres://…` keeps data in PostgreSQL, otherwise in memory.
- Before a PR: quick checks only. In `web/`: `npx svelte-check --fail-on-warnings`, `npx biome check .`, `npx knip`, `npx vitest run`, plus the browser tests of what you touched (`npx playwright test -g "<name>"`). `go test ./...` when Go changed. CI runs the rest.
- Quote only output you have read.
- Code that runs on every key press: measure against `main` (`node e2e/perf.ts --against main`). CI fails the typing screen over 15 % slow frames.
- Word selection changes: `go run ./tools/sim` before and after; `go run ./tools/sim -write data/simulation.md` puts the new tables into the doc.
- Any UI change: look at the changed screen yourself at 1320×660 and 1920 (`node e2e/look.ts --only <state>`). A phone types only with a keyboard attached, so it is not polished by hand: look.ts's layout check catches what breaks at 390, and you look at a phone only when the screen without a keyboard changes. In the PR: before/after photos and two lines, what you checked and what you found.

## Interface
- Every element earns its place: it shows something the typist acts on, or it goes.
- Text and keyboard stay put on every screen; nothing pushes its neighbours.
- One scale for the whole page.
- No dropdowns: a scroll picker for many options, a segmented control for two to four.
- Dark theme stays dark. Space separates groups, not divider lines.
- A key press moves only the caret, and the text a line at a time.
- Motion: only `transform` and `opacity`, the one easing `EASE` (`core/motion.ts`), none with reduced motion. The caret is Monkeytype's: its fast smooth caret (85 ms, a gentle in-out), its blink, its size.
- UI text is final in en/pl/ru (`web/src/core/texts/`), no placeholders.

## Code
- Tunable numbers go in `internal/config`.
- Delete data only when the user asks; otherwise mark it deleted.
- Call the server only through `core/api.ts`. No new `as` except where external data enters.
- Commits and PRs in English: imperative subject, point first, one topic each. Comments say why, not history.

## Shared with every nadludyna project

Word for word the rules in the profile's [AGENTS.md](https://github.com/nadludyna/nadludyna/blob/main/AGENTS.md) ("Working in this repo"): change them there and here together.

- **Ask about forks, not steps.** A clear task is done and shown, not announced. Ask only where there is a real choice (what to build, a design direction, a name for something new: a project, a feature, a mode) or before anything hard to undo (deleting, publishing, a release): once, with a recommendation. Rewording a label that is already there, so that it fits, is not a fork: do it and say so in the summary.
- **The agent merges its own work.** Work goes through a pull request; once its checks are green and the diff, read again, does what was asked, the agent squash-merges it. Green CI shows nothing broke, not that the right thing was done: that re-read is the agent's job. Talk about the change in plain words, not by PR number.
