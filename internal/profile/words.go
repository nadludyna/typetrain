// The words of a round, and the words a typist owns: typed clean and no slower
// than their usual word, in OwnHits different rounds. A round with a mistake in
// the word takes one hit away, so a word can be lost again.

package profile

import (
	"math"
	"slices"
)

// Word is one word of a round as it was typed.
type Word struct {
	Word     string `json:"word"`
	WPM      int    `json:"wpm"`      // its speed, the space after it counted in; 0 when none of its presses was timed
	Accuracy int    `json:"accuracy"` // % of its letters and that space right on the first try; a letter left out is not
}

// Words is each word of a round, in the order typed.
func Words(keys []Key) []Word {
	out := []Word{}
	eachWord(keys, func(letters []Key, space *Key) {
		w := Word{}
		for _, k := range letters {
			w.Word += k.Char
		}
		typed, all := letters, len(letters)
		if space != nil {
			w.Word += space.Skipped
			typed, all = append(slices.Clone(letters), *space), all+1+len(space.Skipped)
		}
		right, sum, timed := 0, 0.0, 0
		for _, k := range typed {
			if k.Errors == 0 {
				right++
			}
			if k.Ms > 0 {
				sum += k.Ms
				timed++
			}
		}
		if timed > 0 {
			w.WPM = int(math.Round(12000 / (sum / float64(timed))))
		}
		w.Accuracy = int(math.Round(100 * float64(right) / float64(all)))
		out = append(out, w)
	})
	return out
}

// eachWord calls f with the letters of each word in the presses and the space
// after it; the last word may have none.
func eachWord(keys []Key, f func(letters []Key, space *Key)) {
	for len(keys) > 0 {
		letters, rest := keys, []Key(nil)
		var space *Key
		if i := slices.IndexFunc(keys, func(k Key) bool { return k.Char == " " }); i >= 0 {
			letters, space, rest = keys[:i], &keys[i], keys[i+1:]
		}
		if len(letters) > 0 {
			f(letters, space)
		}
		keys = rest
	}
}

type WordParams struct {
	Rounds  int     // the last rounds read
	OwnHits int     // clean, fast rounds a word needs to be owned
	Slack   float64 // "no slower than usual": at most this many times the typist's usual time per letter
}

type Vocabulary struct {
	Usual float64         // the typist's usual time per letter inside a word, ms (the median over words)
	Owned map[string]bool // never nil
}

// one word as typed in a round
type typedWord struct {
	word  string
	clean bool
	ms    float64 // mean time of its letters after the first, 0 when none is timed
}

// ReadWords reads the rounds, oldest first. The time of a word's first letter
// holds the reading of the word and is left out. A word typed twice in a round
// counts once, by its worst try, and one left unfinished is not clean.
func ReadWords(rounds [][]Key, p WordParams) Vocabulary {
	out := Vocabulary{Owned: map[string]bool{}}
	perRound := make([][]typedWord, len(rounds))
	var all []float64
	for r, keys := range rounds {
		eachWord(keys, func(letters []Key, space *Key) {
			w, ok := readWord(letters)
			if !ok {
				return
			}
			w.clean = w.clean && (space == nil || space.Skipped == "")
			perRound[r] = append(perRound[r], w)
			if w.clean && w.ms > 0 {
				all = append(all, w.ms)
			}
		})
	}
	if len(all) == 0 {
		return out
	}
	slices.Sort(all)
	out.Usual = all[len(all)/2]
	if len(all)%2 == 0 {
		out.Usual = (all[len(all)/2-1] + all[len(all)/2]) / 2
	}
	hits := map[string]int{}
	for _, words := range perRound {
		good, bad := map[string]bool{}, map[string]bool{}
		for _, w := range words {
			switch {
			case !w.clean:
				bad[w.word] = true
			case w.ms > 0 && w.ms <= p.Slack*out.Usual:
				good[w.word] = true
			}
		}
		for w := range bad {
			hits[w] = max(0, hits[w]-1)
		}
		for w := range good {
			if !bad[w] {
				hits[w]++
			}
		}
	}
	for w, n := range hits {
		if n >= p.OwnHits {
			out.Owned[w] = true
		}
	}
	return out
}

func readWord(keys []Key) (typedWord, bool) {
	if len(keys) < 2 {
		return typedWord{}, false
	}
	w := typedWord{clean: true}
	sum, n := 0.0, 0
	for i, k := range keys {
		w.word += k.Char
		if k.Errors > 0 {
			w.clean = false
		}
		if i > 0 && k.Ms > 0 {
			sum += k.Ms
			n++
		}
	}
	if n > 0 {
		w.ms = sum / float64(n)
	}
	return w, true
}

// OwnedOf counts the owned words among words.
func (v Vocabulary) OwnedOf(words []string) int {
	n := 0
	for _, w := range words {
		if v.Owned[w] {
			n++
		}
	}
	return n
}
