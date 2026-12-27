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
- Changed the UI: use it before you show it. Go through whole sessions as someone who has never seen the site and knows no rule in this file: the first visit, ten rounds in a row, the settings, the stats and back, the keyboard hidden, in ru as well. Point at nothing to learn what it is. Whatever made you stop, guess, wait or look away is a bug, however good it looks in a screenshot.
- Then look at the screens yourself with `node e2e/look.ts --only <state>` at 1320×660 and 1920, both themes. Say in the PR what you checked and what you found.
- Report only output you have read.

## Interface
The site is a railway in its drawings only. No text and no name hints at trains: say plainly what a thing is or does. Progress is a line that runs from left to right: never draw it as something that fills from below, and never write that a key fills up. The modes have plain names, everywhere the same:

| In the code | en | pl | ru | Teaches |
|---|---|---|---|---|
| `basics` | Basics | Podstawy | Основы | where the hands are and which finger types what |
| `learn` | Learn | Nauka | Обучение | the letters, one by one, for accuracy |
| `practice` | Reinforce | Utrwalanie | Отработка | the same letters in real words, for speed |

The keyboard is the interface. One instance (the board) stays mounted under every screen; a screen only sets what its keys show and what is above them.

| On the board | Means |
|---|---|
| The line on a key's side, in its finger's colour | the way to the key's target: accuracy in Learn, goal speed in Reinforce. Run to the end: it is there. The label on the board says so beside two small keys |
| A key whole in its finger's colour, with a ring | press it now. Learn always lights it, Reinforce until its setting turns it off. A key has no other outline |
| A number in the accent, on a dark chip | in progress: the letter Learn works on, a slow pair the next round brings more of |
| A key whole in the colour of its row, pressed in | in use: a setting. The small key on the space bar that says it has the same colour |
| The label on the board's upper edge | what the keys show (the line on their side), what to do on them now (Basics), or a question about them (the first visit to Reinforce) |
| Dashed edge | opens next: a letter, a level, the goal to go for |
| The train on the space bar | the round: a car for every word, or for every line in Basics |
| The handle on the board's upper edge | the board is a drawer: down, out of the round's place, and back |
| The hands beside the space bar, a train for each finger | the one that has pulled ahead types the key to press, or the key pointed at. A click colours every key by its finger |

- Show it before you write it. Do not repeat in words what a key already shows; put details in a tip that opens on hover and on focus.
- Nothing has to be pointed at or pressed to learn what it is. What has a short word has the word on it: a mode, the stats, the data. The rest is a picture of what it does, made of the site's own things: the handle on the board's edge, a keyboard and the way it goes, pushes the board down and pulls it back by the edge left in sight; the key in the other theme's colours turns that theme on; the round loop of track with a train for its arrowhead starts another round; the small keys on the space bar are the ones picked on the board's other side. A picture that needs a word beside it to be understood is the wrong picture: draw a better one, or let the word stand alone.
- Every button of the page is a key, with its side in a colour of its own (`ui/hue.ts`), always the same one: a mode wherever it is named, the stats, a row of settings. What is open or in use, and the one thing to press, is whole in it.
- A number stands with its unit ("152 ms"), and a value with what it is of ("mistakes ≤2").
- Every element carries information the typist acts on. Remove the rest.
- The header has the site's name, the modes and the open mode's stats; the footer the guide to the modes ("What's what"), the source, the languages, all in sight, and the theme. Both are as wide as the board and stay while the user types. The key left of Q is the page's: Tab for a new round, Esc for the way back. The browser's Back closes the stats and the guide as Esc does, and nothing closed leaves a step in the tab's history that Back would stop at (`core/back.svelte.ts`).
- The site's name stands in the header alone, in small letters everywhere, in the colour of the ink (`ui/Name.svelte`), and in full in every window. The logo, a key with the letter t, is for the browser's tab and the README, never for a page (`public/favicon.svg`; a browser keeps the old one until the number after its address in `index.html` changes).
- A message is shown between the text and the board and covers neither, above the board's label where there is one; with the keyboard hidden, and on a phone, at the top of the page.
- Nothing moves its neighbours: the board, the first line of text and its left edge keep one position on every screen. Only hiding the keyboard moves the round: with the row above it, to the middle of the free room.
- One caret in every mode: same shape, size and colour, always visible, no blink, 85 ms per letter. It fills the space between two letters and covers neither.
- The text to type: typed is bright, not typed is pale. A mistake has one of three looks and keeps it once its word is left: a wrong letter is the one that was typed, red on a red line; a letter left out stays pale, with a red dash under it; letters too many stand small and red over the gap. No other marks, sizes or strikes.
- The keys are quiet: graphite, or pale on the light page, with the finger's colour on their side only. A key that types no letter is a blank plate, as Shift is, until it is needed: pressed by mistake, or a setting. Only the key to press is in full colour, and all of them while the finger map is on.
- While the user types, only the text, the caret, the train, the lit key and its finger change. Nothing dims or leaves.
- A key press changes colours and moves the caret. It never changes layout; text scrolls one line at a time.
- A round that opens something, a letter or a word level, ends with a card of its own that shows it. The space bar says only the small changes, and the keyboard never changes colour as a whole to celebrate.
- On a line of steps only what has been passed is in the accent: the way ahead is not, whatever was opened by hand.
- Motion shows what changed. Animate only `transform` and `opacity` with `EASE` (`core/motion.ts`).
- No dropdowns, pickers or sliders: a value to choose is a key, and all of them are in sight. The settings of a round in Reinforce are on the other side of the keys (`modes/roundSettings.ts`); the space bar says what they are and turns the keys over.
- Keep the dark theme near-black. On the light page the accent is only a fill: as text or a line it is too pale, so small text and the ring round a key are in the ink, a drawing and a large number in a deeper shade of it.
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
