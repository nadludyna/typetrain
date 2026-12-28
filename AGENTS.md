# typetrain

A site that teaches touch typing from zero, on a computer: Basics (which finger types what), Learn (the letters, one by one), Reinforce (the same letters in real words, for speed; also for those who already type).

- Run: `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` from the root → http://localhost:3000.
- Check before a PR: `go run ./tools/check -quick`. CI runs everything.
- Work on a branch, open a PR, never push to `main`: a merge puts the site online, so the owner says yes first.
- UI text exists in en, pl and ru (`web/src/core/texts/`): change all three together.
- Nothing flashes quickly, however fast the user types: it can cause a seizure.
- Do nothing for phones: no layout, no fixes, no tests. A phone shows only the message to open the site on a computer or connect a physical keyboard (`web/src/screens/NoKeyboard.svelte`).
