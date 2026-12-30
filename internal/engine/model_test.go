package engine

import (
	"math"
	"testing"
)

var testParams = Params{
	Alpha: 0.1, ErrAlpha: 0.1, MaxIntervalMs: 2000,
	TargetWPM: 30, SlowMs: 1000, MaxErrorRate: 0.25, ErrorWeight: 0.6, SpeedWeight: 0.4,
	PriorDifficulty: 0.7, PriorStrength: 5,
	MasteryMinSamples: 20, MasteryLevel: 80,
	StartLetters: 6, MinWords: 30, MinWordLetters: 2, CommonWords: 1000,
	AheadPortions: 2, RoundPortions: 5,
	Rounds: 20, MissMs: 1000, SlowFrom: 0.15, Returns: []int{1, 3, 9}, ShortLetters: 4,
}

func near(a, b float64) bool { return math.Abs(a-b) < 1e-9 }

func repeat(s KeyStat, smp Sample, n int) KeyStat {
	for i := 0; i < n; i++ {
		s = Update(s, smp, false, testParams)
	}
	return s
}

func TestTargetMs(t *testing.T) {
	if got := testParams.TargetMs(); !near(got, 400) {
		t.Fatalf("got %v, want 400", got)
	}
}

func TestUpdate_FirstSamplesAreAPlainAverage(t *testing.T) {
	s := Update(KeyStat{}, Sample{Char: "a", Ms: 200}, false, testParams)
	s = Update(s, Sample{Char: "a", Ms: 400}, false, testParams)
	if !near(s.TimeEMA, 300) {
		t.Fatalf("TimeEMA = %v, want 300", s.TimeEMA)
	}
}

func TestUpdate_RecentDataWins(t *testing.T) {
	s := repeat(KeyStat{}, Sample{Errors: 1}, 50)
	s = repeat(s, Sample{Ms: 300}, 50)
	if s.ErrEMA > 0.01 {
		t.Fatalf("ErrEMA = %v, expected the old mistakes to fade", s.ErrEMA)
	}
	if s.Count != 100 {
		t.Fatalf("every press counts: %+v", s)
	}
}

func TestUpdate_IgnoresPausesAndRetries(t *testing.T) {
	s := Update(KeyStat{}, Sample{Ms: 5000}, false, testParams)
	s = Update(s, Sample{Errors: 2, Ms: 300}, false, testParams)
	s = Update(s, Sample{Ms: 0}, false, testParams)
	if s.TimedCount != 0 || s.Count != 3 {
		t.Fatalf("no sample should be timed: %+v", s)
	}
}

func TestDifficulty_UnknownLetterEqualsPrior(t *testing.T) {
	if got := Difficulty(KeyStat{}, testParams); !near(got, testParams.PriorDifficulty) {
		t.Fatalf("got %v, want prior %v", got, testParams.PriorDifficulty)
	}
}

func TestDifficulty_ShrinkageNeedsEvidence(t *testing.T) {
	one := Update(KeyStat{}, Sample{Ms: 200}, false, testParams)
	if d := Difficulty(one, testParams); d < 0.5 {
		t.Fatalf("after 1 sample difficulty = %v, should still be close to the prior", d)
	}
	many := repeat(KeyStat{}, Sample{Ms: 200}, 100)
	if d := Difficulty(many, testParams); d > 0.05 {
		t.Fatalf("after 100 perfect samples difficulty = %v, should be near 0", d)
	}
}

func TestRawDifficulty_Bounds(t *testing.T) {
	worst := KeyStat{Count: 10, ErrEMA: 1, TimeEMA: 5000, TimedCount: 10}
	best := KeyStat{Count: 10, ErrEMA: 0, TimeEMA: 100, TimedCount: 10}
	if d := RawDifficulty(worst, testParams); !near(d, 1) {
		t.Errorf("worst = %v, want 1", d)
	}
	if d := RawDifficulty(best, testParams); !near(d, 0) {
		t.Errorf("best = %v, want 0", d)
	}
	mid := KeyStat{Count: 10, TimeEMA: 700, TimedCount: 10}
	if d := RawDifficulty(mid, testParams); !near(d, 0.2) {
		t.Errorf("mid = %v, want 0.2", d)
	}
}

