// Package profile reads what a typist's rounds say about their hands: how
// each finger does against the typist's own average. It reads the raw keys
// of finished rounds and a keyboard layout; it never touches the letter
// model.
package profile

import (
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

// Place is which finger presses a key.
type Place struct {
	Finger string
}

type Finger struct {
	Finger   string  `json:"finger"`
	Presses  int     `json:"presses"`
	Mistakes int     `json:"mistakes"`
	Rate     float64 `json:"rate"` // its share of mistakes, pulled toward the typist's own
	Ms       float64 `json:"ms"`   // mean time of its clean presses, 0 with none
	Weak     bool    `json:"weak"`
}

type Profile struct {
	Presses int      `json:"presses"`
	Rate    float64  `json:"rate"`    // the typist's own share of mistakes
	Fingers []Finger `json:"fingers"` // in the order given
	Weak    string   `json:"weak"`    // the weakest weak finger, "" with none
	Letters []string `json:"letters"` // its letters
}

// Read reads the rounds (any order) against the layout's places; order is
// the fingers as they are listed. Presses of keys the layout does not have
// (space, marks) are not read.
func Read(rounds [][]Key, places map[string]Place, order []string, p Params) Profile {
	type sum struct {
		n, bad, timed int
		ms            float64
	}
	fingers := map[string]*sum{}
	out := Profile{Fingers: []Finger{}, Letters: []string{}}
	bad := 0
	for _, keys := range rounds {
		for _, k := range keys {
			at, ok := places[k.Char]
			if !ok {
				continue
			}
			f := fingers[at.Finger]
			if f == nil {
				f = &sum{}
				fingers[at.Finger] = f
			}
			f.n++
			out.Presses++
			if k.Errors == 0 {
				if k.Ms > 0 {
					f.timed++
					f.ms += k.Ms
				}
				continue
			}
			f.bad++
			bad++
		}
	}
	if out.Presses == 0 {
		return out
	}
	out.Rate = float64(bad) / float64(out.Presses)
	worst := 0.0
	for _, name := range order {
		f := fingers[name]
		if f == nil {
			continue
		}
		x := Finger{Finger: name, Presses: f.n, Mistakes: f.bad}
		x.Rate = (float64(f.bad) + p.Prior*out.Rate) / (float64(f.n) + p.Prior)
		if f.timed > 0 {
			x.Ms = f.ms / float64(f.timed)
		}
		x.Weak = f.n >= p.MinPresses && out.Rate > 0 && x.Rate >= p.WeakRatio*out.Rate && x.Rate-out.Rate >= p.WeakMargin
		if x.Weak && x.Rate > worst {
			worst, out.Weak = x.Rate, name
		}
		out.Fingers = append(out.Fingers, x)
	}
	if out.Weak != "" {
		for c, at := range places {
			if at.Finger == out.Weak {
				out.Letters = append(out.Letters, c)
			}
		}
		slices.Sort(out.Letters)
	}
	return out
}
