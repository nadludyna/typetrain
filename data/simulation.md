# Simulation: how fast the modes teach

Simulated typists of known skill type rounds through the app's own handlers and settings; the tables compare the app's words with random words.

The tables are written by the simulator: `go run ./tools/sim -write data/simulation.md` from the repository root (a few minutes on 4 cores). `go test ./tools/sim/...` checks the claims below on 3 typists: the app needs at most a third of the rounds random words need, and the letters it never sees stay weaker.

## How it works

- **The app, not a copy of it.** Each typist gets their own app: `trainer.New` with `config.Default()`, a memory store and the HTTP handlers of Learn and Reinforce. A round is sent the way the page sends it: the first portion request, one request after each typed portion with the words typed with a mistake, then the result with every press. In Reinforce the word level follows the standing after each round, as the page does.
- **Random words** are the baseline: words drawn from the open letters (Learn) or the word level (Reinforce), sent as the same result, so letters open, the goal steps and the level moves by the same rules.
- **The typist.** Each letter starts with a share of mistakes and a time per press drawn between two bounds, and every press of it moves both a little closer to a floor. Three kinds: a beginner and a middle typist, who learn, and a fast, steady one, who does not. Their numbers are in `sim.Default` and `sim.Kinds`.
- **The control group.** A beginner gets pairs of letters next to each other in the opening order (so about as common and opened at about the same time), both letters equally weak. The app receives the presses of one letter of each pair as clean and at the round's mean time: it never targets that letter, but the typist still learns it whenever it comes in a word.

Every random source has a fixed seed, so a run repeats exactly. Each table uses its own group of typists, so the same measure differs a little between tables.

## Learn

### Rounds to open the letters

<!-- sim:learn-open -->

Median of 20 typists of each kind; stuck: did not open every letter in 1000 rounds.

| typist | words | half the letters | all 26 | stuck |
|---|---|--:|--:|--:|
| beginner | the app | 94 | 150 | 0 |
| beginner | random words | 331 | 956 | 8 |
| middle | the app | 50 | 83 | 0 |
| middle | random words | 187 | 509 | 0 |
| fast, steady | the app | 29 | 60 | 0 |
| fast, steady | random words | 91 | 370 | 0 |

<!-- /sim -->

The gap is largest for the last letters: random words rarely contain a newly opened rare letter, so it takes long to collect enough presses of it.

### The control group

<!-- sim:learn-control -->

Each of 20 beginners has 3 pairs of letters next to each other in the order, both at 30 % mistakes. Mean share of mistakes when every letter is open.

| words | rounds | seen | hidden | the other letters |
|---|--:|--:|--:|--:|
| the app | 148 | 1.7 % | 6.5 % | 1.9 % |
| random words | 987 | 1.6 % | 2.6 % | 1.9 % |

<!-- /sim -->

With the app, the weak letters it never saw end much weaker than those it saw, which are as good as the rest: the gain comes from targeting the weak letters. With random words both groups end close; the small gap left comes from the opening order (when the seen letter of a pair opens first, the next one waits until it is mastered, and gets more practice). For a single typist the hidden letters can end as good as the seen ones when they are common, so the claim holds for the mean.

## Reinforce

Reinforce is the mode named Practice in the interface. Every letter is open from the first round and the store is empty, as for a typist who starts with Reinforce.

### The speed goal

<!-- sim:reinforce-goal -->

20 typists of each kind type 300 rounds. First goal: rounds until the goal first steps up from 30 wpm (median; stuck: not in 300 rounds). The other columns are medians after the last round; own wpm is the typist's real speed, from the mean time per letter.

| typist | words | first goal | stuck | goal then, wpm | word level then | own wpm then |
|---|---|--:|--:|--:|--:|--:|
| beginner | the app | 33 | 0 | 60 | 10 (25000 words) | 60 |
| beginner | random words | 231 | 3 | 60 | 10 (25000 words) | 59 |
| middle | the app | 22 | 0 | 60 | 9 (15000 words) | 60 |
| middle | random words | 129 | 0 | 60 | 10 (25000 words) | 59 |
| fast, steady | the app | 24 | 0 | 60 | 10 (25000 words) | 64 |
| fast, steady | random words | 140 | 0 | 60 | 10 (25000 words) | 64 |

