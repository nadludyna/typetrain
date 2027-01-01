# typetrain

A site that teaches touch typing from zero, on a computer, and then lets go: a replacement for Keybr, not for Monkeytype. It is for adults who have this goal. What does not help to learn, or to practise what was learnt, does not belong here.

- One path: Basics, then Learn, then Reinforce. The first visit's question, "Can you touch type?", says where to start: no is Basics, yes is Reinforce. Each stage ends with one way, on to the next. Before a stage begins, three short pictures show what comes (`web/src/screens/Intro.svelte`), once, until Enter: they give an idea and do not explain everything. There is no switching between them. The header shows the path and where the typist is on it, and nothing in it can be pressed. Progress is beside the path: its button opens it and brings the typist back.
- Basics: three exercises, which finger types what: the home row, all three rows, then single letters found from memory. All three are one lap. Its end shows the pace of every lap and lights the way on: another, shorter lap under 60 keys a minute (`READY`), Learn from there. The typist may go to Learn at the end of any lap, and the pace is shown only at the end of a lap.
- Learn: teaches the letters one by one, and shows what happens and why. A letter is three rounds of words that all have it: with its key labelled, without the label, then a check on other words that takes 22 of 25 right the first time. What is learnt is never taken back.
- A round of Learn or Reinforce is one text. It ends only when it is typed to its end, and nothing changes or goes on by itself: the result stands in its place until Enter. A word with a mistake comes back at the end of the text until it is right, so every round of Reinforce gives the same: a quarter of a level. Tab leaves a round begun for one of other words, and nothing of it counts.
- Reinforce: ten levels of real words, a light challenge. Every word typed right adds 1%, however slowly, and a full level opens the next. It is never taken away. Also for those who already type.
- The words of Reinforce come one by one while it is typed, eight ahead. A stumble (a wrong letter, or a long wait inside a word) picks a word with the same letters in place of the next planned one: the letters light up in the typed word and go to the end of the text, and the word comes there around them. What already stands does not move, and a line ends only where the next word has no room.
- The site shows what happens by reacting, not in words: the letters of a stumble and a word with a mistake fly to where they come again, a letter to know from memory goes from its key before the eyes, every word typed right moves the bar of the level on.
- Messages (offline, saved, erased) stand in the header in place of the path, one at a time.
- Progress: what the typist did, day by day, on the whole screen without the keyboard: the speed as a line, the letters and levels reached under it, and a calendar of the year. It does not say what goes well or badly: the site picks the words by itself.

- Run: `cd web && npm ci && npm run build`, then `go run ./cmd/typetrain` from the root → http://localhost:3000.
- Check before a PR: `go run ./tools/check -quick` and the browser tests of what you changed, by name: `cd web && npx playwright test -g "<part of a title>"`. Leave the rest to CI: do not run all of them here.
- CI runs the main browser tests on a PR, and all of them on `main` after a merge. A test that says a thing again in one more window or theme has `@full` in its title (`web/e2e/full.ts`) and runs on `main` only. To run them all on a branch: `gh workflow run tests.yml --ref <branch>`.
- Work on a branch, open a PR, never push to `main`: a merge puts the site online, so the owner says yes first.
- The site is in English only. UI text is in `web/src/core/texts/en.ts`.
- Function first, then the look. Settle what a thing is for, then how it works, then draw it: the look follows from the mechanics and shows them. Nothing is there for its looks alone, but for the shimmer on the site's name near the pointer, and a thing whose reason nobody can name is not thought through: find the reason or take it out.
- Everything on the screen has one role and one logical place. Show nothing twice: what the keyboard already shows is not repeated elsewhere. Don't add an element unless it is clear what the typist does with it; if in doubt, leave it out.
- Judge every change by the whole screen, not by the part you changed: look at pictures of the full page before and after, at laptop window sizes too. Each screen has one main thing, and the parts around it have air.
- Basics, Learn and Reinforce stand on one frame: the row on top, the frame around the text, the line under it and the keyboard share their left and right edges. On top is where the typist is, under the text how the round goes. One colour has one meaning.
- Nothing hurries the typist or draws the eye from the text.
- At every zoom and window size on a computer each element hides neatly, scales or moves. None of it may break the composition or make the site harder to use: no overlaps, no crowding, nothing cut off.
- No underlines, neither for what is chosen nor for a mistake or anything else. What is chosen glows softly in its own colour, a mistake stands on a soft red patch.
- The look of a thing says what it is and what it does. Nobody should have to guess, and nobody needs every detail explained: a word or two where one would stumble without them ("new words" over a sample of them), no sentences about how the interface works. If something needs a sentence, change the thing.
- Words sound like a person talking to an adult, not like a report ("There were mistakes. Check from memory, then the letter P"): names, numbers and what went wrong, short and with no jokes.
- Words are labels: they name a thing or point at it ("Index fingers on F and J"). Nobody reads a sentence while typing. No metaphors, no hints at a meaning, no slogans.
- Milliseconds and other numbers the trainer keeps for itself never reach the screen.
- Nothing flashes quickly, however fast the user types: it can cause a seizure.
- Do nothing for phones: no layout, no fixes, no tests. A phone shows only the message to open the site on a computer or connect a physical keyboard (`web/src/screens/NoKeyboard.svelte`).
