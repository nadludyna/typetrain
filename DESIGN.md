# typeTrain interface rules

Check every interface change against this list before showing it.

## Layout

1. **One fixed frame.** Every screen uses the same fixed frame, scaled to the window. The same slot is in the same place on every screen:
   - the text's block: the mode line, the text and the row under it (the progress, today's rounds, the live numbers), as one thing. The mode line is a panel on its own surface; it stands on the text and moves with it. The block stands on the keyboard when the keyboard is shown (the keyboard keeps its place at the bottom on every screen), and in the middle of the room when it is hidden, so the lower half of the screen is not left empty. A result is a screen of its own, in the round's place: the round's block and the keyboard keep their room under it, unseen, so the next round stands where this one stood. At the top the mode's own measure, big, read as one sign with its name, its unit and its change against the round before; beside it what the mode is for, as a ring (in Learn the letter the round leaned on, filling to its mark; in Reinforce the speed against the goal), green once the mark is reached. Under them the round as a line, a point a word in the order typed, with a scale, a name and a legend: nothing on it is left to guess. The mistakes and the three slowest words are marked on the line, the slowest named under their points; a point pointed at shows its word's numbers. Then the round's other numbers in one row across the width (the other measures, the mistakes, the time, the weak letter pairs with their change), and the way on in the middle under them.
   - the keyboard.
   - the stats of a mode stand over its round and read top down as three questions, with nothing to press (Esc, ~ or Tab goes back). Where am I: the mode's path as a line of stations on a rail (Learn's letters, Reinforce's word levels), an engine (its cab the logo's key) over mine, the number of the path big beside what opens the next station. Reinforce's path also says how many of the level's words are the typist's own. The numbers, all in one row of tiles: the mode's own measure first, wider, bigger and tinted with its colour, then five quiet ones: the other measure, the rounds, the time typed, the days and the mode's last word (Learn's rounds per letter, Reinforce's personal best), each with a note under it that the footer does not already say (what moved lately, this mode's share, the time a day, the days in a row). Then two columns, the wide one for time and the narrow one for the keys. Am I getting better: the mode's measure as a bold line of its mean over a few rounds, the rounds themselves faint behind it, with a scale, the days, the record and the line to reach (Learn's minimum, Reinforce's goal); in Learn each letter stands over the round it opened in. Beside it the letters' keys, coloured by the mode's own measure: by accuracy in Learn, in Reinforce by a key's time against the typist's usual one, the time written on the key. Under the line the days typed in both modes as a calendar of a year (half a year on a phone; a column a week, a day the brighter the more of the day's goal it took, today outlined, the days before the first one typed stepped back). Beside it what the mode's pace is made of: in Learn the letter waiting now and the last ones opened, each with its day and the rounds it took; in Reinforce the slowest pairs, each a bar with a tick at the usual key's time and how much longer the pair takes. The stats use the window's whole width, like the header. A round on the line and a day of the calendar say their numbers when pointed at. With no round yet, the engine waits in the middle with one sentence.
2. **No layout shift.** Nothing appears, disappears or resizes in a way that pushes other elements. A control that only sometimes applies is placed where it doesn't move its neighbours.
3. **Controls sit next to what they affect.** Page shortcuts are in the footer. The header and the footer stand on the page itself, with no surface: only the mode line has a surface. Behind everything lies a quiet backdrop: keys of several sizes, plus signs and dots strewn over all the room round the screen, the way things fall (evenly, with no clumps and no bare stretches, tilted, some over the window's edge), faint lines in the accent, drawn stronger on the light theme, still. Nothing of it lies under the screen, the logo, the modes or the footer; it steps back while you type and for the stats. It lies there at every zoom and in every window wider than a phone's, where it would lie under the text. The header and the footer keep to one column with the screen between them, with room left at the sides, and are sized by the window the way the screen is. Modes are in the header, as big as the logo beside them, each with an icon drawn like the stats' engine, in the mode's colour (one wagon in three states: standing on its rail, carrying a target, at speed): the logo is the mark (a key seen from above, with the bump of F and J, yellow in both themes) and the name beside it, in the interface's font, bold, its second word in the accent; nothing under it. The settings open on Escape, as the footer says; only a phone, which has no Escape, has a button for them. The settings dialog is one list of what concerns every mode and stands nowhere else on the page: the caret, the keyboard's colours and hands, the first visit again, and, set apart by space, the progress data; a question before data is deleted takes the data rows' place, so the dialog keeps its size. The daily goal, the language and the theme are chosen in the footer only.
4. **Same kind of control, same look.** Buttons of the same kind have the same height, padding, key chips and states everywhere. A key or key combination is one chip: `tab`, `alt+k`.
5. **No dropdowns.**
   - Choosing from many options: an in-place picker you scroll or step through.
   - Two to four options: a segmented control.
   - A mode's line stays one row in every language: where a segmented control would not fit in it, that setting is a picker too (Reinforce's difficulty).
