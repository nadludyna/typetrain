# Simulation: how fast the modes teach

Simulated typists of known skill type rounds through the app's own handlers and settings; the tables compare the words the app chooses with random words and with everyday text. Practice is the code's name for the mode that the page calls Reinforce.

The tables are written by the simulator: `go run ./tools/sim -write data/simulation.md` from the repository root (a few minutes on 4 cores). `go test ./tools/sim/...` checks the main claims below on 3 beginners: at most a third of the rounds they need with random words, weaker letters where the app cannot see them, a goal within reach, and less delay on the slow pairs.

## How the app chooses words

A round of Learn or Reinforce has 25 words (`internal/engine/round.go`). In both a word with a mistake comes back at the end of the round until it is right, which the page does (`web/src/core/round.ts`).

In Learn every word has the letter the round is about: the first one that is not learnt yet or, when all are, the one most mistyped. The generator multiplies each candidate’s frequency and recency weight by `1 + 10 × e`, where `e` is the largest exponentially smoothed error rate among its other letters. The focus letter is common to every candidate and would mask differences. For example, an error rate of 0.1 doubles the weight relative to a candidate with no recorded errors, all else equal.

Guided practice fills the key to 50% and recall to 75%. Corrections count in both stages. A check avoids the previous Learn round’s words while alternatives remain. Only the first 25 words count, including errors elsewhere in a word. At least 22 must be correct on the first attempt. Otherwise the key stays at 75% for another check. This threshold is a design choice. The score measures word accuracy with optional finger guidance, not unaided recall or a fixed typing speed.

### How Learn schedules extra practice

1. From the last 20 saved rounds across modes, take only Learn rounds and their first 25 words. Ignore retries. For each letter and ordered pair, keep the last 12 words containing it. Count at most one miss per word. A pair refers to an error on the second key after a correct first key, within the same word. A skipped suffix supplies no observed transitions.
2. Flag two or more misses unless the last three attempts were clean. For timing, use the median of clean within-word intervals up to two seconds, excluding the first key and intervals after an error. Require at least 20 baseline intervals and five timed examples for the target. Flag a target when its median exceeds 1.4 times the personal median. Three consecutive timed examples at or below that limit clear the timing flag.
3. Rank active error signals by `misses / (observations + 4)`, then consider timing-only signals. Prefer pairs on ties. Pick one target compatible with the focus and available vocabulary. The focus itself already appears in every word.
4. Try to include five examples, or eight for three or more misses outside a check. Try every third word, from the second. Naturally occurring examples count towards the quota and can also exceed it. Short vocabularies and limits on similar word forms can reduce coverage. This extra practice is separate from the ordinary frequency and recency weights.
5. The check still requires 22 correct words out of 25 on the first attempt. Speed affects practice selection only. An already completed letter can receive extra practice without losing its status.

The thresholds are tunable design choices. To evaluate them with people, compare equal practice time and score previously unseen words with hints off after a delay.

In Reinforce:

- **Two families** of words run through the round. The words of a family share a move of three keys: *night, right, fought*. The app picks the families that cost this typist the most: how common the words are, times how much longer than usual the typist takes for the move, measured over the last 20 rounds.
- **Short words** begin and end the round.
- **Missed words** come back in later rounds too: 3 and 9 rounds after they were typed right. Only the 10000 most common words do, which are also the words of Learn.
- **Letters behind the goal** take turns in the other places.
- **Rest.** A word is likely again only about 20 rounds after it was typed. A family rests with its words, and a letter waits for its turn while they do, so two rounds in a row are seldom about the same move.

## How it works

- **The app, not a copy of it.** Each typist gets their own app: `trainer.New` with `config.Default()`, a memory store and the HTTP handlers of Learn and Practice. A round is asked for and sent the way the page does it: its words a few at a time, those with a mistake again at its end, then the result with every press. In Practice the word level follows the standing after each round, as the page does.
- **Random words** are the baseline: words drawn from the open letters (Learn) or the word level (Practice), each as likely as any other. They are sent as the same result, so letters open, the goal steps and the level moves by the same rules; in Learn only the words that have the letter in focus fill it.
- **Everyday words** are the second baseline in Practice: words of the level drawn as often as they come in everyday text.
- **The typist.** Each letter starts with a share of mistakes and a time per press drawn between two bounds, and every press of it moves both a little closer to a floor. Three kinds: a beginner and a middle typist, who learn, and a fast, steady one, who does not. Their numbers are in `sim.Default` and `sim.Kinds`.
- **The typist with real hands**, for speed in everyday text. Every pair of letters has its own delay, the tenth press in a row teaches less than the first, skill fades a little when it is not used, and a word typed often becomes one move (`Params.Hands`). The quick typist here learns too.
- **The control group.** A beginner gets pairs of letters next to each other in the opening order, so opened at about the same time, both letters equally weak. A coin decides which letter of a pair is hidden: the app receives its presses as clean and at the round's mean time. It takes the letter for an average one and leans on it only as it would on that, during its Learn stages and while the typist is behind the goal in Practice. The typist still learns it whenever it comes in a word.

