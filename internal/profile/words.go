// The words of a round, and the words a typist owns: typed clean and no slower
// than their usual word, in OwnHits different rounds. A round with a mistake in
// the word takes one hit away, so a word can be lost again.

package profile

import (
	"math"
	"slices"

	"typetrain/internal/engine"
)

// Key is one press, as the browser measured it.
type Key = engine.Sample

// Word is one word of a round as it was typed.
type Word struct {
	Word     string `json:"word"`
	WPM      int    `json:"wpm"`      // its speed, the space after it counted in; 0 when none of its presses was timed
	Accuracy int    `json:"accuracy"` // % of its letters and that space right on the first try; a letter left out is not
}

// Words is each word of a round, in the order typed.
func Words(keys []Key) []Word {
	out := []Word{}
	for _, word := range engine.Words(keys) {
		w := Word{Word: word.Text}
		typed, all := word.Letters, len(word.Letters)
		if space := word.Space; space != nil {
			typed, all = append(slices.Clone(typed), *space), all+1+len(space.Skipped)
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
	}
	return out
}

type WordParams struct {
	Rounds  int     // the last rounds read
	OwnHits int     // clean, fast rounds a word needs to be owned
	Slack   float64 // "no slower than usual": at most this many times the typist's usual time per letter
}

// one word as typed in a round
type typedWord struct {
	word  string
	clean bool
	ms    float64
}

// ReadWords is the words the typist owns by these rounds, oldest first. The
// time of a word's first letter holds the reading of the word and is left out.
// A word typed twice in a round counts once, by its worst try.
func ReadWords(rounds [][]Key, p WordParams) map[string]bool {
	owned := map[string]bool{}
	perRound := make([][]typedWord, len(rounds))
	var all []float64
	for r, keys := range rounds {
		for _, word := range engine.Words(keys) {
			if len(word.Letters) < 2 || word.Cut && !word.Missed {
				continue
			}
			w := typedWord{word: word.Text, clean: !word.Missed, ms: pace(word.Letters)}
			perRound[r] = append(perRound[r], w)
			if w.clean && w.ms > 0 {
				all = append(all, w.ms)
			}
		}
	}
	if len(all) == 0 {
		return owned
	}
	usual := Median(all) // the typist's time per letter inside a word, ms
	hits := map[string]int{}
	for _, words := range perRound {
		good, bad := map[string]bool{}, map[string]bool{}
		for _, w := range words {
			switch {
			case !w.clean:
				bad[w.word] = true
			case w.ms > 0 && w.ms <= p.Slack*usual:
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
			owned[w] = true
		}
	}
	return owned
}

// pace is the mean time of a word's letters after the first, 0 when none is timed.
func pace(letters []Key) float64 {
	sum, n := 0.0, 0
	for _, k := range letters[1:] {
		if k.Ms > 0 {
			sum += k.Ms
			n++
		}
	}
	return sum / float64(max(n, 1))
}

// Median is the middle of vs, which it sorts; of an even count, the mean of the
// two middle ones.
func Median(vs []float64) float64 {
	slices.Sort(vs)
	mid := vs[len(vs)/2]
	if len(vs)%2 == 0 {
		mid = (vs[len(vs)/2-1] + mid) / 2
	}
	return mid
}
