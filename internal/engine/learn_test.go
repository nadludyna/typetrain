package engine

import (
	"encoding/json"
	"testing"
)

func learnParams() Params {
	p := testParams
	p.LearnWords, p.LearnGain, p.LearnHalf = 25, 2, 50
	p.LearnCheck, p.LearnRequired = 75, 22
	return p
}

func TestLearnCheckFirstAttempts(t *testing.T) {
	p := learnParams()
	for _, tc := range []struct{ from, n, miss, want int }{
		{0, 25, 0, 50}, {50, 25, 0, 75}, {75, 24, 0, 75}, {75, 25, 4, 75}, {75, 25, 3, 100}, {75, 25, 0, 100}, {100, 25, 5, 100},
	} {
		var keys []Sample
		for i := range tc.n + tc.miss {
			k := Sample{Char: "s"}
			if i < tc.miss {
				k.Errors = 1
			}
			keys = append(keys, k, Sample{Char: " "})
		}
		if got := Filled(KeyStat{Fill: tc.from}, keys, "s", p).Fill; got != tc.want {
			t.Errorf("%+v got %d", tc, got)
		}
	}
}

func TestMastered_AtAHundredAndNoSpeedAsked(t *testing.T) {
	p := learnParams()
	for fill, want := range map[int]bool{0: false, 95: false, 100: true} {
		if got := Mastered(KeyStat{Fill: fill, Held: true}, p); got != want {
			t.Errorf("at %d %%: mastered %v, want %v", fill, got, want)
		}
	}
	if s := Update(KeyStat{Fill: 100}, Sample{Char: "a", Errors: 1}, p); !Mastered(s, p) {
		t.Error("a miss took a letter back")
	}
}

// Until 2027 a letter had the presses that led to its accuracy, and slipped for one not mastered.
func TestKeyStat_ReadsALetterSavedBefore(t *testing.T) {
	for saved, want := range map[string]int{
		`{"count":40,"hits":"1111"}`:                100,
		`{"count":40,"hits":"1101","slipped":true}`: 0,
		`{"count":40}`:                              100,
		`{"count":40,"before":40}`:                  0,
		`{"count":0}`:                               0,
		`{"count":40,"fill":0}`:                     0,
		`{"count":40,"fill":50}`:                    50,
	} {
		var s KeyStat
		if err := json.Unmarshal([]byte(saved), &s); err != nil {
			t.Fatal(err)
		}
		if s.Fill != want {
			t.Errorf("%s: %d %%, want %d", saved, s.Fill, want)
		}
		again, _ := json.Marshal(s)
		var back KeyStat
		if json.Unmarshal(again, &back); back != s {
			t.Errorf("%s: saved again it is %+v, not %+v", saved, back, s)
		}
	}
}

func learnGen(t *testing.T) (*Generator, Params) {
	p := learnParams()
	g := NewGenerator(testWords, nil, nil, p)
	if g.Start() >= len(g.Order()) {
		t.Skip("test list opens every letter at once")
	}
	return g, p
}

func TestReady_OnceEveryOpenLetterIsFull(t *testing.T) {
	g, p := learnGen(t)
	n := g.Start() + 1
	st := map[string]KeyStat{}
	for _, c := range g.Order()[:n] {
		if g.Ready(st, n, p) {
			t.Fatalf("ready, and %s is empty", c)
		}
		st[c] = KeyStat{Fill: 100}
	}
	if !g.Ready(st, n, p) {
		t.Fatal("all full, and not ready")
	}
}

func TestRoundFocus_IsTheFirstLetterThatIsNotFull(t *testing.T) {
	g, p := learnGen(t)
	order := g.Order()
	st := map[string]KeyStat{order[1]: {Fill: 50}, order[2]: {Fill: 100}}
	for _, want := range []string{order[0], order[1], order[3]} {
		if got := g.RoundFocus(st, g.Start(), p); got != want {
			t.Fatalf("the focus is %s, want %s", got, want)
		}
		st[want] = KeyStat{Fill: 100}
	}
}

// Starting Learn over empties a letter, and leaves its mix of accuracy and speed, which is Practice's, as it was.
func TestStartOver(t *testing.T) {
	p := learnParams()
	off := p.Practice()
	was := map[string]KeyStat{"a": {Count: 100, ErrEMA: 0.2, TimeEMA: 300, TimedCount: 60, Fill: 100}, "b": {Count: 50, ErrEMA: 0.1}}
	now := StartOver(was)
	for c := range was {
		if now[c].Fill != 0 || Mastered(now[c], p) || now[c].Learnt() != 0 {
			t.Errorf("%s: not new after starting over: %+v", c, now[c])
		}
		if got, want := Level(now[c], off), Level(was[c], off); got != want {
			t.Errorf("%s: Practice's level %v, want %v as before", c, got, want)
		}
	}
	if was["a"].Fill != 100 {
		t.Error("the statistics given are changed")
	}
}
