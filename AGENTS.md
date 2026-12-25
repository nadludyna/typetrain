# Rules for AI agents on typeTrain

`AGENTS.local.md`, if present, overrides this file.

## Work
- One topic = one branch from fresh `main` = one PR. Never push to `main`.
- Ask before adding a dependency, adding or removing a feature, or changing a mode's algorithm.
- Reproduce a bug with a failing test, fix it, show the test passing.
- Commits, PRs and docs in English: imperative subject, point first.
- Read the profile repo's [AGENTS.md](https://github.com/nadludyna/nadludyna/blob/main/AGENTS.md) before changing the README, repo settings or social preview.

## Run and check
- Run: `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` from the root → http://localhost:3000. Data stays in memory unless `DATABASE_URL=postgres://…` is set.
- With PostgreSQL: `docker compose up --build`.
- Hot reload: `npm run dev` in `web/`, with the server running.
- Before a PR: `go run ./tools/check -quick`, and in `web/` `npx playwright test -g "<name>"` for what you touched. CI runs everything.
- Another Chromium than Playwright's own: set `TT_CHROMIUM=<path>`.
- Changed code that runs on a key press: `node e2e/perf.ts --against main`. CI fails above 15 % slow frames.
- Changed word selection: run `go run ./tools/sim` before and after, then `go run ./tools/sim -write data/simulation.md`.
- Changed the UI: look at the screens yourself with `node e2e/look.ts --only <state>` at 1320×660 and 1920, both themes. Say in the PR what you checked and what you found.
- Report only output you have read.

## Interface
The keyboard is the interface. One instance (the board) stays mounted under every screen; a screen only sets what its keys show and what is above them.

| On a key | Means |
|---|---|
| Fill, one step off the key's face | progress to its target: accuracy in Learn, goal speed in Practice, passed rounds on the next level |
| Whole in its finger's colour, with a ring | press it now. A key has no other outline |
| Accent on a dark chip | in progress: the letter Learn works on, a slow pair the next round brings more of |
| Accent, pressed in | in use: a setting, the open step of Basics |
| Dashed edge | opens next: a letter, a level, the goal to go for |
| Hue, on the key's side | the finger that types it, nothing else |

- Show it before you write it. Do not repeat in words what a key already shows; put details in a tip that opens on hover and on focus.
- Every element carries information the typist acts on. Remove the rest.
- Nothing stands above the text but the screen itself, and nothing under the board. The page's controls are on the board: the logo, the modes and the open mode's buttons on the strip under the keys, the theme, the language, the guide and the finger map on the keys beside the space bar, and in the corner left of Q the key of the page: Tab for a new round, Esc for the way back.
- A message is shown between the text and the board and covers neither; with the keyboard hidden, and on a phone, at the top of the page.
- Nothing moves its neighbours: the board, the first line of text and its left edge keep one position on every screen. Only hiding the keyboard moves the round: with the row above it, to the middle of the free room.
- One caret in every mode: same shape, size and colour, always visible, no blink, 85 ms per letter. It stands in the space between two letters and touches neither.
- The text to type: typed is bright, not typed is pale. A mistake is a red letter on a red line, and when the word is left the line is under all of it. No other marks, sizes or strikes.
- The keys are quiet: graphite, or pale on the light page, with the finger's colour on their side. Only the key to press is in full colour, and all of them while the finger map is on.
- While the user types, only the text, the caret, the count and the lit key change. Nothing dims or leaves.
- A key press changes colours and moves the caret. It never changes layout; text scrolls one line at a time.
- Motion shows what changed. Animate only `transform` and `opacity` with `EASE` (`core/motion.ts`).
- No dropdowns, pickers or sliders: a value to choose is a key, and all of them are in sight. The settings of Practice's round are on the other side of the keys (`modes/roundSettings.ts`); the space bar says what they are and turns the keys over.
- Keep the dark theme near-black. On the light page the accent is only a fill: as text or a line it is too pale, so these are in the ink, and the caret is a deeper shade of it.
- Separate groups with space, not lines.
- A phone needs a keyboard attached to type, so check it with `look.ts` at 390 px only; polish the no-keyboard screen.
- UI text is final in en, pl and ru (`web/src/core/texts/`).

## Accessibility
- Nothing flashes or pulses quickly, however fast the user types. A new theme changes the light of the whole screen, so it fades in slowly and evenly, with reduced motion too.
- Colour is never the only signal.
- Everything works from the keyboard, with visible focus and an accessible name.
- Text contrast is at least 4.5:1; the letters not typed yet, from 24 px up, have 3:1, and 7:1 when the system asks for more contrast. The page works at 400 % zoom, in forced colours and with reduced motion.
- No time limits: a card stays until the user closes it.

## Code
- Tunable numbers go in `internal/config`; colours and sizes in `web/src/app.css`.
- Mark data as deleted; erase it only when the user asks.
- Call the server only through `core/api.ts`. No new `as` except where external data enters.
- Comments explain why, not what changed.

## Shared with every nadludyna project

Word for word the rules in the profile's [AGENTS.md](https://github.com/nadludyna/nadludyna/blob/main/AGENTS.md) ("Working in this repo"): change them there and here together.

- **Ask about forks, not steps.** A clear task is done and shown, not announced. Ask only where there is a real choice (what to build, a design direction, a name for something new: a project, a feature, a mode) or before anything hard to undo (deleting, publishing, a release): once, with a recommendation. Rewording a label that is already there, so that it fits, is not a fork: do it and say so in the summary.
- **The agent merges its own work.** Work goes through a pull request; once its checks are green and the diff, read again, does what was asked, the agent squash-merges it. Green CI shows nothing broke, not that the right thing was done: that re-read is the agent's job. Talk about the change in plain words, not by PR number.
