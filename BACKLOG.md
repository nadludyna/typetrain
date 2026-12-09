# Backlog

What is left to do, gathered from the issues open on 2026-12-09. Each entry was an issue; its number links to the discussion it came from.

## Rules

### Who each mode is for, four questions per element, what to check on a screenshot ([#662](https://github.com/nadludyna/typetrain/issues/662))
AGENTS.md says how to work but not who the product is for, so a screen is judged by taste instead of by its typist, and the checks on a screenshot live in heads, not in the rules.

- At the top of AGENTS.md, the agreed paragraph:

  > typeTrain is a path from zero to speed, and each mode is for the person on its stretch of it. **Basics** is for someone who has never typed by touch: where the hands rest and which finger takes which key. **Learn** is for someone past the basics: every letter, one at a time, worked in on real words. **Reinforce** is for someone who already types by touch and wants speed. Judge each mode's screens through its own person's eyes: in Basics and Learn the hints a beginner needs earn their place; in Reinforce nothing explains what its typist already knows. A typist is sent to their own stretch from the first visit, and moved on, or back, when their rounds show they belong elsewhere.

- In "Interface", four questions for every element: is it information or a control; if a control, how is that visible without hovering; why does the typist need it on this screen at this moment; what breaks for them if it goes. An element without a clear answer to the last two goes.
- A section "Looking at a screen": hierarchy, proximity, balance, alignment, wrapping in the longest language, mirroring an approved screen, the squint test, every state (empty, first use, a lot of data, an error), spacing from the Tailwind scale.
- The shared rules go to the profile repo's AGENTS.md as well.

### A lighter check for layout-only changes, and the bar for showing work ([#635](https://github.com/nadludyna/typetrain/issues/635))
Every change goes through the same long check: look.ts, the browser suite, CI and photos in the PR. For logic that is right; for moving a button or a colour it is heavy, and work piles up while it waits.

To discuss, then write into AGENTS.md:
- for changes to layout and CSS only, look.ts and the quick checks are enough before a PR; CI runs the full browser suite;
- the bar for showing work: show only what is finished, name what is still wrong, decide small things without asking.

## Taking out what the typist does not act on

### Judged through each mode's person ([#656](https://github.com/nadludyna/typetrain/issues/656))
Several things on the screens answer no question the typist acts on at that moment. Basics and Learn keep the hints a beginner needs (the finger dot, "right middle" on the new-letter card); Reinforce explains nothing its typist already knows.

Take out, each with its tests turned to assert the absence:
- Basics: "0 of 5 lines" (the rail says it).
- Learn's rail: the percentages over every letter, except the letter in work.
- The stats: the percentages on the rail, "rounds · today", the letters over the chart, the personal-best dot.
- The result: steadiness, and the mistakes count. A round ended by the mistake limit stays an event: "Oops, mistake limit".
- The footer: the GitHub link.

The stats' empty space (below) is judged after these go.

