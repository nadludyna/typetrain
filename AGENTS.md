# typetrain

A site that teaches touch typing from zero, on a computer: Basics (which finger types what), Learn (the letters, one by one), Reinforce (the same letters in real words, for speed; also for those who already type).

- Run: `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` from the root → http://localhost:3000.
- Check before a PR: `go run ./tools/check -quick` and the browser tests of what you changed, by name: `cd web && npx playwright test -g "<part of a title>"`. Leave the rest to CI: do not run all of them here.
- CI runs the main browser tests on a PR, and all of them on `main` after a merge. A test that says a thing again in one more window, theme or language has `@full` in its title (`web/e2e/full.ts`) and runs on `main` only. To run them all on a branch: `gh workflow run tests.yml --ref <branch>`.
- Work on a branch, open a PR, never push to `main`: a merge puts the site online, so the owner says yes first.
- UI text exists in en, pl and ru (`web/src/core/texts/`): change all three together.
- Everything on the screen has one role and one logical place. Show nothing twice: what the keyboard already shows is not repeated elsewhere. Don't add an element unless it is clear what the typist does with it; if in doubt, leave it out.
- Judge every change by the whole screen, not by the part you changed: look at pictures of the full page before and after, at laptop window sizes too. Each screen has one main thing, and the parts around it have air.
- At every zoom and window size on a computer each element hides neatly, scales or moves. None of it may break the composition or make the site harder to use: no overlaps, no crowding, nothing cut off.
- Talk to an adult. The look of a thing says what it is and what it does: no captions that explain the interface, say what will open and when, or tell the user what to press. If something needs such a caption, change the thing. Words are for names, numbers and what went wrong, short and with no jokes.
- Nothing flashes quickly, however fast the user types: it can cause a seizure.
- Do nothing for phones: no layout, no fixes, no tests. A phone shows only the message to open the site on a computer or connect a physical keyboard (`web/src/screens/NoKeyboard.svelte`).
