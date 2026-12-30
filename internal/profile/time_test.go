package profile

import (
	"testing"
	"time"
)

var timeParams = TimeParams{Sitting: 30 * time.Minute, TiredRuns: 3, TiredDrop: 3}

var now = time.Date(2026, 11, 27, 12, 0, 0, 0, time.UTC)

func TestTired(t *testing.T) {
	sitting := func(gap time.Duration, acc ...float64) []Stamp {
		out := make([]Stamp, len(acc))
		for i, a := range acc {
			out[i] = Stamp{At: now.Add(time.Duration(i) * gap), Accuracy: a}
		}
		return out
	}
	for _, c := range []struct {
		name   string
		rounds []Stamp
		want   bool
	}{
		{"no rounds", nil, false},
		{"three rounds are too few", sitting(time.Minute, 98, 96, 94), false},
		{"three falls in a row", sitting(time.Minute, 98, 97, 96, 94), true},
		{"only the last four count", sitting(time.Minute, 90, 99, 97, 96, 94), true},
		{"a round that holds breaks the row", sitting(time.Minute, 98, 97, 97, 94), false},
		{"a fall of two points is noise", sitting(time.Minute, 98, 97.5, 97, 96.5), false},
		{"a break between the rounds", sitting(time.Hour, 98, 97, 96, 94), false},
	} {
		if got := Tired(c.rounds, timeParams); got != c.want {
			t.Errorf("%s: %v, want %v", c.name, got, c.want)
		}
	}
	if Tired(sitting(time.Minute, 98, 97, 96, 94), TimeParams{}) {
		t.Error("switched off with no runs")
	}
}