Every random source has a fixed seed, so a run repeats exactly. Every table has the same typists; some give them weak letters or slow pairs, so the same measure differs a little between tables.

For an even number of profiles the simulator reports the upper median (the 11th ordered value for 20 profiles). The pair delays are arithmetic means measured at the end of the first round that reaches or exceeds the letter threshold.

## Learn

### Rounds to open the letters

<!-- sim:learn-open -->

Median of 20 typists of each kind. Stuck: did not open every letter in 1000 rounds. Again: the words of a round that the round before it had; different: words met in the first 40 rounds.

| typist | words | half the letters | all 26 | stuck | again | different |
|---|---|--:|--:|--:|--:|--:|
| beginner | the app | 39 | 82 | 0 | 18 % | 550 |
| beginner | random with focus | 38 | 81 | 0 | 26 % | 480 |
| beginner | random words | 90 | 737 | 0 | 28 % | 124 |
| middle | the app | 37 | 78 | 0 | 18 % | 577 |
| middle | random with focus | 37 | 78 | 0 | 24 % | 495 |
| middle | random words | 89 | 733 | 0 | 28 % | 124 |
| fast, steady | the app | 43 | 108 | 0 | 20 % | 487 |
| fast, steady | random with focus | 46 | 117 | 0 | 28 % | 405 |
| fast, steady | random words | 97 | 784 | 0 | 31 % | 95 |

<!-- /sim -->

All three groups take the same first-attempt check. In training, the unrestricted random group draws from all available words, so many words cannot advance the current letter. The focused random group draws uniformly from words containing the target letter in all stages. This second comparison isolates the added value of word selection beyond requiring a target letter.

The median beginner opened the last letter in 82 rounds with the app and in 81 with focused random words. The app reduced immediate word repetition from 26% to 18%: the first letters have few words, 41 for S, and a round takes 25 of them. These simulations do not establish faster learning in people. Opening the last letter precedes completing it.

### The control group

<!-- sim:learn-control -->

Each of 20 beginners has 3 pairs of letters next to each other in the order, both at 30 % mistakes. Mean share of mistakes after 100 rounds.

| words | seen | hidden | the other letters |
|---|--:|--:|--:|
| the app | 1.4 % | 2.4 % | 1.2 % |
| random with focus | 1.6 % | 2.2 % | 1.3 % |
| random words | 18.6 % | 18.6 % | 8.0 % |

<!-- /sim -->

After 100 rounds the simulated mistake rate for visible weak letters was 1.4% with the app and 1.6% with focused random sampling. For hidden weak letters the corresponding rates were 2.4% and 2.2%: the 75 words each letter has in Learn bring a hidden one most of the way too. Hiding errors also changes which words the simulator repeats and when it passes a check, even for focused random sampling. The seen–hidden contrast alone cannot isolate the effect of adaptive word selection. The simulator models practice effects and does not measure retention in human learners.

## Practice

Every letter is open from the first round and the store is empty, as for a typist who starts with Practice.

### Speed in everyday text

<!-- sim:practice-everyday -->

Mean of 20 typists of each kind: wpm in everyday text, before Practice and after so many letters typed. Everyday words: drawn from the word level as often as they come in everyday text. Again and different: as in Learn's table, over the first 40 rounds.

| typist | words | before | 1000 | 2000 | 4000 | 8000 | again | different |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| beginner | the app | 17.6 | 29.0 | 37.2 | 46.9 | 53.1 | 0 % | 695 |
| beginner | everyday words | 17.6 | 28.8 | 37.0 | 46.8 | 53.1 | 17 % | 476 |
| beginner | random words | 17.6 | 28.8 | 37.6 | 46.7 | 52.4 | 2 % | 880 |
| middle | the app | 30.0 | 39.6 | 45.3 | 50.5 | 54.2 | 1 % | 706 |
| middle | everyday words | 30.0 | 39.9 | 45.4 | 50.8 | 54.4 | 17 % | 476 |
| middle | random words | 30.0 | 39.7 | 45.3 | 50.3 | 53.5 | 2 % | 880 |
| quick | the app | 47.4 | 63.6 | 72.9 | 82.9 | 90.8 | 1 % | 716 |
| quick | everyday words | 47.4 | 63.5 | 73.0 | 83.0 | 90.8 | 17 % | 476 |
| quick | random words | 47.4 | 63.5 | 72.8 | 82.3 | 89.7 | 2 % | 880 |

