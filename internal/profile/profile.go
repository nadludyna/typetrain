// Package profile reads what a typist's rounds say about their hands: how
// each finger does against the typist's own average. It reads the raw keys
// of finished rounds and a keyboard layout; it never touches the letter
// model.
package profile

import (
	"maps"
	"slices"

	"typetrain/internal/engine"
)

type Params struct {
	Rounds     int     // the last rounds read
	MinPresses int     // a finger with fewer presses is not judged
	WeakRatio  float64 // a weak finger misses this many times the typist's own rate
	WeakMargin float64 // and at least this much more, as a share of presses
	Prior      float64 // presses imagined at the typist's own rate in each finger
}

// Key is one press, as the browser measured it.
type Key = engine.Sample

// WeakFinger is the finger that misses the most in these rounds, and its
// letters: "" and none unless it misses far more often than the typist does on
// the whole. fingerOf is the finger of each key; presses of any other key (the
// space, a mark) are not read.
func WeakFinger(rounds [][]Key, fingerOf map[string]string, p Params) (weak string, letters []string) {
	type sum struct{ n, bad int }
	fingers, all := map[string]sum{}, sum{}
	for _, keys := range rounds {
		for _, k := range keys {
			finger, ok := fingerOf[k.Char]
			if !ok {
				continue
			}
			f := fingers[finger]
			f.n++
			all.n++
			if k.Errors > 0 {
				f.bad++
				all.bad++
			}
			fingers[finger] = f
		}
	}
	if all.bad == 0 {
		return "", nil
	}
	own, worst := float64(all.bad)/float64(all.n), 0.0
	// sorted, so of two that miss equally often it is always the same one
	for _, finger := range slices.Sorted(maps.Keys(fingers)) {
		f := fingers[finger]
		rate := (float64(f.bad) + p.Prior*own) / (float64(f.n) + p.Prior)
		if f.n >= p.MinPresses && rate >= p.WeakRatio*own && rate-own >= p.WeakMargin && rate > worst {
			worst, weak = rate, finger
		}
	}
	for c, finger := range fingerOf {
		if finger == weak {
			letters = append(letters, c)
		}
	}
	slices.Sort(letters)
	return weak, letters
}