### Rails: no clicks; the rounds move them ([#658](https://github.com/nadludyna/typetrain/issues/658))
The three rails (Learn's letters, Reinforce's word levels, Basics' steps) take clicks: a letter to lean on, a level to jump to. Nothing on a rail looks pressable, so the click is found by accident or not at all, and the rounds already pick the letter and the level.

No clicks on any rail: a rail shows where the typist is, the rounds move it. The hover tip that says what opens the next station stays if it still earns its place.

## Typing screen

### No row of the last round; the result opens by itself ([#654](https://github.com/nadludyna/typetrain/issues/654))
Until the next round's first key, a row over the text repeats the last round (its speed, accuracy and first change). The typist about to type needs the text, the word count and what matters right now, not the round before.

The row goes. A round's result opens by itself as its own screen at the round's end (Tab goes on, as now), so nothing about the last round waits over the next one. A round struck by its mistake limit still says so as an event on the result.

### Reinforce: the speed goal as information, no manual picker ([#655](https://github.com/nadludyna/typetrain/issues/655))
The speed goal can be turned by hand on the typing screen, while the server also raises it by itself (laps, and now the first rounds). Two hands on one number: the typist cannot tell which one set it, or why it changed.

The goal is information only: the manual picker goes from the round's switches, the server alone moves it, and the result says when it moved ("goal 40 → 50 wpm", already there). In the stats the dashed line on the speed chart is named where it ends, as on the result.

### Round kind and difficulty: a segmented control ([#659](https://github.com/nadludyna/typetrain/issues/659))
The round's kind (standard, sprint) and difficulty (normal, expert, master) are bare words, the chosen one only brighter. Brightness alone is easy to miss, and an underline, tried instead, reads as a link.

A segmented control for each: the options side by side on a track, the chosen one on its own segment.

## Result

### The goal and the round's speed on the round's line, instead of words ([#653](https://github.com/nadludyna/typetrain/issues/653))
The goal has no home. "✓ goal reached" is words apart from the number it is about, the goal's value is said nowhere, and "best of the last 11" names neither what it is the best of nor why 11.

The result's line, word by word, carries it all:
- The speed goal is a dashed line across the round, always on the chart's scale (the goal is now set where the typist is, so it sits near the round), named at its right end: "goal 30 wpm".
- The round's own speed stands on the scale in the accent of its big number, so each word reads as over or under it. Scale numbers too close to it give way.
- The chart's title names the unit: "Speed in wpm, word by word" (pl "Prędkość w sł./min, słowo po słowie", ru "Скорость в сл/мин, слово за словом").
- Learn's goal is about accuracy, not the speed the chart shows: its minimum is named beside its number, "accuracy · minimum 95%".
- "goal reached" and "best of the last n" go, with `best`/`bestChip` and the `result.best` text.

Tests first: `chart.test.ts` (the goal on the scale however far under; the speed line's height) and a browser test (three rounds posted at 40 wpm, a reload, one typed: the chart has its title with the unit, `[data-goal]` "goal 40", `[data-speed]` a number, and no "goal reached" or "best of the last").

A first version was built and looked at, not pushed. Mind the 18–24 px between the speed's number and the scale's top number at 1366.

### Learn: one line about the weakest letter instead of the letter grid ([#657](https://github.com/nadludyna/typetrain/issues/657))
Learn's result shows a grid of every letter the round typed with its accuracy: a dozen numbers, none of which says what to do next.

One line instead: the weakest letter now and its accuracy against the minimum, e.g. "weakest now: r, 91% of 95%". The rail already shows the rest.

## First visit

### No mode marked before the answer, and "A little" names Learn ([#660](https://github.com/nadludyna/typetrain/issues/660))
On the question "Can you touch type already?" the header marks "basics" as the open mode before the typist chose anything; "Not yet" and "Yes" name their mode in the accent ("Start with Basics", "Straight to Reinforce"), "A little" does not name Learn ("Start with 10 letters").

No mode marked in the header until the question is answered, and "A little" names Learn as the other two name theirs, with its letters under it.

## Look

### A full, even keyboard that looks finished in both themes ([#631](https://github.com/nadludyna/typetrain/issues/631))
The keyboard looks uneven and unfinished: keys of odd widths, rows that do not line up into one board, the space bar floating under them.

A full, even board that reads as one keyboard at a glance, every key visible in both themes. Colours only where they tell the typist something: an open letter's finger, the key to press next. Mockup first, judged by eye at 1366 and 1920.

### Stats: fill the empty space ([#632](https://github.com/nadludyna/typetrain/issues/632))
The stats screen has a lot of empty space: the blocks are small and spread out, and the eye has nowhere to land.

Arrange the blocks so the screen is filled with what the typist acts on, or add what is missing. Mockup first, at 1366 and 1920, after the removals above.

### Light page: a lighter grey for the text ahead ([#634](https://github.com/nadludyna/typetrain/issues/634))
On the light page the text not typed yet is close in weight to the text typed, so the line typed does not pop as much as on the dark page.

Try a lighter grey for the text ahead and keep it only if it looks better by eye. Small; can go with any other light-page change.

## Tooling

### look.ts: demo history at the bot's speed ([#661](https://github.com/nadludyna/typetrain/issues/661))
`e2e/look.ts` seeds history with `tools/demo` at 30–50 wpm, while its bot types at about 210 wpm. Every screenshot then shows a round far over its history and its goal (goal 30 against 216), which hides how the result and the stats look for a real typist.

Demo history near the bot's speed, or the bot typing at the history's pace, so the goal and the round sit together on the screenshots as they do in use.
