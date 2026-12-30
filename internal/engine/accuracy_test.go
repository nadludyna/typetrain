package engine

import (
	"strings"
	"testing"
)

func accParams() Params {
	p := testParams
	p.AccWindow, p.AccGain, p.AccLoss, p.AccSlip = 100, 5, 10, 80
	return p
}

func presses(s KeyStat, p Params, ok, miss int) KeyStat {
	for i := 0; i < miss; i++ {
		s = Update(s, Sample{Char: "a", Errors: 1}, false, p)
	}
	for i := 0; i < ok; i++ {
		s = Update(s, Sample{Char: "a"}, false, p)
	}
	return s
}

func TestAccuracy_ARightPressAddsAndAMissTakes(t *testing.T) {
	p := accParams()
	s := KeyStat{}
	for _, c := range []struct{ ok, miss, want int }{{0, 0, 0}, {0, 2, 0}, {1, 0, 5}, {18, 0, 95}, {0, 1, 85}, {30, 0, 100}, {0, 1, 90}, {0, 11, 0}} {
		if s = presses(s, p, c.ok, c.miss); Accuracy(s, p) != c.want {
			t.Errorf("then %d misses and %d right: %d %%, want %d", c.miss, c.ok, Accuracy(s, p), c.want)
		}
	}
}

func TestAccuracy_KeepsTheLastPresses(t *testing.T) {
	p := accParams()
	if s := presses(KeyStat{}, p, 150, 50); len(s.Hits) != 100 || strings.Contains(s.Hits, "0") {
		t.Fatalf("%d presses kept with misses %v, want the last 100", len(s.Hits), strings.Contains(s.Hits, "0"))
	}
}

// A press that is no longer kept still counts: the number is the one the page shows live, press by press.
func TestAccuracy_IsTheSameOncePressesAreDropped(t *testing.T) {
	p := accParams()
	s, want := presses(KeyStat{}, p, 10, 0), 50
	for i := range 300 {
		if i%3 == 2 {
			s, want = presses(s, p, 0, 1), want-10
		} else {
			s, want = presses(s, p, 1, 0), want+5
		}
		if got := Accuracy(s, p); got != want || len(s.Hits) > p.AccWindow {
			t.Fatalf("after %d presses: %d %% with %d kept, want %d %%", 11+i, got, len(s.Hits), want)
		}
	}
	if s = StartOver(map[string]KeyStat{"a": s})["a"]; Accuracy(s, p) != 0 {
		t.Errorf("%d %% after starting over, want 0", Accuracy(s, p))
	}
}

// Until 2026-12 a letter with 9 right presses was saved without Slipped, though its mark was at 19.
func TestMastered_ALetterSavedBeforeItsMark(t *testing.T) {
	p := accParams()
	for n, want := range map[int]bool{9: false, 16: false, 18: false, 19: true, 40: true} {
		if s := (KeyStat{Count: n, Hits: strings.Repeat("1", n)}); Mastered(s, p) != want {
			t.Errorf("%d right presses saved: mastered %v, want %v", n, !want, want)
		}
	}
	s := KeyStat{Count: 16, Hits: strings.Repeat("1", 16)}
	if s = presses(s, p, 1, 0); Mastered(s, p) {
		t.Errorf("mastered at %d %%", Accuracy(s, p))
	}
}

func TestAccuracy_RulesOffKeepTheOldModel(t *testing.T) {
	s := presses(KeyStat{}, testParams, 30, 0)
	if s.Hits != "" {
		t.Fatalf("hits recorded with the rules off: %q", s.Hits)
	}
}

// A letter is mastered at 100 %, though a miss came after it in the same round, until it falls under AccSlip; then it has to
// come back to 100 %.
func TestMastered_FromAHundredToTheSlip(t *testing.T) {
	p := accParams()
	s := KeyStat{}
	for _, c := range []struct {
		ok, miss int
		want     bool
	}{{0, 0, false}, {19, 0, false}, {1, 0, true}, {0, 2, true}, {0, 1, false}, {5, 0, false}, {1, 0, true}} {
		if s = presses(s, p, c.ok, c.miss); Mastered(s, p) != c.want {
			t.Errorf("at %d %%: mastered %v, want %v", Accuracy(s, p), !c.want, c.want)
		}
	}
}