<!-- /sim -->

**The choice of words hardly changes how fast everyday speed grows.** The three texts stay within 2 wpm of each other at every point; what counts is how much is typed. The app's text hardly repeats the round before it, as everyday text does. The next tables show what its words give: the goal is reached sooner, slow letters and slow pairs catch up.

### The speed goal

<!-- sim:practice-goal -->

20 typists of each kind type 300 rounds. First goal: rounds until the goal first steps up from 30 wpm (median; stuck: not in 300 rounds). The other columns are medians after the last round; own wpm is the typist's real speed, from the mean time per letter.

| typist | words | first goal | stuck | goal then, wpm | word level then | own wpm then |
|---|---|--:|--:|--:|--:|--:|
| beginner | the app | 40 | 0 | 50 | 10 (25000 words) | 59 |
| beginner | random words | 217 | 2 | 50 | 10 (25000 words) | 59 |
| middle | the app | 33 | 0 | 50 | 10 (25000 words) | 60 |
| middle | random words | 157 | 0 | 50 | 10 (25000 words) | 59 |
| fast, steady | the app | 3 | 0 | 60 | 10 (25000 words) | 64 |
| fast, steady | random words | 3 | 0 | 60 | 10 (25000 words) | 64 |

<!-- /sim -->

The first three rounds set the goal where the typist is, so the fast typist has theirs after them with any words. A slower typist reaches the first goal by typing, about five times sooner with the app. From then on the goal follows the typist and stops where their rounds are, and the word level climbs.

**Why the goal needs both the letters and the rounds.** Mastered letters alone overestimate speed: a letter's time leaves out reading a word and the spaces, and its time part is scaled against a fixed `SlowMs`, so at a high goal a letter well slower than the goal still reads as mastered. On letters alone the goal runs away from the typist, and every round is too slow for it. The last three rounds must be at the *next* goal, not at the current one and not only near the next: a round under 90 % of its goal fails, so a typist who stopped improving would step up by chance and then fail half of the rounds. Six consecutive regular rounds below 90 % of the same goal trigger recalibration based on their median speed (`LowerRounds` and `LowerSpeed` in `internal/config/config.go`): that is for a goal out of reach, after a long break or picked by hand on an older version of the page.

The letters are those the word level times: a letter that begins a word is not timed, as its time has the reading in it. The 200 most common words have no q, x or z, and j only in *just*; the top 500 time no j and no q, the top 1000 no q. A goal that waited for them would not rise at these levels.

### The control group

<!-- sim:practice-control -->

Each of 20 beginners has 3 pairs of letters next to each other in the order, both at 900 ms per press. Mean time per press after 30 rounds.

| words | seen | hidden | the other letters |
|---|--:|--:|--:|
| the app | 258 ms | 332 ms | 250 ms |
| random words | 314 ms | 331 ms | 279 ms |

<!-- /sim -->

With the app the slow letters it saw come close to the rest, while those it never saw stay slower; with random words both groups stay slow. Later every letter reaches the typist's floor and the groups cannot differ.

## What it gives to know the hands

"Without the hands" is the app with `Engine.Rounds` = 0: it knows the letters but not the last rounds, so a round has no families, no missed words of earlier rounds, and no word rests.

<!-- sim:levels -->

20 beginners who also stumble on 6 of the 30 most common pairs (+400 ms) type Learn until every letter is open and, from a new start, Practice until the first speed goal. Medians of the rounds and of the letters typed in them; the mean delay left on the pairs after 4000 letters of Practice.

| words | Learn: all letters | typed | Practice: first goal | typed | pair delay left |
|---|--:|--:|--:|--:|--:|
| the app | 82 | 12134 | 41 | 6811 | 133 ms |
| without the hands | 81 | 11370 | 38 | 5194 | 222 ms |
| random words | 743 | 130175 | 217 | 42976 | 209 ms |

<!-- /sim -->

The hands bring the slow pairs down: for the same typing about 40 % less delay is left on them. Without the hands the app is no better at the pairs than random words are. They do not open letters sooner or bring the first goal closer: it takes about as many rounds, and longer ones, as the words of the families are long.

## The picture: one trainer, two typists

![Two typists with different slow pairs get different words from the same trainer](simulation.svg)

Two typists who type every letter equally well and have different slow pairs: A stumbles on th and er, B on in and ou. They do not learn, so the slow pairs are still there after 20 Practice rounds. The picture shows the pairs the app found and all the words of round 21, the ones with a found pair coloured. It is drawn by `go run ./tools/sim -svg data/simulation.svg`.
