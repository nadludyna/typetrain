package main

// The words of the modes, as the app builds them, must beat random words, and
// the gain must come from targeting the weak letters and stumble pairs.

import (
	"testing"

	"typetrain/internal/config"
	"typetrain/tools/sim/sim"
)

const (
	typists = 3
	minGain = 3 // random words need at least this many times the rounds to reach the goal
)

func TestLearn_AppBeatsRandom(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	for seed := int64(1); seed <= typists; seed++ {
		app, err := sim.RunUnlock(cfg, p, seed, sim.AppWords)
		if err != nil {
			t.Fatal(err)
		}
		if app.All == 0 {
			t.Errorf("typist %d: the app did not open every letter in %d rounds", seed, p.MaxRounds)
			continue
		}
		q := p
		q.MaxRounds = minGain * app.All
		random, err := sim.RunUnlock(cfg, q, seed, sim.RandomWords)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("typist %d: the app opened every letter in %d rounds, random words: %d (0 = not in %d)", seed, app.All, random.All, q.MaxRounds)
		if random.All != 0 {
			t.Errorf("typist %d: random words opened every letter in %d rounds, the app in %d: less than %d times more",
				seed, random.All, app.All, minGain)
		}
	}
}

func TestLearn_ControlLettersStayWeaker(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	seen, hidden := 0.0, 0.0
	for seed := int64(1); seed <= typists; seed++ {
		c, err := sim.RunControl(cfg, p, seed, sim.AppWords)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("typist %d, %d rounds: seen %.3f, hidden %.3f", seed, c.Rounds, c.Seen, c.Hidden)
		seen, hidden = seen+c.Seen, hidden+c.Hidden
	}
	// One typist can have a common letter hidden, practised enough without
	// targeting; the claim is about the mean.
	if hidden < 2*seen {
		t.Errorf("the letters the trainer never saw (%.3f) are not twice as weak as those it saw (%.3f)", hidden/typists, seen/typists)
	}
}

func TestPractice_AppReachesTheFirstGoalFaster(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	for seed := int64(1); seed <= typists; seed++ {
		q := p
		q.PracticeRounds = p.PracticeRounds / 3
		app, err := sim.RunSpeed(cfg, q, seed, sim.AppWords)
		if err != nil {
			t.Fatal(err)
		}
		if app.First == 0 {
			t.Errorf("typist %d: the app did not reach the first speed goal in %d rounds", seed, q.PracticeRounds)
			continue
		}
		q.PracticeRounds = minGain * app.First
		random, err := sim.RunSpeed(cfg, q, seed, sim.RandomWords)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("typist %d: the app reached the first goal in %d rounds, random words: %d (0 = not in %d)", seed, app.First, random.First, q.PracticeRounds)
		if random.First != 0 {
			t.Errorf("typist %d: random words reached the first goal in %d rounds, the app in %d: less than %d times more",
				seed, random.First, app.First, minGain)
		}
	}
}

func TestPractice_GoalStaysWithinReachOfTheTypist(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	q := p
	q.PracticeRounds = p.PracticeRounds / 2
	for seed := int64(1); seed <= typists; seed++ {
		r, err := sim.RunSpeed(cfg, q, seed, sim.AppWords)
		if err != nil {
			t.Fatal(err)
		}
		goal := cfg.Engine.TargetWPM + float64(r.Step)*cfg.Laps.StepWPM
		t.Logf("typist %d after %d rounds: goal %.0f wpm, own %.0f wpm, word level %d", seed, q.PracticeRounds, goal, r.WPM, r.Level)
		if cfg.Levels.FailSpeed*goal > r.WPM {
			t.Errorf("typist %d: the goal %.0f wpm ran away from the typist's %.0f wpm", seed, goal, r.WPM)
		}
		if r.Level == 1 {
			t.Errorf("typist %d: the word level fell back to the first one", seed)
		}
	}
}

func TestPractice_ControlLettersStaySlower(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	seen, hidden := 0.0, 0.0
	for seed := int64(1); seed <= typists; seed++ {
		c, err := sim.RunSpeedControl(cfg, p, seed, sim.AppWords)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("typist %d: seen %.0f ms, hidden %.0f ms", seed, c.Seen, c.Hidden)
		seen, hidden = seen+c.Seen, hidden+c.Hidden
	}
	if hidden <= seen {
		t.Errorf("the letters the trainer never saw (%.0f ms) are no slower than those it saw (%.0f ms)", hidden/typists, seen/typists)
	}
}

func TestLevels_LettersAndPairsEachGiveSomething(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	p.MaxRounds = 1 // only Practice is checked here
	vs := sim.Variants()
	var app, noLetters, noPairs, random sim.Variant
	for _, v := range vs {
		switch v.Name {
		case "random words":
			random = v
		case "the app":
			app = v
		case "without the letters":
			noLetters = v
		case "without the pairs":
			noPairs = v
		}
	}
	goal, goalOff, pairs, pairsOff, pairsRandom := 0, 0, 0.0, 0.0, 0.0
	for seed := int64(1); seed <= typists; seed++ {
		a, err := sim.RunLevels(cfg, p, seed, app)
		if err != nil {
			t.Fatal(err)
		}
		l, err := sim.RunLevels(cfg, p, seed, noLetters)
		if err != nil {
			t.Fatal(err)
		}
		pr, err := sim.RunLevels(cfg, p, seed, noPairs)
		if err != nil {
			t.Fatal(err)
		}
		r, err := sim.RunLevels(cfg, p, seed, random)
		if err != nil {
			t.Fatal(err)
		}
		t.Logf("typist %d: first goal %d, without letters %d; pair delay %.0f, without pairs %.0f, random words %.0f ms",
			seed, a.FirstGoal, l.FirstGoal, a.Pairs, pr.Pairs, r.Pairs)
		goal, goalOff, pairs, pairsOff = goal+a.FirstGoal, goalOff+l.FirstGoal, pairs+a.Pairs, pairsOff+pr.Pairs
		pairsRandom += r.Pairs
	}
	if 2*goalOff < 3*goal {
		t.Errorf("without the letter level Practice reached the first goal in %d rounds in all, with it %d: not 1.5 times more", goalOff, goal)
	}
	if pairsOff <= pairs {
		t.Errorf("without the pair level the pairs kept %.0f ms of delay, with it %.0f ms", pairsOff/typists, pairs/typists)
	}
	if pairsRandom <= pairs {
		t.Errorf("random words left %.0f ms of delay on the pairs, the app %.0f ms", pairsRandom/typists, pairs/typists)
	}
}
