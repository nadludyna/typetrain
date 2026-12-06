---
name: ui-change
description: Use when changing anything a person sees in typeTrain's page (web/src): layout, a component, motion, a text. The checklist that keeps the page from breaking where you did not look.
---

# Changing the interface

1. Read `DESIGN.md` and the part of `AGENTS.md` about the interface.
2. Before the change, photograph the screens it can touch: `node e2e/look.ts --only <state>` in `web/` (states are listed at the top of `e2e/look.ts`).
3. Make the change. Words go in `web/src/core/texts/` in en, pl and ru.
4. Photograph the screen you changed again (`node e2e/look.ts --only <state>`), read what the layout check printed (it must find nothing) and look at the photo. Photograph every screen (`--against origin/main`) only when the change is to what every screen shares: the frame, the header, the footer, the scaling.
5. Fix what sticks out, overlaps, jumps, hides or leaves a hole, and look again.
6. Run the quick checks and read their full output: `npx svelte-check --fail-on-warnings`, `npx biome check .`, `npx knip`, `npx vitest run`, the browser tests of what you touched (`npx playwright test -g "<name>"`); `node e2e/perf.ts --against main` when code that runs on every key press changed. CI runs the whole browser suite on the pull request.
7. In the PR: what changed, the before and after photos of a change you can see, and the numbers you read.
