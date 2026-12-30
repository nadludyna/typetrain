# Simulation: how fast the modes teach

Simulated typists of known skill type rounds through the app's own handlers and settings; the tables compare the words the app chooses with random words and with everyday text. Practice is the code's name for the mode that the page calls Reinforce.

The tables are written by the simulator: `go run ./tools/sim -write data/simulation.md` from the repository root (a few minutes on 4 cores). `go test ./tools/sim/...` checks the main claims below on 3 beginners: at most a third of the rounds they need with random words, weaker letters where the app cannot see them, a goal within reach, and less delay on the slow pairs.

## How the app chooses words

A round has 30 words (`internal/engine/round.go`):

- **Two families** of words run through it. The words of a family share a move of three keys: *night, right, fought*. The app picks the families that cost this typist the most: how common the words are, times how much longer than usual the typist takes for the move, measured over the last 20 rounds. In Learn, every word of the families has the letter in focus.
- **Short words** begin and end the round.
- **Missed words** come back, up to five a round: one missed at the start of a round at its end, the others in the next round, then 3 and 9 rounds after they were typed right. Only the 5000 most common words do.
- **Letters behind the goal** take turns in the other places.
- **Rest.** A word is likely again only about 20 rounds after it was typed. A family rests with its words, and a letter waits for its turn while they do, so two rounds in a row are seldom about the same move.

## How it works

- **The app, not a copy of it.** Each typist gets their own app: `trainer.New` with `config.Default()`, a memory store and the HTTP handlers of Learn and Practice. A round is sent the way the page sends it: the first request brings four of its five portions, the second one, after the first portion is typed, the last, with the words typed with a mistake; then the result has every press. In Learn the check that opens a letter is typed to its last word, and opens it if every open letter is still mastered then. On the page the letters are off the keyboard in a check; the simulated typists do not look at one, so the checks they lose are fewer than a person's may be. In Practice the word level follows the standing after each round, as the page does.
- **Random words** are the baseline: words drawn from the open letters (Learn) or the word level (Practice), each as likely as any other. They are sent as the same result, so letters open, the goal steps and the level moves by the same rules.
- **Everyday words** are the second baseline in Practice: words of the level drawn as often as they come in everyday text.
- **The typist.** Each letter starts with a share of mistakes and a time per press drawn between two bounds, and every press of it moves both a little closer to a floor. Three kinds: a beginner and a middle typist, who learn, and a fast, steady one, who does not. Their numbers are in `sim.Default` and `sim.Kinds`.
- **The typist with real hands**, for speed in everyday text. Every pair of letters has its own delay, the tenth press in a row teaches less than the first, skill fades a little when it is not used, and a word typed often becomes one move (`Params.Hands`). The quick typist here learns too.
- **The control group.** A beginner gets pairs of letters next to each other in the opening order, so opened at about the same time, both letters equally weak. A coin decides which letter of a pair is hidden: the app receives its presses as clean and at the round's mean time. It takes the letter for an average one and leans on it only as it would on that, while it is new in Learn and while the typist is behind the goal in Practice. The typist still learns it whenever it comes in a word.

Every random source has a fixed seed, so a run repeats exactly. Every table has the same typists; some give them weak letters or slow pairs, so the same measure differs a little between tables.

## Learn

### Rounds to open the letters

<!-- sim:learn-open -->

Median of 20 typists of each kind. Checks: the rounds that open a letter, those lost too, on top of the others; stuck: did not open every letter in 1000 rounds. Again: the words of a round that the round before it had; different: words met in the first 40 rounds.

| typist | words | half the letters | all 26 | checks | stuck | again | different |
|---|---|--:|--:|--:|--:|--:|--:|
| beginner | the app | 15 | 42 | 20 | 0 | 12 % | 782 |
| beginner | random words | 30 | 452 | 20 | 0 | 11 % | 467 |
| middle | the app | 13 | 37 | 20 | 0 | 9 % | 788 |
| middle | random words | 25 | 333 | 20 | 0 | 9 % | 526 |
| fast, steady | the app | 10 | 25 | 20 | 0 | 9 % | 766 |
| fast, steady | random words | 21 | 267 | 20 | 0 | 8 % | 578 |

<!-- /sim -->

The gap is largest for the last letters: random words rarely contain a newly opened rare letter, so it takes long to collect enough presses of it. The text stays about as varied as with random words. A round has a little more of the one before it than random words do, as missed words come back and few words have the letter in focus.

### The control group

<!-- sim:learn-control -->

Each of 20 beginners has 3 pairs of letters next to each other in the order, both at 30 % mistakes. Mean share of mistakes after 60 rounds.

| words | seen | hidden | the other letters |
|---|--:|--:|--:|
| the app | 1.5 % | 4.2 % | 1.3 % |
| random words | 13.5 % | 13.2 % | 6.4 % |

<!-- /sim -->

With the app, the weak letters it never saw end much weaker than those it saw, which are as good as the rest: the gain comes from targeting the weak letters. With random words both groups end close. For a single typist the hidden letters can end as good as the seen ones when they are common, so the claim holds for the mean.

## Practice

Every letter is open from the first round and the store is empty, as for a typist who starts with Practice.

### Speed in everyday text

<!-- sim:practice-everyday -->

Mean of 20 typists of each kind: wpm in everyday text, before Practice and after so many letters typed. Everyday words: drawn from the word level as often as they come in everyday text. Again and different: as in Learn's table, over the first 40 rounds.

