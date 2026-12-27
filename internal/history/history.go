// Package history reads conclusions from finished rounds for the stats.
package history

import (
	"cmp"
	"slices"
	"sort"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// Confusion is a key typed instead of another, and how often.
type Confusion struct {
	Want  string `json:"want"`
	Typed string `json:"typed"`
	N     int    `json:"n"`
}

// Confusions is every key typed instead of another at least so many times, the most frequent first. The rounds come newest
// first. It looks only at the presses Learn counts, as the stats name their number beside it: once Learn is started over, both
// begin from 0.
func Confusions(rounds []storage.Round, letters map[string]engine.KeyStat, least int) []Confusion {
	type pair struct{ want, typed string }
	count := map[pair]int{}
	seen := map[string]int{}
	for _, s := range rounds {
		hit := hits(s.Keys)
		for i, k := range slices.Backward(s.Keys) {
			if seen[k.Char]++; hit[i] && seen[k.Char] <= letters[k.Char].Learnt() {
				count[pair{k.Char, k.Typed}]++
			}
		}
	}
	out := []Confusion{}
	for p, n := range count {
		if n >= least {
			out = append(out, Confusion{Want: p.want, Typed: p.typed, N: n})
		}
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].N != out[j].N {
			return out[i].N > out[j].N
		}
		if out[i].Want != out[j].Want {
			return out[i].Want < out[j].Want
		}
		return out[i].Typed < out[j].Typed
	})
	return out
}

// place is one place of a round's text: what stood there and the key first pressed for it, none for a letter left out.
type place struct{ want, key string }

// hits tells of each press whether another key was hit by mistake. A letter left out, or typed twice, moves the rest of its
// word by one place: every key after it is wrong for its place, and none of them is.
func hits(keys []engine.Sample) []bool {
	var text []place
	at := make([]int, len(keys)) // where in the text each press is
	for i, k := range keys {
		if k.Char == " " {
			for _, c := range k.Skipped {
				text = append(text, place{want: string(c)})
			}
		}
		at[i] = len(text)
		text = append(text, place{k.Char, cmp.Or(k.Typed, k.Char)})
	}
	early, late := moved(text, 1), moved(text, -1)
	out := make([]bool, len(keys))
	for i, k := range keys {
		out[i] = k.Typed != "" && k.Typed != k.Char && !early[at[i]] && !late[at[i]]
	}
	return out
}

// moved tells of each place whether it is in a stretch typed one place early (by 1) or late (by -1): at least two wrong keys
// in a row that are each right one place on, or one with the next letter left out. Two letters that
// changed places are no such stretch.
func moved(text []place, by int) []bool {
	out := make([]bool, len(text))
	fits := func(i int) bool { return i+by >= 0 && i+by < len(text) && text[i].key == text[i+by].want }
	for from := 0; from < len(text); from++ {
		to, wrong := from, 0
		for ; to < len(text) && fits(to); to++ {
			if text[to].key != text[to].want {
				wrong++
			}
		}
		if to == from {
			continue
		}
		cut := by > 0 && to < len(text) && text[to].key == ""
		swap := to-from == 2 && text[from].key == text[from+1].want && text[from+1].key == text[from].want
		if cut && wrong > 0 || wrong > 1 && !swap {
			for i := from; i < to; i++ {
				out[i] = true
			}
		}
		from = to - 1
	}
	return out
}