func TestMastered(t *testing.T) {
	fast := repeat(KeyStat{}, Sample{Ms: 300}, 20)
	if !Mastered(fast, testParams) {
		t.Error("20 clean presses at 300 ms should be mastered")
	}
	if Mastered(repeat(KeyStat{}, Sample{Ms: 300}, 19), testParams) {
		t.Error("19 samples is below MasteryMinSamples")
	}
	if Mastered(repeat(KeyStat{}, Sample{Ms: 800}, 50), testParams) {
		t.Error("800 ms, twice the 400 ms target, should be below the mastery level")
	}
}

func cleanPresses(n int, ms float64) []Sample {
	out := make([]Sample, n)
	for i := range out {
		out[i] = Sample{Char: "a", Ms: ms}
	}
	return out
}

func clean(s KeyStat, ms float64, n int) KeyStat {
	return repeat(s, Sample{Char: "a", Ms: ms}, n)
}

func TestHeld_MasteredIsNeverTakenBack(t *testing.T) {
	s := Apply(nil, cleanPresses(25, 300), testParams)["a"]
	if !s.Held || !Mastered(s, testParams) {
		t.Fatalf("25 clean presses at 300 ms: want mastered and held, got %+v", s)
	}
	before := Level(s, testParams)
	bad := []Sample{}
	for i := 0; i < 5; i++ {
		bad = append(bad, Sample{Char: "a", Errors: 1})
	}
	bad = append(bad, cleanPresses(30, 900)...)
	s = Apply(map[string]KeyStat{"a": s}, bad, testParams)["a"]
	if Level(s, testParams) >= before || MeetsGoal(s, testParams) {
		t.Fatalf("mistakes and slow presses should lower the level: %.1f -> %.1f", before, Level(s, testParams))
	}
	if !Mastered(s, testParams) {
		t.Errorf("a mastered letter lost its mastery (level %.1f)", Level(s, testParams))
	}
}

// Learn's accuracy rules decide when the next letter opens. Whether a letter met the speed goal is for Practice, so it
// is kept at every stage of Learn.
func TestHeld_AtEveryStageOfLearn(t *testing.T) {
	learning := accParams()
	practice := learning.Practice()
	s := Apply(nil, cleanPresses(25, 300), learning)
	s = Apply(s, cleanPresses(60, 900), learning) // slower again: under the goal now
	if MeetsGoal(s["a"], practice) || !Mastered(s["a"], practice) {
		t.Errorf("a letter that met the speed goal while Learn had letters left is mastered in Practice: %+v", s["a"])
	}
}

func TestLevel_OneSlipMovesItALittle(t *testing.T) {
	p := testParams
	p.ErrAlpha = 0.05
	s := repeat(KeyStat{}, Sample{Char: "a", Ms: 300}, 60)
	before := Level(s, p)
	s = Update(s, Sample{Char: "a", Errors: 1}, false, p)
	if d := before - Level(s, p); d <= 0 || d > 15 {
		t.Errorf("one slip after 60 clean presses moved the level by %.1f, want a little", d)
	}
	if !near(Level(KeyStat{}, p), 100*(1-p.PriorDifficulty)) {
		t.Errorf("no data: level %.1f, want 100 - prior", Level(KeyStat{}, p))
	}
}

func TestHeld_NeedsTheGoalFirst(t *testing.T) {
	s := clean(KeyStat{}, 900, 40)
	if s.Held || Mastered(s, testParams) {
		t.Errorf("a letter at %.0f ms (level %.1f) counts as mastered", s.TimeEMA, Level(s, testParams))
	}
}

