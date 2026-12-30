package engine

import "testing"

func TestLaps(t *testing.T) {
	p, lp := Params{TargetWPM: 30}, LapParams{StepWPM: 5, MaxWPM: 60}
	for _, c := range []struct {
		lap  int
		want float64
	}{{0, 30}, {1, 35}, {6, 60}, {9, 60}, {-1, 30}} {
		if got := p.ForLap(c.lap, lp).TargetWPM; got != c.want {
			t.Errorf("lap %d: %v wpm, want %v", c.lap, got, c.want)
		}
	}
	if got := p.LastLap(lp); got != 6 {
		t.Errorf("last lap %d, want 6", got)
	}
	if got := p.LastLap(LapParams{}); got != 0 {
		t.Errorf("no laps configured: last lap %d", got)
	}
	if p.ForLap(3, LapParams{}).TargetWPM != 30 {
		t.Error("no laps configured: the goal must not move")
	}

	m := Params{TargetWPM: 30, MasteryMinSamples: 20, MasteryLevel: 80, PriorDifficulty: 0.7, PriorStrength: 5, SlowMs: 1000, MaxErrorRate: 0.25, ErrorWeight: 0.6, SpeedWeight: 0.4}
	done := KeyStat{Count: 30, ErrEMA: 0.01, TimeEMA: 700, TimedCount: 30, Held: true}
	stats := map[string]KeyStat{"a": done, "b": done}
	if LapDone(stats, []string{"a", "b", "c"}, m) {
		t.Error("a letter never typed: the lap is not done")
	}
	if !LapDone(stats, []string{"a", "b"}, m) {
		t.Error("every letter mastered: the lap is done")
	}
	if LapDone(nil, nil, m) {
		t.Error("no letters: not done")
	}
	next := StartLap(stats)
	if next["a"].Held || !stats["a"].Held || next["a"].TimeEMA != 700 {
		t.Errorf("StartLap: %+v (input %+v)", next["a"], stats["a"])
	}
	if LapDone(next, []string{"a", "b"}, m.ForLap(1, lp)) {
		t.Error("the next lap is done at once")
	}
}

func TestRoundsReach(t *testing.T) {
	lp := LapParams{Rounds: 3}
	cases := []struct {
		name string
		wpms []float64
		want bool
	}{
		{"the last three reach it", []float64{40, 36, 50}, true},
		{"older rounds do not count", []float64{40, 36, 50, 10}, true},
		{"one of the last three is slower", []float64{40, 35, 50}, false},
		{"too few rounds at the step", []float64{40, 40}, false},
		{"no rounds", nil, false},
	}
	for _, c := range cases {
		if got := RoundsReach(c.wpms, 36, lp); got != c.want {
			t.Errorf("%s: %v", c.name, got)
		}
	}
	if !RoundsReach(nil, 36, LapParams{}) {
		t.Error("with no rounds asked for, mastered letters are enough")
	}
}

func TestRoundsBelow(t *testing.T) {
	cases := []struct {
		name string
		wpms []float64
		want bool
	}{
		{"the last three are under it", []float64{30, 35, 20}, true},
		{"older rounds do not count", []float64{30, 35, 20, 50}, true},
		{"one of the last three is at it", []float64{30, 36, 20}, false},
		{"too few rounds at the step", []float64{30, 30}, false},
	}
	for _, c := range cases {
		if got := RoundsBelow(c.wpms, 36, 3); got != c.want {
			t.Errorf("%s: %v", c.name, got)
		}
	}
	if RoundsBelow(nil, 36, 0) {
		t.Error("with no rounds asked for, none is too slow")
	}
}