| typist | words | before | 1000 | 2000 | 4000 | 8000 | again | different |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| beginner | the app | 17.6 | 28.8 | 37.4 | 47.5 | 53.6 | 13 % | 613 |
| beginner | everyday words | 17.6 | 28.6 | 36.2 | 46.1 | 53.1 | 26 % | 401 |
| beginner | random words | 17.6 | 29.0 | 37.3 | 47.1 | 53.0 | 6 % | 770 |
| middle | the app | 30.0 | 39.8 | 45.4 | 50.7 | 54.6 | 8 % | 756 |
| middle | everyday words | 30.0 | 39.9 | 45.4 | 50.9 | 54.6 | 19 % | 552 |
| middle | random words | 30.0 | 39.8 | 45.4 | 50.3 | 53.7 | 3 % | 1042 |
| quick | the app | 47.4 | 63.2 | 73.1 | 83.1 | 91.5 | 7 % | 778 |
| quick | everyday words | 47.4 | 63.7 | 73.1 | 83.2 | 91.3 | 17 % | 579 |
| quick | random words | 47.4 | 63.3 | 72.7 | 82.3 | 90.0 | 2 % | 1080 |

<!-- /sim -->

**The choice of words hardly changes how fast everyday speed grows.** The three texts stay within 2 wpm of each other at every point; what counts is how much is typed. The app's text repeats about half as much as everyday text, though more than random words. The next tables show what its words give: the goal is reached sooner, slow letters and slow pairs catch up.

### The speed goal

<!-- sim:practice-goal -->

20 typists of each kind type 300 rounds. First goal: rounds until the goal first steps up from 30 wpm (median; stuck: not in 300 rounds). The other columns are medians after the last round; own wpm is the typist's real speed, from the mean time per letter.

| typist | words | first goal | stuck | goal then, wpm | word level then | own wpm then |
|---|---|--:|--:|--:|--:|--:|
| beginner | the app | 51 | 0 | 50 | 10 (25000 words) | 59 |
| beginner | random words | 222 | 0 | 50 | 10 (25000 words) | 59 |
| middle | the app | 34 | 0 | 50 | 10 (25000 words) | 59 |
| middle | random words | 135 | 0 | 50 | 10 (25000 words) | 60 |
| fast, steady | the app | 3 | 0 | 60 | 10 (25000 words) | 64 |
| fast, steady | random words | 3 | 0 | 60 | 10 (25000 words) | 64 |

<!-- /sim -->

The first three rounds set the goal where the typist is, so the fast typist has theirs after them with any words. A slower typist reaches the first goal by typing, about four times sooner with the app. From then on the goal follows the typist and stops where their rounds are, and the word level climbs.

**Why the goal needs both the letters and the rounds.** Mastered letters alone overestimate speed: a letter's time leaves out reading a word and the spaces, and its time part is scaled against a fixed `SlowMs`, so at a high goal a letter well slower than the goal still reads as mastered. On letters alone the goal runs away from the typist, every round fails, and the word level falls to the first one. The last three rounds must be at the *next* goal, not at the current one and not only near the next: a round under 90 % of its goal fails, so a typist who stopped improving would step up by chance and then fail half of the rounds. Three usual rounds in a row under 90 % take the goal down to where the typist is: that is for a goal out of reach, after a long break or picked by hand on an older version of the page.

The letters are those the word level times: a letter that begins a word is not timed, as its time has the reading in it. The 200 most common words have no q, x or z, and j only in *just*; the top 500 time no j and no q, the top 1000 no q. A goal that waited for them would not rise at these levels.

### The control group

<!-- sim:practice-control -->

Each of 20 beginners has 3 pairs of letters next to each other in the order, both at 900 ms per press. Mean time per press after 30 rounds.

| words | seen | hidden | the other letters |
|---|--:|--:|--:|
| the app | 291 ms | 345 ms | 270 ms |
| random words | 331 ms | 341 ms | 289 ms |

<!-- /sim -->

With the app the slow letters it saw come close to the rest, while those it never saw stay slower; with random words both groups stay slow. Later every letter reaches the typist's floor and the groups cannot differ.

## What it gives to know the hands

"Without the hands" is the app with `Engine.Rounds` = 0: it knows the letters but not the last rounds, so a round has no families, no missed words of earlier rounds, and no word rests.

<!-- sim:levels -->

20 beginners who also stumble on 6 of the 30 most common pairs (+400 ms) type Learn until every letter is open and, from a new start, Practice until the first speed goal. Medians of the rounds and of the letters typed in them; the mean delay left on the pairs after 4000 letters of Practice.

| words | Learn: all letters | typed | Practice: first goal | typed | pair delay left |
|---|--:|--:|--:|--:|--:|
| the app | 43 | 8276 | 51 | 7631 | 128 ms |
| without the hands | 43 | 7483 | 51 | 5996 | 209 ms |
| random words | 421 | 78300 | 239 | 50521 | 194 ms |

<!-- /sim -->

The hands bring the slow pairs down: for the same typing about 40 % less delay is left on them. Without the hands the app is no better at the pairs than random words are. They do not open letters sooner or bring the first goal closer: it takes about as many rounds, and longer ones, as the words of the families are long.

## The picture: one trainer, two typists

![Two typists with different slow pairs get different words from the same trainer](simulation.svg)

Two typists who type every letter equally well and have different slow pairs: A stumbles on th and er, B on in and ou. They do not learn, so the slow pairs are still there after 20 Practice rounds. The picture shows the pairs the app found and all the words of round 21, the ones with a found pair coloured. It is drawn by `go run ./tools/sim -svg data/simulation.svg`.