// The first press of a batch and a press right after a space begin a word:
// they count for accuracy, not for speed (the time includes reading the word).
func TestApply_WordStartsAreNotTimed(t *testing.T) {
	p := Params{Alpha: 0.1, ErrAlpha: 0.05, MaxIntervalMs: 2000, TargetWPM: 40, SlowMs: 1000, ErrorWeight: 0.6, SpeedWeight: 0.4}
	got := Apply(nil, []Sample{
		{Char: "t", Ms: 900}, // the batch begins a word
		{Char: "o", Ms: 200},
		{Char: " ", Ms: 150},
		{Char: "s", Ms: 1500}, // after a space: reading the next word
		{Char: "o", Ms: 220},
		{Char: "s", Ms: 250}, // inside a word: timed
	}, p)
	for _, c := range []struct {
		ch           string
		count, timed int
		ms           float64
	}{{"t", 1, 0, 0}, {"o", 2, 2, 0}, {" ", 1, 1, 150}, {"s", 2, 1, 250}} {
		s := got[c.ch]
		if s.Count != c.count || s.TimedCount != c.timed || (c.ms > 0 && s.TimeEMA != c.ms) {
			t.Errorf("%q: count %d timed %d time %v, want count %d timed %d time %v", c.ch, s.Count, s.TimedCount, s.TimeEMA, c.count, c.timed, c.ms)
		}
	}
	if got := Apply(nil, nil, p); len(got) != 0 {
		t.Errorf("no presses: %v", got)
	}
}

// A letter met only where words begin has a pace of its own on the page, without the reading in it, and the model still
// counts it as not timed.
func TestPaces_ALetterThatOnlyBeginsWords(t *testing.T) {
	typed := func(text string, first, inside map[string]float64) []Sample {
		var out []Sample
		for i, r := range text {
			c, of, ms := string(r), inside, 200.0
			if i == 0 || text[i-1] == ' ' {
				of, ms = first, 300
			}
			if v, ok := of[c]; ok {
				ms = v
			}
			out = append(out, Sample{Char: c, Ms: ms})
		}
		return out
	}
	// 300 ms at the beginning of a word is 200 inside one, and j takes a fifth more than the others there
	keys := typed("the just and the other to just ", map[string]float64{"j": 360}, nil)
	stats := Apply(nil, keys, testParams)
	got := Paces(stats)
	if j := got["j"]; j < 210 || j > 240 {
		t.Errorf("j takes %v ms, want a little more than the 200 of the letters inside words", j)
	}
	if !near(got["h"], 200) || !near(got["t"], 200) {
		t.Errorf("a letter timed inside words keeps that time: h %v, t %v", got["h"], got["t"])
	}
	if _, ok := got["q"]; ok {
		t.Error("a letter never typed has no pace")
	}
	if s := stats["j"]; s.TimedCount != 0 || s.TimeEMA != 0 || s.StartCount != 2 || MeetsGoal(repeat(s, Sample{}, 100), testParams) {
		t.Errorf("for the model j is not timed: %+v", s)
	}
	// once it was met inside a word, that time is its pace
	stats = Apply(stats, typed("enjoy ", nil, map[string]float64{"j": 250}), testParams)
	if got := Paces(stats)["j"]; !near(got, 250) {
		t.Errorf("j takes %v ms after enjoy, want 250", got)
	}
	// a mistake, a pause and a press with no time measure nothing
	stats = Apply(nil, []Sample{{Char: "j", Ms: 300, Errors: 1}, {Char: "o", Ms: 200}, {Char: " ", Ms: 1}, {Char: "j", Ms: testParams.MaxIntervalMs + 1}, {Char: " ", Ms: 1}, {Char: "j"}}, testParams)
	if s := stats["j"]; s.StartCount != 0 || s.Count != 3 {
		t.Errorf("no press of j was timed: %+v", s)
	}
}

// With no time of a word's beginning to compare with there is no pace, and never one that is not a number.
func TestPaces_NothingToCompareWith(t *testing.T) {
	for name, stats := range map[string]map[string]KeyStat{
		"starts that took no time": {"j": {Count: 5, StartCount: 5}, "t": {Count: 5, TimedCount: 5, TimeEMA: 200}},
		"nothing inside words":     {"j": {Count: 5, StartCount: 5, StartEMA: 260}},
	} {
		if j, ok := Paces(stats)["j"]; ok {
			t.Errorf("%s: j takes %v ms", name, j)
		}
	}
}
