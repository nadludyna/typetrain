// The weak letter pairs of a typist: the pairs that slow the rounds down
// the most. Practice brings words with them more often.

package levels

import (
	"cmp"
	"slices"
	"unicode"

	"typetrain/internal/engine"
)

// Key is one press, as the browser measured it.
type Key = engine.Sample

type Pair struct {
	Pair string  `json:"pair"`
	Cost float64 `json:"cost"`
}

// Names is the pairs' letters alone. Never nil: the page gets [].
func Names(pairs []Pair) []string {
	out := make([]string, len(pairs))
	for i, p := range pairs {
		out[i] = p.Pair
	}
	return out
}

// Move is what one round did with a weak pair: the pair's cost over the
// rounds before it, and its cost in this round alone.
type Move struct {
	Pair string  `json:"pair"`
	Was  float64 `json:"was"`
	Now  float64 `json:"now"`
}

type sum struct {
	ms float64
	n  int
}

// tally is what every pair of two lower-case letters cost in these rounds,
// and all of them together. A mistyped second letter costs WeakMissMs; one
// with no time is not counted.
func tally(rounds [][]Key, p Params) (map[string]*sum, sum) {
	pairs := map[string]*sum{}
	all := sum{}
	for _, keys := range rounds {
		for i := 1; i < len(keys); i++ {
			a, b := []rune(keys[i-1].Char), []rune(keys[i].Char)
			if len(a) != 1 || len(b) != 1 || !isLower(a[0]) || !isLower(b[0]) {
				continue
			}
			var ms float64
			switch {
			case keys[i].Errors > 0:
				ms = p.WeakMissMs
			case keys[i].Ms > 0:
				ms = keys[i].Ms
			default:
				continue
			}
			k := string(a) + string(b)
			if pairs[k] == nil {
				pairs[k] = &sum{}
			}
			pairs[k].ms += ms
			pairs[k].n++
			all.ms += ms
			all.n++
		}
	}
	return pairs, all
}

// Moves is the weak pairs the round typed, in their order, each with what it
// cost before and what it cost in the round. Never nil: the page gets [].
func Moves(weak []Pair, round []Key, p Params) []Move {
	typed, _ := tally([][]Key{round}, p)
	out := []Move{}
	for _, w := range weak {
		if s := typed[w.Pair]; s != nil {
			out = append(out, Move{Pair: w.Pair, Was: w.Cost, Now: s.ms / float64(s.n)})
		}
	}
	return out
}

func WeakPairs(rounds [][]Key, p Params) []Pair {
	pairs, all := tally(rounds, p)
	if all.n == 0 {
		return []Pair{}
	}
	mean := all.ms / float64(all.n)
	out := []Pair{}
	for k, s := range pairs {
		if s.n < p.WeakMinSamples {
			continue
		}
		if cost := s.ms / float64(s.n); cost > mean {
			out = append(out, Pair{Pair: k, Cost: cost})
		}
	}
	slices.SortFunc(out, func(x, y Pair) int {
		return cmp.Or(cmp.Compare(y.Cost, x.Cost), cmp.Compare(x.Pair, y.Pair))
	})
	return out[:min(len(out), max(p.WeakPairs, 0))]
}

func isLower(r rune) bool { return unicode.IsLetter(r) && unicode.IsLower(r) }