<!-- /sim -->

After the first goal, the goal follows the typist and stops where their rounds are, and the word level climbs.

**Why the goal needs both the letters and the rounds.** Mastered letters alone overestimate speed: a letter's time leaves out reading a word and the spaces, and its time part is scaled against a fixed `SlowMs`, so at a high goal a letter well slower than the goal still reads as mastered. On letters alone the goal runs away from the typist, every round fails, and the word level falls to the first one. The rounds must reach part of the *next* goal, not the current one: otherwise a typist who stopped improving steps up by chance once and then fails every round for good.

### The control group

<!-- sim:reinforce-control -->

Each of 20 beginners has 3 pairs of letters next to each other in the order, both at 900 ms per press. Mean time per press after 30 rounds.

| words | seen | hidden | the other letters |
|---|--:|--:|--:|
| the app | 253 ms | 316 ms | 241 ms |
| random words | 319 ms | 332 ms | 292 ms |

<!-- /sim -->

With the app the slow letters it saw catch up with the rest, while those it never saw stay slower; with random words both groups stay slow. Later every letter reaches the typist's floor and the groups cannot differ.

## Each part of the profile switched off

The typist's profile has five parts: letter, pair, finger, word, time. Three are measured here; the word part (owned words) and the time part (forgetting over days, the warm-up round) need a typist who remembers words and an app clock that moves.

Each part is switched off with the app's own setting, everything else unchanged:

- **letters**: `Engine.Temperature` so high that every word weighs the same whatever its letters (Learn's focus letter, chosen by a fixed rule, stays);
- **pairs**: `Engine.PairBoost` = 0;
- **finger**: `Engine.FingerBoost` = 0.

<!-- sim:levels -->

20 beginners who also stumble on 6 of the 30 most common pairs (+400 ms) and have a weak finger (+10 % mistakes on each of its letters) type Learn until every letter is open and, from a new start, Reinforce until the first speed goal. Medians of the rounds; after 10 Reinforce rounds, how many typists' weak finger the stats named and the mean share of its mistakes; after 30, the mean delay left on the pairs.

| words | Learn: all letters | Reinforce: first goal | finger named | finger mistakes | pair delay left |
|---|--:|--:|--:|--:|--:|
| the app | 146 | 35 | 8 of 20 | 10.3 % | 159 ms |
| without the letters | 151 | 83 | 6 of 20 | 11.7 % | 114 ms |
| without the pairs | 148 | 34 | 9 of 20 | 10.5 % | 214 ms |
| without the finger | 152 | 34 | 8 of 20 | 10.5 % | 158 ms |
| random words | stuck | 244 | 10 of 20 | 13.2 % | 188 ms |

<!-- /sim -->

- **Letters** carry most of the gain in Reinforce. In Learn they change little, because Learn's focus letter and the opening rule do the work there.
- **Pairs** leave less delay than without them or with random words. The letter part pulls the words toward weak letters and away from the pairs, so without it the pairs improve fastest.
- **Why `PairBoost` is 8.** A word with a slow pair weighs `PairBoost` + 1 times more. At 2 the app is no better on the pairs than random words; higher values help the pairs, but at 16 opening the letters in Learn slows down. 8 helps the pairs and leaves the rest where it was.
- **The finger** gives nothing measurable on its own: the profile names the weak finger for few typists in the first rounds, and its letters are already among the weak letters, so the letter part targets them anyway. It stays because it costs nothing measurable either, and the stats show the typist which finger is weak.

## The picture: one trainer, two typists

![Two typists with different weak spots get different words from the same trainer](simulation.svg)

Two typists with the same letters and different weak spots: A has a weak left pinky and stumbles on th and er; B has a weak right index finger and stumbles on in and ou. They do not learn, so the weak spots are still there after 20 Reinforce rounds. The picture shows what the app's stats found then and the first words of the next round, each coloured by the reason the app gives for it (`trainer.Spots.Why`), the letters behind the reason underlined. It is drawn by `go run ./tools/sim -svg data/simulation.svg`.
