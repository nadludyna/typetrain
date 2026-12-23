// Package profile reads what a typist's rounds say about them: the words they own, and what time does to them.
// Accuracy that falls round after round in one sitting says the typist is tired.
package profile

import "time"

type TimeParams struct {
	Sitting   time.Duration // rounds closer than this are one sitting
	TiredRuns int           // falls of accuracy in a row that say "tired"
	TiredDrop float64       // and by this many points in all, at least
	ColdAfter time.Duration // the first round after a break this long is a warm-up
}

// Stamp is a round's end and its accuracy, %.
type Stamp struct {
	At       time.Time
	Accuracy float64
}

// Tired reads the rounds, oldest first: the last TiredRuns + 1 rounds are
// one sitting, each less accurate than the one before, by TiredDrop points
// or more from the first to the last.
func Tired(rounds []Stamp, p TimeParams) bool {
	n := p.TiredRuns
	if n <= 0 || len(rounds) < n+1 {
		return false
	}
	last := rounds[len(rounds)-n-1:]
	for i := 1; i < len(last); i++ {
		if last[i].Accuracy >= last[i-1].Accuracy || last[i].At.Sub(last[i-1].At) > p.Sitting {
			return false
		}
	}
	return last[0].Accuracy-last[n].Accuracy >= p.TiredDrop
}

// Cold says for each round, oldest first, whether it is a warm-up: the
// first round ever, or the first after a break of ColdAfter or longer.
func Cold(ends []time.Time, p TimeParams) []bool {
	out := make([]bool, len(ends))
	for i := range ends {
		out[i] = p.ColdAfter > 0 && (i == 0 || ends[i].Sub(ends[i-1]) >= p.ColdAfter)
	}
	return out
}
