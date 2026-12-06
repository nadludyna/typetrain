# Rules for AI agents working on typeTrain

`AGENTS.local.md`, if present, contains the maintainer's personal rules and overrides this file.

## Writing

- **Write plainly.** Code, comments, commits and PRs in English, the point first. Commit subject = imperative verb + what (+ where), one topic per commit. Don't copy the riddle style of older commits ("focus: while you type, all but the text steps back"); write "Dim everything except the text while typing".
- **Use the words the page uses** (`web/src/core/texts/en.ts`) for names. If a term and an identifier don't match, raise it instead of working around it.
- **Comments explain why, not history.** History is in git. No comments that excuse a workaround: fix the adapter, or cover the edge case with a test.
- **PR description:** what changed, what else it affects, how it was checked (commands and numbers).

## Workflow

- **Ask before** adding a dependency, changing a mode's algorithm, or removing or adding a feature.

- **Reproduce a bug before fixing it.** Write a failing test or e2e check first, then fix it, then show the same check passing.
- **One topic = one branch from fresh `main` = one PR.** Never push to `main`. Small changes about the same thing go together in one PR, not one PR each.
- **Shared kit.** The README layout, repo settings, topics, description and social preview follow the profile repo, [nadludyna/nadludyna](https://github.com/nadludyna/nadludyna); read its `AGENTS.md` before changing any of them.

## Run and check

- **Run locally:** `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` → http://localhost:3000. For the page with hot reload: `npm run dev` in `web/`. With `DATABASE_URL=postgres://…` data is stored in PostgreSQL, otherwise in memory.
- **Before a PR, run the quick checks only** (seconds): in `web/`, `npx svelte-check --fail-on-warnings`, `npx biome check .`, `npx knip`, `npx vitest run`; `go test ./...` when Go changed; the browser tests of what you touched (`npx playwright test -g "<name>"`). CI runs everything on the pull request: do not repeat its ten minutes locally. `go run ./tools/check` is the whole set, for a failure CI shows that you cannot find otherwise (`-quick` leaves out the browser checks). Where Playwright's own browser is missing (a cloud session), point it at another Chromium: `TT_CHROMIUM=/opt/pw-browsers/chromium go run ./tools/check`; `look.ts` and `perf.ts` read the same variable.
- **Read the output before you report it.** Never write "clean", "passed" or a number you did not read in the tool's full output (`tail` hides errors printed above it).
- **A failure or a flake in CI: look before you guess.** Download `trace.zip` from the run's `browser-checks` artifact (`gh api repos/nadludyna/typetrain/actions/runs/<run>/artifacts`, then `…/artifacts/<id>/zip`) and look at its frames (`screencast/`) and `error-context.md`, then form a theory. In a cloud session the artifact's storage host (`*.blob.core.windows.net`, named in the proxy's refusal) has to be allowed first.
- **Code that runs on every key press** (what a key changes on the typing screen: the caret, the text, the keyboard's highlight, the live numbers): measure performance against `main` before the PR: `node e2e/perf.ts --against main` in `web/`. Other changes to the typing screen need no measuring.
- **Word selection changes:** show `go run ./tools/sim` output before and after; `go run ./tools/sim -write data/simulation.md` puts the new tables into the doc.

## Interface

- **Same place on every screen.** The text and the keyboard stand where they stand on every other screen. Nothing appears, disappears or resizes in a way that pushes its neighbours.
- **One scale.** The whole page scales with the window in one proportion: browser zoom changes nothing on a big screen, nothing jumps at a threshold, and a small window shrinks everything until it is narrow enough to reflow.
- **No dropdowns.** Many options: an in-place picker you scroll or step through. Two to four: a segmented control.
- **Every element earns its place:** it shows something the typist acts on, or it goes. Show with bars, colour, position and key chips; text is short labels, not sentences. No divider lines: space sets groups apart.
- **Same kind of control, same look:** height, padding, key chips and states. A key or key combination is one chip: `tab`, `alt+k`.
- **Dark theme stays dark:** no bright surfaces.
- **Motion** only when something appears, leaves, or is the one key the screen waits for. Only `transform` and `opacity`; short, never a wait for its own sake; the one easing, `EASE` in `core/motion.ts`; none with reduced motion.
- **A key press moves only the caret.** Everything else it touches (the letter's colour, the highlighted key, the hand, the progress) jumps straight to its place; nothing flashes over a typed letter. CI fails the typing screen over 15 % slow frames (`e2e/perf.ts`).
- **No round without a keyboard.** A phone shows the name and that the page needs a keyboard, nothing else; the first key of a connected keyboard brings the page.
- **UI text** is in `web/src/core/texts/`, written final in English, Polish and Russian, no placeholders. Labels stay plain; a sentence to the typist (a pause, a toast, an empty screen) sounds like a friend at the next desk; a warning before deleting data stays serious.
- **No intro, no tour.** A first visit opens Basics; every hidden interaction is signposted (a picker shows that it scrolls).
- **Look at every interface change.** Photograph the screen you changed, `node e2e/look.ts --only <state>` in `web/` (states are listed at the top of `e2e/look.ts`), and look at it: nothing sticks out, overlaps, jumps or leaves an empty hole; the layout check it prints must find nothing. Put the before and after photos in the PR. Photograph every screen (`node e2e/look.ts --against origin/main`, minutes) only for a change to what every screen shares: the frame, the header, the footer, the scaling.

## Code

- **Put every tunable number in `internal/config`.**
- **Delete data only where the user asked for it** (resetting progress). Everywhere else, mark it as deleted instead of dropping it.
- **TypeScript:** in the page (`web/src`), use `as` only where external data enters (`core/api.ts`, `core/stored.ts`). Tests and `e2e/` narrow what they read from the page with `as const`, `querySelector<T>` or `instanceof`; `as` only where no type can be known (a global on `window`). `interface extends`, not `&`; no magic strings for routes and keys.
- **Call the server only through `core/api.ts`** and handle every promise. Put new `$effect`s in a `.svelte.ts` module, not in a component.
- **Leave files no worse.** In any file you touch, add no new `as`, no new effect in a component, no new warning.

## Shared with every nadludyna project

Word for word the rules in the profile's [AGENTS.md](https://github.com/nadludyna/nadludyna/blob/main/AGENTS.md) ("Working in this repo"): change them there and here together.

- **Ask about forks, not steps.** A clear task is done and shown, not announced. Ask only where there is a real choice (what to build, a design direction, a name for something new: a project, a feature, a mode) or before anything hard to undo (deleting, publishing, a release): once, with a recommendation. Rewording a label that is already there, so that it fits, is not a fork: do it and say so in the summary.
- **The agent merges its own work.** Work goes through a pull request; once its checks are green and the diff, read again, does what was asked, the agent squash-merges it. Green CI shows nothing broke, not that the right thing was done: that re-read is the agent's job. Talk about the change in plain words, not by PR number.
