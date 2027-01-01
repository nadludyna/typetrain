package engine

import (
	"cmp"
	"slices"
	"strings"
)

// Review is a recommendation based on first attempts. A target is a single
// letter or an ordered pair, never a transition across a space.
type Review struct {
	Target string
	Misses int
	Seen   int
	Slow   bool
}

type observation struct {
	missed bool
	ms     float64
}

// Median is the middle of the values, which it sorts; of an even count, the mean of the two middle ones.
func Median(values []float64) float64 {
	slices.Sort(values)
	n := len(values)
	return (values[(n-1)/2] + values[n/2]) / 2
}

// Reviews sees Learn rounds newest first. Collect at most one observation
// per target per word so e.g. "letter" cannot supply two misses on T.
func Reviews(rounds [][]Sample, p Params) []Review {
	const window = 12
	var baseline []float64
	recent := map[string][]observation{}
	for _, keys := range rounds {
		words := Words(keys)
		for _, w := range slices.Backward(words[:min(p.LearnWords, len(words))]) {
			if w.Cut {
				continue
			}
			seen := map[string]observation{}
			for i, k := range w.Letters {
				if !isLetter(k.Char) {
					continue
				}
				hit := observation{missed: k.Errors > 0}
				if i > 0 {
					prev := w.Letters[i-1]
					if isLetter(prev.Char) && prev.Errors == 0 {
						if p.timed(k) {
							hit.ms = k.Ms
							baseline = append(baseline, k.Ms)
						}
						if pair := prev.Char + k.Char; !seen[pair].missed {
							seen[pair] = hit
						}
					}
				}
				if !seen[k.Char].missed {
					seen[k.Char] = hit
				}
			}
			for key, hit := range seen {
				if len(recent[key]) < window {
					recent[key] = append(recent[key], hit)
				}
			}
		}
	}
	var limit float64
	if len(baseline) >= 20 {
		limit = 1.4 * Median(baseline)
	}
	var out []Review
	for target, hits := range recent {
		r := Review{Target: target, Seen: len(hits)}
		var times []float64
		for _, h := range hits {
			if h.missed {
				r.Misses++
			}
			if h.ms > 0 {
				times = append(times, h.ms)
			}
		}
		// Three clean words retire the error signal. Three recent on-pace
		// timings also retire the speed signal, independently of the older median.
		if r.Misses < 2 || !slices.ContainsFunc(hits[:min(3, len(hits))], func(h observation) bool { return h.missed }) {
			r.Misses = 0
		}
		r.Slow = limit > 0 && len(times) >= 5 && slices.Max(times[:3]) > limit && Median(times) > limit
		if r.Misses >= 2 || r.Slow {
			out = append(out, r)
		}
	}
	slices.SortFunc(out, func(a, b Review) int {
		// Repeated misses first, then their rate with a small evidence prior.
		// Prefer a specific movement to a whole letter on a tie.
		return cmp.Or(cmp.Compare(b.Misses*(a.Seen+4), a.Misses*(b.Seen+4)), cmp.Compare(len(b.Target), len(a.Target)), cmp.Compare(a.Target, b.Target))
	})
	return out
}

// Keep one secondary target for this round, in a fifth of its words, or in a
// third after three misses. Ordinary words that already contain it count
// against the budget. A small pool may supply fewer.
func (b *builder) planReview() {
	if b.Focus == "" {
		return
	}
	for _, r := range b.Reviews {
		if r.Target == b.Focus {
			continue
		}
		f := &family{}
		for _, i := range b.letters[b.Focus].words {
			if b.weight[i] > 0 && strings.Contains(b.words[i], r.Target) {
				f.words = append(f.words, i)
			}
		}
		if len(f.words) == 0 {
			continue
		}
		b.review = &r
		b.drills = f
		b.budget = b.p.LearnWords / 5
		if r.Misses >= 3 && (b.Letters[b.Focus].Fill < b.p.LearnCheck || b.Letters[b.Focus].Fill == 100) {
			b.budget = b.p.LearnWords / 3
		}
		for _, word := range b.Recent {
			if strings.Contains(word, r.Target) {
				b.budget--
			}
		}
		return
	}
}
