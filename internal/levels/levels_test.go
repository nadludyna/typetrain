package levels

import (
	"slices"
	"testing"
)

func rounds(level int, accs ...float64) []Round {
	out := make([]Round, len(accs))
	for i, a := range accs {
		out[i] = Round{Level: level, Accuracy: a}
	}
	return out
}

func TestStanding(t *testing.T) {
	p := Params{LevelStart: 1, PassAccuracy: 96, PassesUp: 3}
	for _, c := range []struct {
		name   string
		rounds []Round
		want   Place
	}{
		{"no history: LevelStart", nil, Place{Level: 1}},
		{"one pass", rounds(4, 96), Place{Level: 4, Passes: 1}},
		{"a round under the accuracy adds nothing", rounds(4, 98, 95.9), Place{Level: 4, Passes: 1}},
		{"and takes nothing, however many there are", rounds(4, 98, 97, 60, 60, 60, 60, 60, 60), Place{Level: 4, Passes: 2}},
		{"three passes, in a row or not: up", rounds(4, 98, 80, 99, 94, 97), Place{Level: 5}},
		{"the next level counts from 0", slices.Concat(rounds(4, 98, 98, 98), rounds(5, 98)), Place{Level: 5, Passes: 1}},
		{"a round at a lower level changes nothing", slices.Concat(rounds(4, 98), rounds(3, 98, 98, 98), rounds(4, 98)), Place{Level: 4, Passes: 2}},
		{"the last level leads nowhere", rounds(10, 98, 98, 98, 98), Place{Level: 10}},
		{"a level out of range counts as the nearest", rounds(14, 98), Place{Level: 10}},
	} {
		if got := Standing(c.rounds, 10, p); got != c.want {
			t.Errorf("%s: %+v, want %+v", c.name, got, c.want)
		}
	}
}
