// The words of a round as they were typed.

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
