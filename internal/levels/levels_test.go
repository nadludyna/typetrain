package levels

import "testing"

var testParams = Params{
	LevelStart:   1,
	PassAccuracy: 96, FailAccuracy: 92, PassesUp: 3, FailsDown: 2,
}

func TestJudge(t *testing.T) {
	for acc, want := range map[float64]Verdict{100: Pass, 96: Pass, 95.9: Hold, 92: Hold, 91.9: Fail, 0: Fail} {
		if got := Judge(Round{Accuracy: acc}, testParams); got != want {
			t.Errorf("accuracy %v: %s, want %s", acc, got, want)
		}
	}
}

func rounds(level int, accs ...float64) []Round {
	out := make([]Round, len(accs))
	for i, a := range accs {
		out[i] = Round{Level: level, Accuracy: a}
	}
	return out
}

func TestStanding(t *testing.T) {
	p := testParams
	for _, c := range []struct {
		name   string
		rounds []Round
		want   Place
	}{
		{"no history: LevelStart", nil, Place{Level: 1}},
		{"one pass", rounds(4, 98), Place{Level: 4, Passes: 1}},
		{"two passes and a hold", rounds(4, 98, 94, 97), Place{Level: 4, Passes: 2}},
		{"three passes: up", rounds(4, 98, 99, 97), Place{Level: 5, Moved: 1}},
		{"a fail takes no pass away", rounds(4, 98, 90, 97), Place{Level: 4, Passes: 2}},
		{"passes go with the level", rounds(4, 98, 90, 85), Place{Level: 3, Moved: -1}},
		{"one fail", rounds(4, 90), Place{Level: 4, Fails: 1}},
		{"two fails in a row: down", rounds(4, 90, 85), Place{Level: 3, Moved: -1}},
		{"a hold breaks the row", rounds(4, 90, 94, 85), Place{Level: 4, Fails: 1}},
		{"the top level: three passes stay", rounds(10, 98, 98, 98), Place{Level: 10}},
		{"the top level: a fourth pass counts from 0", rounds(10, 98, 98, 98, 98), Place{Level: 10, Passes: 1}},
		{"level 1: two fails stay", rounds(1, 80, 80), Place{Level: 1}},
		{"after a move the same level again (picked): counts from 0", rounds(4, 98, 98, 98, 99), Place{Level: 4, Passes: 1}},
		{"another level before the run does not count",
			append(rounds(3, 98, 98), rounds(4, 99)...), Place{Level: 4, Passes: 1}},
		{"a level out of range counts as the nearest", rounds(14, 98), Place{Level: 10, Passes: 1}},
	} {
		if got := Standing(c.rounds, 10, p); got != c.want {
			t.Errorf("%s: %+v, want %+v", c.name, got, c.want)
		}
	}
}

// A warm-up round can pass, but its fail only holds: it breaks no run of
// passes and starts no run of fails.
func TestStanding_AColdRoundDoesNotFail(t *testing.T) {
	p := testParams
	bad, good := Round{Level: 2, Accuracy: 80}, Round{Level: 2, Accuracy: 99}
	cold := bad
	cold.Cold = true
	if got := Standing([]Round{bad, bad}, 10, p); got.Moved != -1 {
		t.Fatalf("two fails move down: %+v", got)
	}
	if got := Standing([]Round{cold, bad}, 10, p); got.Moved != 0 || got.Fails != 1 || got.Level != 2 {
		t.Fatalf("a cold fail is not counted: %+v", got)
	}
	if got := Standing([]Round{good, good, cold}, 10, p); got.Passes != 2 {
		t.Fatalf("a cold fail keeps the passes: %+v", got)
	}
	warm := good
	warm.Cold = true
	if got := Standing([]Round{warm, good, good}, 10, p); got.Moved != 1 {
		t.Fatalf("a cold round can pass: %+v", got)
	}
}
