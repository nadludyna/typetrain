# Rules for AI agents on typetrain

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
- Changed the UI: use it before you show it. Go through whole sessions as a first-time visitor: the first visit, ten rounds in a row, the settings, the stats and back, the keyboard hidden, in ru as well. Whatever made you stop, guess or wait is a bug.
- Then look at the screens yourself with `node e2e/look.ts --only <state>` at 1320×660 and 1920, both themes. Say in the PR what you checked and what you found.
- Report only output you have read.

## Interface
Judge the site by looking at it, not by its tests.

1. Before writing code for a visual change, draw a mock-up on top of the running page, show the picture to the owner and agree on it.
2. Look at your own picture first, whole and close up: overlaps, cut-off parts, uneven edges, empty holes, a drawing that does not look like what it is. Fix what you would not accept from someone else, and only then show it.
3. After the code is written, compare the real page with the agreed picture the same way. Passing tests do not mean that it looks right.

How the site looks is the owner's decision: do not add rules about looks to this file.

The modes have the same names everywhere:

| In the code | en | pl | ru | Teaches |
|---|---|---|---|---|
| `basics` | Basics | Podstawy | Основы | where the hands are and which finger types what |
| `learn` | Learn | Nauka | Обучение | the letters, one by one, for accuracy |
| `practice` | Reinforce | Utrwalanie | Отработка | the same letters in real words, for speed |

- Design for a computer. Nobody types on a phone: do not spend work on phone layouts.
- The header and the footer span the window: site name, modes, settings and stats at the top; source, keyboard, language and theme at the bottom.
- One keyboard stays mounted under every screen (`typing/Board.svelte`). Keep free space on every side of it. Hidden, it leaves the page completely.
- The settings of a round open from the header at any moment, on the keys of the keyboard (`modes/roundSettings.ts`).
- The keyboard and the first line of text keep their position when the screen changes.
- A key press never changes the layout. Animate only `transform` and `opacity`.
- UI text exists in en, pl and ru (`web/src/core/texts/`): change all three together.

## Accessibility
- Nothing flashes or pulses quickly, however fast the user types. The theme changes with an even fade, at most twice a second, with reduced motion too (`ui/swap.ts`).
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
