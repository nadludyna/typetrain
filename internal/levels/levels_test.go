package levels

import "testing"

var testParams = Params{LevelStart: 1, Gain: 1}

func TestFill(t *testing.T) {
	for _, c := range []struct{ from, counted, want int }{{40, 0, 40}, {40, 3, 43}, {99, 5, 100}, {100, 0, 100}} {
		if got := Fill(c.from, c.counted, testParams); got != c.want {
			t.Errorf("%d and %d words that count: %d, want %d", c.from, c.counted, got, c.want)
		}
	}
}

func TestStanding(t *testing.T) {
	for _, c := range []struct {
		name   string
		rounds []Round
		want   Place
	}{
		{"no history: LevelStart", nil, Place{Level: 1}},
		{"the last round says the fill", []Round{{4, 20}, {4, 35}, {4, 30}}, Place{Level: 4, Fill: 30}},
		{"a full level: the next one, from 0", []Round{{4, 90}, {4, 100}}, Place{Level: 5}},
		{"and on from there", []Round{{4, 100}, {5, 12}}, Place{Level: 5, Fill: 12}},
		{"a round at a lower level changes nothing", []Round{{4, 50}, {3, 100}, {2, 10}}, Place{Level: 4, Fill: 50}},
		{"rounds from before levels filled keep the level", []Round{{6, 0}, {5, 0}}, Place{Level: 6}},
		{"the last level leads nowhere", []Round{{10, 100}}, Place{Level: 10, Fill: 100}},
		{"a level out of range counts as the nearest", []Round{{14, 7}}, Place{Level: 10, Fill: 7}},
	} {
		if got := Standing(c.rounds, 10, testParams); got != c.want {
			t.Errorf("%s: %+v, want %+v", c.name, got, c.want)
		}
	}
}