// A letter typed only after every letter was open has no presses kept, by the rules until 2026-12: it stays mastered.
func TestMastered_ALetterWithoutKeptPresses(t *testing.T) {
	p := accParams()
	s := KeyStat{Count: 40}
	if !Mastered(s, p) || Accuracy(s, p) != 100 {
		t.Fatalf("mastered %v at %d %%", Mastered(s, p), Accuracy(s, p))
	}
	if s = presses(s, p, 0, 1); !Mastered(s, p) || Accuracy(s, p) != 90 {
		t.Fatalf("after a miss: mastered %v at %d %%, want true at 90", Mastered(s, p), Accuracy(s, p))
	}
}

func accGen(t *testing.T) (*Generator, Params) {
	p := accParams()
	g := NewGenerator(testWords, nil, nil, p)
	if g.Start() >= len(g.Order()) {
		t.Skip("test list opens every letter at once")
	}
	return g, p
}

func mastered(p Params) KeyStat { return presses(KeyStat{}, p, 100, 0) }

func TestReady_AccuracyRules(t *testing.T) {
	g, p := accGen(t)
	n := g.Start() + 1
	open := g.Order()[:n]
	st := map[string]KeyStat{}
	if g.Ready(st, n, p) {
		t.Fatal("ready with no data")
	}
	for _, c := range open {
		st[c] = mastered(p)
	}
	if !g.Ready(st, n, p) {
		t.Fatal("all mastered, and not ready")
	}
	for _, c := range []string{open[0], open[n-1]} {
		st[c] = presses(KeyStat{}, p, 19, 0)
		if g.Ready(st, n, p) {
			t.Fatalf("%s at 95 %% did not hold the next letter back", c)
		}
		st[c] = presses(mastered(p), p, 0, 1)
		if !g.Ready(st, n, p) {
			t.Fatalf("one miss in %s, which is mastered, held the next letter back", c)
		}
	}
}

// A right press over the tempo adds nothing from AccSlow on; until the typist's usual time is known any right one counts.
func TestApply_OnlyPressesInTempoCount(t *testing.T) {
	p := accParams()
	p.AccTempo, p.AccTimed = 1.25, 10
	usual := map[string]KeyStat{
		"b": {TimedCount: 30, TimeEMA: 200, StartCount: 10, StartEMA: 400},
		" ": {TimedCount: 90, TimeEMA: 9000},
	}
	if got := TempoOf(usual, p); got != (Tempo{Inside: 250, Start: 500}) {
		t.Fatalf("tempo %+v", got)
	}
	level := func(stats map[string]KeyStat, before string, ms float64, errors int) int {
		out := Apply(stats, []Sample{{Char: "b", Ms: 100}, {Char: before, Ms: 100}, {Char: "a", Ms: ms, Errors: errors}, {Char: "b", Ms: 100}, {Char: "a", Ms: 100}}, p)
		return Accuracy(out["a"], p)
	}
	for _, c := range []struct {
		before string
		ms     float64
		errors int
		want   int
	}{
		{"b", 250, 0, 10}, {"b", 251, 0, 5}, {"b", 0, 0, 5}, {" ", 500, 0, 10}, {" ", 501, 0, 5}, {"b", 100, 1, 5},
	} {
		if got := level(usual, c.before, c.ms, c.errors); got != c.want {
			t.Errorf("%v ms after %q, %d errors: %d %%, want %d", c.ms, c.before, c.errors, got, c.want)
		}
	}
	// a letter that is slower than the others counts at its own usual time
	usual["a"] = KeyStat{TimedCount: 1, TimeEMA: 700, StartCount: 1, StartEMA: 900}
	if got := level(usual, "b", 700, 0) - level(usual, "b", 701, 0); got != 5 {
		t.Errorf("a slow letter at its own usual time added %d %%, want 5", got)
	}
	delete(usual, "a")
	if got := Accuracy(Apply(usual, []Sample{{Char: "a"}}, p)["a"], p); got != 5 {
		t.Errorf("the first press of a round, which has no time: %d %%, want 5", got)
	}
	if got := level(nil, "b", 1900, 0); got != 10 {
		t.Errorf("with no usual time yet: %d %%, want 10", got)
	}
}