6. **Simplest version wins.** If something can be shown or done more simply, do that. Don't add anything just because it's possible. Every element must answer two questions: *what is this showing me* and *what do I do with it*. An element that answers neither is removed. No divider lines: groups are set apart by space, or by a surface of their own (the mode line). The settings of a line stand evenly across it, edge to edge with the text under it.
7. **Show, don't explain.** Use bars, colour, position and chips. Text is short labels, never sentences to read.
8. **Enough space.** The text and the letter rows get the most space. The keyboard sits low. At 100 % zoom on a laptop screen nothing looks cramped or tiny. The header, the footer and the screen between them are sized by one law, in proportion to the window, so zooming the browser in or out changes nothing on a big screen and nothing jumps at a threshold; in a smaller window the whole page shrinks in that one proportion, a dialog with it, until the window is narrow enough to reflow.
9. **Comfortable dark theme.** Dark stays dark: no bright white surfaces in the dark theme.
10. **Check the whole and the detail.** Review every change two ways:
    - across all screens (does it fit with the rest?);
    - up close (edges, alignment, a 14 px label).
11. **Cheap per keystroke.** Nothing on the typing screen recalculates or animates every frame, except the caret's blink and its glide to the next letter, which only change `opacity` and `translate` and so run on the compositor. A key press changes at most a `transform`. Each key of the keyboard is a layer of its own, so one that lights or sinks is drawn again alone; nothing but the page itself is a layer the size of the window, since every such layer is put together again on each frame of typing. Measured by `web/e2e/perf.ts`: with the CPU slowed 6×, at most 15 % of frames take over 25 ms while typing (CI checks it on every pull request).
12. **No round without a keyboard.** The page teaches typing on physical keys. A phone (a touch screen in a narrow window) shows what the page needs in place of a round; its stats and settings stay in the header. The first key pressed on a connected keyboard brings the round, and is not typed into it. A tablet or anything wider is treated as a computer.

## Motion

- **Animate only for a reason:** something appears, something leaves, or the one key a screen is waiting for. No decorative blinking.
- **Animate only `transform` and `opacity`**, never properties that trigger layout. View transitions (theme, language) are rendered by the browser from page snapshots, so they count as the same.
- **Only the caret may glide per keystroke.** The caret is a 4 px bar that blinks softly, in `opacity` only; every key starts its blink over, so it holds still while you type. How it gets to the next letter is the typist's choice, in the settings: it glides there along its line, fast enough to arrive before the next key, or it jumps there in the frame of the key. The text scrolls to a new line at once, and the caret steps to that line with it: a slower glide leaves the caret behind the keys. Everything else a key press touches jumps straight to its place: the letter's colour, the hand and the highlighted key. Nothing flashes or glows over a typed letter: it pulls the eye off the next one. The words ahead of the one being typed take a line and a half, whatever their length, so the second line is never empty; each finished word makes room for the next at the end of the text, fading in (opacity, 160 ms): the text grows as you type. Any new per-key motion is measured with `perf.ts --against main` first.
- **Fast switching never waits.** When a screen, card or value comes in, the one it replaces leaves immediately. A repeated animation restarts instead of queuing.
- **One easing curve:** `cubic-bezier(0.22, 1, 0.36, 1)`: most of the way at once, then a long soft landing, so a short motion still reads as smooth. No bounce, no overshoot.
- **Durations:** short, so the page answers at once. No wait is added for its own sake: a pause only shows something that just happened (the tick after a Basics line), and any key skips it.

  | change | duration |
  |---|---|
  | caret blinking once you stop typing (lit, fading almost out, back) | 1.1 s a cycle |
  | the caret gliding to the next letter | 85 ms |
  | a new word fading in at the end of the text, as words are typed | 160 ms |
  | a result's or the stats' line growing up from its floor (transform and opacity) | 420 ms |
  | hover, press (a button gives a little: 97 %) | 100 ms |
  | value changing in place (picker choice), toast | 120 ms |
  | screen, card, dialog, Basics step | 140 ms |
  | keyboard shown or hidden, with the text sliding | 150 ms |
  | the tint sliding to the chosen option (a mode, a segmented control) | 180 ms |
  | progress bar or ring filling | 200–250 ms |
  | page around the text fading out for focus / back in | 300 ms / 120 ms |
  | page entrance / theme switch circle | 200 ms / 260 ms |
  | the tick after a Basics line, before the next line | 300 ms |
  | first-visit logo intro | about 2 s, any key skips it |

- **Animation shapes:** a screen or card moves up 8 px and fades in; a dialog or a new letter's tile scales up from 96 %; the tint under a chosen option slides to it from the one chosen before; a value slides up 5 px; a toast rises 8 px over the footer; the keyboard moves down 16 px and fades out when hidden.
- **Reduced motion:** when the system setting is on, nothing animates; every change is applied instantly.

## UI text

- Whoever builds an interface writes its text, final, in all three languages: no placeholders. Use the words and the tone already on the page. A label, a number and an instruction that teaches the hands stay plain. A sentence the page says to the typist (a pause, a toast, an empty screen, a goal reached, a round cut short) is said the way a friend at the next desk would: light, half joking, a question where one fits. A warning before data is deleted stays serious.
- All UI strings are in `web/src/core/texts/`, one flat table per language. English is complete; a missing string falls back to it. Plural forms are written `one | other` (English) or `one | few | many` (Polish, Russian).
- The interface is available in English, Polish and Russian.

## Onboarding

- First-time visitors get a tour: the logo intro, then a short guide that points at each part of the page.
- Every hidden interaction is signposted: a picker shows that it scrolls, a clickable step looks clickable.
