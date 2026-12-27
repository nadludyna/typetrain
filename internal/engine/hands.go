package engine

// What the typist's last rounds say of their hands: which moves are slow, what they typed lately, and which words they
// missed.

import (
	"iter"
	"slices"
	"unicode"
)

// Hands is read from the last rounds once, when a round starts.
type Hands struct {
	pairs map[string]Cost
	usual float64        // what a press costs this typist on the whole, ms
	all   Cost           // every pair together
	words map[string]int // how many rounds ago each word was typed last: 1 is the last round
	due   []string       // the missed words that come back now, the last missed first
}

// Cost is what the presses of a pair of letters cost.
type Cost struct {
	Ms     float64 // their time, and MissMs more for each that was mistyped
	N      int
	Missed int // how many were mistyped
}

func (c Cost) Mean() float64 { return c.Ms / float64(max(c.N, 1)) }

// Time is how long a press took on average, ms, without what the mistakes add.
func (c Cost) Time(p Params) float64 {
	return Cost{Ms: c.Ms - float64(c.Missed)*p.MissMs, N: c.N}.Mean()
}

func (c Cost) and(o Cost) Cost {
	return Cost{Ms: c.Ms + o.Ms, N: c.N + o.N, Missed: c.Missed + o.Missed}
}

// pairs is the pairs of letters in a round's presses, each with what it cost: the time of its second letter, and MissMs
// more when that one was mistyped. A press with no time, or one after a rest, is not counted.
func pairs(keys []Sample, p Params) iter.Seq2[string, Cost] {
	return func(yield func(string, Cost) bool) {
		for i := 1; i < len(keys); i++ {
			a, b, ms := keys[i-1].Char, keys[i].Char, keys[i].Ms
			if ms <= 0 || ms > p.MaxIntervalMs || !isLetter(a) || !isLetter(b) {
				continue
			}
			cost := Cost{Ms: ms, N: 1}
			if keys[i].Errors > 0 {
				cost.Ms, cost.Missed = ms+p.MissMs, 1
			}
			if !yield(a+b, cost) {
				return
			}
		}
	}
}

// PairCosts is what each pair of letters cost in a round's presses.
func PairCosts(keys []Sample, p Params) map[string]Cost {
	out := map[string]Cost{}
	for pair, cost := range pairs(keys, p) {
		out[pair] = out[pair].and(cost)
	}
	return out
}

func isLetter(s string) bool { r := letterRune(s); return string(r) == s && unicode.IsLower(r) }

// ReadHands reads the rounds, the newest first.
func ReadHands(rounds [][]Sample, p Params) Hands {
	h := Hands{pairs: map[string]Cost{}, words: map[string]int{}}
	clean, missed := map[string]int{}, map[string]bool{} // how many times each word was typed well since its last miss
	for i, keys := range rounds {
		for pair, cost := range pairs(keys, p) {
			h.all, h.pairs[pair] = h.all.and(cost), h.pairs[pair].and(cost)
		}
		for _, w := range slices.Backward(Words(keys)) {
			if w.Cut && !w.Missed { // not typed
				continue
			}
			if h.words[w.Text] == 0 {
				h.words[w.Text] = i + 1
			}
			if missed[w.Text] {
				continue
			}
			if !w.Missed {
				clean[w.Text]++
				continue
			}
			missed[w.Text] = true
			if n := clean[w.Text]; n < len(p.Returns) && h.words[w.Text] >= p.Returns[n] {
				h.due = append(h.due, w.Text)
			}
		}
	}
	h.usual = h.all.Mean()
	return h
}

// excess is how much longer than usual the pair takes, ms; a pair typed only a few times is judged as usual.
func (h Hands) excess(pair string, p Params) float64 {
	c := h.pairs[pair]
	return max(0, (c.Ms-float64(c.N)*h.usual)/(float64(c.N)+p.PriorStrength))
}

// weak is the pair as the page shows it: the time it takes, or how often it was mistyped where it stands out by that more
// than by its time.
func (h Hands) weak(pair string, p Params) Pair {
	c := h.pairs[pair]
	slower := c.Time(p) - h.all.Time(p)
	missed := c.Mean() - c.Time(p) - (h.all.Mean() - h.all.Time(p))
	if c.Missed > 0 && missed > slower {
		return Pair{Pair: pair, Cost: float64(c.Missed), Misses: true}
	}
	return Pair{Pair: pair, Cost: c.Time(p)}
}
