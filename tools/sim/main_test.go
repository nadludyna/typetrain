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
	res, err := each(p.Runs, func(seed int64) (sim.Control, error) { return sim.RunControl(cfg, p, seed, sim.AppWords) })
	if err != nil {
		t.Fatal(err)
	}
	seen, hidden := 0.0, 0.0
	for i, c := range res {
		t.Logf("typist %d: seen %.3f, hidden %.3f", i+1, c.Seen, c.Hidden)
		seen, hidden = seen+c.Seen, hidden+c.Hidden
	}
	// One typist can have a common letter hidden, practised enough without
	// targeting; the claim is about the mean, of as many typists as in
	// data/simulation.md. A letter has 75 words of its own in Learn, which
	// bring a hidden one most of the way too.
	if hidden < 1.5*seen {
		t.Errorf("the letters the trainer never saw (%.3f) are not half as weak again as those it saw (%.3f)", hidden/float64(p.Runs), seen/float64(p.Runs))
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
		if cfg.LowerSpeed*goal > r.WPM {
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

// What the app reads of the typist's hands must be worth having: without it the slow pairs stay slow.
func TestPractice_FamiliesSpeedUpTheSlowPairs(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	p.MaxRounds = 1 // only Practice is checked here
	left := map[string]float64{}
	for seed := int64(1); seed <= typists; seed++ {
		for _, v := range sim.Variants() {
			l, err := sim.RunLevels(cfg, p, seed, v)
			if err != nil {
				t.Fatal(err)
			}
			t.Logf("typist %d, %s: first goal %d, pair delay %.0f ms", seed, v.Name, l.FirstGoal, l.Pairs)
			left[v.Name] += l.Pairs / typists
		}
	}
	for _, other := range []string{"without the hands", "random words"} {
		if left[other] <= left["the app"] {
			t.Errorf("%s left %.0f ms of delay on the pairs, the app %.0f ms", other, left[other], left["the app"])
		}
	}
}

// A single typo must not send the app after a pair that is fine.
func TestPractice_OneTypoFindsNoSlowPair(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	wrong := map[string]int{}
	for _, v := range sim.SpotVariants() {
		for seed := int64(1); seed <= 4*typists && v.From == sim.AppWords; seed++ {
			slow, others, err := sim.RunFound(cfg, p, seed, v)
			if err != nil {
				t.Fatal(err)
			}
			wrong[v.Name] += others
			t.Logf("typist %d, %s: %d times a slow pair, %d times another", seed, v.Name, slow, others)
		}
	}
	if 3*wrong["the app"] > 2*wrong["one typo counts"] {
		t.Errorf("the app was after a wrong pair %d times, and %d when one typo counts", wrong["the app"], wrong["one typo counts"])
	}
}

// A single typo must not choose the words: what the app then leaves of the slow pairs is less, and of both kinds less than
// random words do.
func TestPractice_OneTypoChoosesNoWords(t *testing.T) {
	t.Parallel()
	cfg, p := config.Default(), sim.Default()
	p.SpotLetters = p.SpotLetters[:1]
	delay, slip := map[string]float64{}, map[string]float64{}
	for _, k := range sim.Learners(p) {
		for _, v := range sim.SpotVariants() {
			res, err := each(4*typists, func(seed int64) ([]sim.Spots, error) { return sim.RunSpots(cfg, k.P, seed, v) })
			if err != nil {
				t.Fatal(err)
			}
			for _, r := range res {
				delay[v.Name] += r[0].Delay / float64(3*len(res))
				slip[v.Name] += 100 * r[0].Slip / float64(3*len(res))
			}
		}
	}
	for name := range delay {
		t.Logf("%s: %.0f ms left on the slow pairs, %.1f %% on the mistyped ones", name, delay[name], slip[name])
	}
	if delay["one typo counts"] <= delay["the app"] {
		t.Error("the slow pairs are no slower when one typo counts")
	}
	if delay["random words"] <= delay["the app"] || slip["random words"] <= slip["the app"] {
		t.Error("random words leave no more of the weak pairs than the app")
	}
}