// A new letter is slower than the others, and its first right presses show all the same: they fill it halfway.
func TestAccuracy_SlowPressesFillALetterHalfway(t *testing.T) {
	p := accParams()
	p.AccSlow = 50
	for hits, want := range map[string]int{"33": 10, strings.Repeat("3", 15): 50, strings.Repeat("1", 14) + "33": 70, strings.Repeat("3", 15) + "11": 60, "3330": 5} {
		if got := Accuracy(KeyStat{Count: len(hits), Hits: hits}, p); got != want {
			t.Errorf("%s: %d %%, want %d", hits, got, want)
		}
	}
}

// A letter saved before 2027 may have presses that counted twice.
func TestAccuracy_KeepsPressesOfAStreak(t *testing.T) {
	if got := Accuracy(KeyStat{Count: 3, Hits: "123"}, accParams()); got != 15 {
		t.Errorf("%d %%, want 15", got)
	}
}

func TestFocusLetter(t *testing.T) {
	g, p := accGen(t)
	start := g.Start()
	first := g.Order()[:start]
	st := map[string]KeyStat{}
	for _, c := range first {
		st[c] = mastered(p)
	}
	st[first[2]] = presses(KeyStat{}, p, 10, 0)
	if f := g.FocusLetter(st, start, p); f != first[2] {
		t.Fatalf("first lesson focus %q, want the lowest %q", f, first[2])
	}
	n := start + 1
	newest := g.Order()[n-1]
	st[first[2]] = mastered(p)
	if f := g.FocusLetter(st, n, p); f != newest {
		t.Fatalf("focus %q, want the newest %q", f, newest)
	}
	st[first[0]] = presses(mastered(p), p, 0, 3)
	st[first[1]] = presses(mastered(p), p, 0, 4)
	if f := g.FocusLetter(st, n, p); f != first[1] {
		t.Fatalf("focus %q, want the lowest slipped %q", f, first[1])
	}
}

// Starting Learn over clears a letter's accuracy, which is Learn's, and
// leaves its mix of accuracy and speed, which is Practice's, as it was.
func TestStartOver(t *testing.T) {
	p := accParams()
	off := p.Practice()
	was := map[string]KeyStat{"a": presses(KeyStat{}, p, 60, 40), "b": {Count: 50, ErrEMA: 0.1}}
	now := StartOver(was)
	for c := range was {
		if a := Accuracy(now[c], p); a != 0 || Mastered(now[c], p) {
			t.Errorf("%s: accuracy %v, mastered %v after starting over, want 0 and false", c, a, Mastered(now[c], p))
		}
		if got, want := Level(now[c], off), Level(was[c], off); got != want {
			t.Errorf("%s: Practice's level %v, want %v as before", c, got, want)
		}
	}
	s := presses(now["a"], p, 10, 0)
	if a := Accuracy(s, p); a != 50 || s.Learnt() != 10 {
		t.Errorf("accuracy %v of %d presses, want 50: only the presses since count", a, s.Learnt())
	}
	if len(was["a"].Hits) != 100 {
		t.Error("the statistics given are changed")
	}
}

// What the page says of a letter in focus: what its last twenty presses, as many as fill it, lost the most by.
func TestWhy(t *testing.T) {
	p := accParams()
	for hits, want := range map[string]string{
		"":                                 "new",
		"1111111111":                       "", // half a letter, and nothing lost
		"0101010101":                       "misses",
		"1133":                             "slow",
		"11111111111111111333":             "slow",
		"11111111111111110333":             "misses", // a miss costs as much as three slow ones
		"11111111111111103333":             "slow",
		"000000" + "11111111111111111113":  "slow", // the misses are long ago
		"0" + "11111111111111111111":       "",
		"0" + strings.Repeat("1", 18):      "",       // nearly there: one miss is no longer the story
		strings.Repeat("1", 20) + "000111": "misses", // it was mastered and has slipped
	} {
		if got := Why(KeyStat{Count: len(hits), Hits: hits}, p); got != want {
			t.Errorf("%s: %q, want %q", hits, got, want)
		}
	}
}
