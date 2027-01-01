// Package sim simulates typists of known skill to measure how fast the
// modes, as the app builds them, teach them.
package sim

import (
	"math"
	"math/rand"
	"strings"

	"typetrain/internal/engine"
)

// Default is the simulated typists the results are told for.
func Default() Params {
	return Params{
		ErrMin: 0.03, ErrMax: 0.30,
		TimeMin: 350, TimeMax: 900,
		ErrFloor:  0.01,
		TimeFloor: 200,
		LearnRate: 0.02,
		PairRate:  0.02,
		TimeNoise: 0.25,
		SpaceMs:   250,

		Runs:      20,
		MaxRounds: 1000,

		ControlLetters: 3,
		ControlErr:     0.30,
		ControlMs:      900,

		PracticeRounds:  300,
		LearnRounds:     100,
		ControlRounds:   30,
		VarietyRounds:   40,
		EverydayLetters: []int{1000, 2000, 4000, 8000},

		StumblePairs:   6,
		StumbleMs:      400,
		StumbleErr:     0.25,
		StumbleLetters: 4000,
		CommonPairs:    30,
		SpotLetters:    []int{4000, 12000},
		FoundErr:       0.02,
		FoundRounds:    40,
	}
}

// Params is a kind of typist and how long they are simulated. Each letter
// starts with a share of mistakes and a time per press drawn between the
// bounds, and moves toward the floor by LearnRate with every press of it; a
// stumble pair's extra time shrinks by PairRate with every press of the pair.
type Params struct {
	ErrMin, ErrMax   float64
	TimeMin, TimeMax float64
	ErrFloor         float64
	TimeFloor        float64
	LearnRate        float64
	PairRate         float64
	TimeNoise        float64 // a press takes the letter's time ± this share
	SpaceMs          float64

	Runs      int // typists per table row
	MaxRounds int // a typist who has not reached the goal by then is stuck

	ControlLetters int     // weak letters the trainer never sees, and as many it does
	ControlErr     float64 // their share of mistakes at the start, in Learn
	ControlMs      float64 // their time per press at the start, in Practice

	PracticeRounds int // Practice rounds each typist types
	LearnRounds    int // Learn rounds of the control group: as many for each, however soon the typist is through
	ControlRounds  int // Practice rounds of the control group: later every letter is at the floor

	VarietyRounds   int   // the first rounds of a typist, whose words are counted
	EverydayLetters []int // how many letters typed before the speed in everyday text is measured

	StumblePairs   int     // pairs a typist stumbles on, drawn among the CommonPairs most common
	StumbleMs      float64 // the extra time of a stumble pair at the start
	StumbleErr     float64 // the extra share of mistakes of a mistyped pair at the start
	SpotLetters    []int   // how many letters typed in Practice before the weak spots are measured
	StumbleLetters int     // how many letters typed in Practice before what is left of it is measured
	CommonPairs    int
	FoundErr       float64 // the share of mistakes of the typists whose found pairs are counted
	FoundRounds    int     // how many Practice rounds of theirs

	// What a real hand adds to the letters; 0 switches each off.
	PairSpread float64 // every pair has its own extra time at the start, drawn with this mean, ms
	Massed     float64 // a press this many presses after the last one of its letter teaches 63 % of what a rested one does
	Forget     float64 // the share of what was learned that a letter or a pair left out of a round loses
	Chunk      float64 // a word typed ChunkTimes times is typed as one move, this share faster
	ChunkTimes float64
}

// Hands is these typists with real hands: pairs that differ, practice that wears off when it is massed and fades when it
// is left, and words that become one move.
func (p Params) Hands() Params {
	p.PairSpread, p.Massed, p.Forget, p.Chunk, p.ChunkTimes = 60, 6, 0.01, 0.15, 6
	return p
}

type Typist struct {
	err    map[string]float64
	time   map[string]float64
	pairs  map[string]float64 // the extra time of a stumble pair's second letter, ms
	slips  map[string]float64 // the extra share of mistakes of a mistyped pair's second letter
	slips0 map[string]float64
	hidden map[string]bool    // letters whose presses reach the trainer as average
	words  map[string]float64 // how many times each word was typed, faded
	err0   map[string]float64 // where each letter and pair began
	time0  map[string]float64
	pairs0 map[string]float64
	last   map[string]int // the press each letter and pair was last typed at
	n      int            // how many letters they have typed
	began  int            // how many before this round
	rng    *rand.Rand
	p      Params
}

func NewTypist(letters []string, p Params, rng *rand.Rand) *Typist {
	t := &Typist{err: map[string]float64{}, time: map[string]float64{}, pairs: map[string]float64{},
		slips: map[string]float64{}, slips0: map[string]float64{},
		hidden: map[string]bool{}, words: map[string]float64{}, err0: map[string]float64{}, time0: map[string]float64{},
		pairs0: map[string]float64{}, last: map[string]int{}, rng: rng, p: p}
	for _, c := range letters {
		t.err[c] = p.ErrMin + rng.Float64()*(p.ErrMax-p.ErrMin)
		t.time[c] = p.TimeMin + rng.Float64()*(p.TimeMax-p.TimeMin)
		t.err0[c], t.time0[c] = t.err[c], t.time[c]
	}
	if p.PairSpread > 0 {
		for _, a := range letters {
			for _, b := range letters {
				if a != b {
					t.pairs[a+b] = rng.ExpFloat64() * p.PairSpread
					t.pairs0[a+b] = t.pairs[a+b]
				}
			}
		}
	}
	return t
}

// Err is the letter's share of mistakes now.
func (t *Typist) Err(c string) float64 { return t.err[c] }

// Weaken sets the letter's share of mistakes and, if ms > 0, its time per
// press; hidden, its presses never reach the trainer as they are, so it takes
// the letter for an average one and leans on it only as it would on that. The
// typist still learns it whenever it comes in a word.
func (t *Typist) Weaken(c string, err, ms float64, hidden bool) {
	t.err[c] = err
	if ms > 0 {
		t.time[c] = ms
	}
	t.hidden[c] = hidden
}

// Ms is the letter's time per press now.
func (t *Typist) Ms(c string) float64 { return t.time[c] }

// Stumble makes the second letter of the pair (two letters) ms slower when
// it follows the first; the delay shrinks by PairRate with every press of
// the pair.
func (t *Typist) Stumble(pair string, ms float64) { t.pairs[pair], t.pairs0[pair] = ms, ms }

// Mistype makes the second letter of the pair go wrong more often, by the
// share err, when it follows the first; it shrinks as the delay of Stumble does.
func (t *Typist) Mistype(pair string, err float64) { t.slips[pair], t.slips0[pair] = err, err }

// Slip is the pair's extra share of mistakes now.
func (t *Typist) Slip(pair string) float64 { return t.slips[pair] }

// Delay is the pair's extra time now, ms.
func (t *Typist) Delay(pair string) float64 { return t.pairs[pair] }

// Type is the presses of a text, as the browser sends them: spaces included.
func (t *Typist) Type(text string) []engine.Sample {
	var out []engine.Sample
	prev := ""
	word, chunk := t.chunks(text), 1.0
	for i, r := range text {
		c := string(r)
		smp := engine.Sample{Char: c}
		if r == ' ' {
			smp.Ms = t.p.SpaceMs
		} else {
			pair := prev + c
			if t.rng.Float64() < t.err[c]+t.slips[pair] {
				smp.Errors = 1
			}
			if w, ok := word[i]; ok {
				chunk = 1 - t.p.Chunk*min(1, t.words[w]/max(t.p.ChunkTimes, 1))
			}
			t.n++
			smp.Ms = t.time[c] * chunk * (1 + t.p.TimeNoise*(2*t.rng.Float64()-1))
			d, slow := t.pairs[pair]
			slip, mistyped := t.slips[pair]
			if slow || mistyped {
				left := 1 - t.p.PairRate*t.rested(pair)
				if slow {
					smp.Ms += d * chunk
					t.pairs[pair] = d * left
				}
				if mistyped {
					t.slips[pair] = slip * left
				}
			}
			rate := t.p.LearnRate * t.rested(c)
			t.err[c] = t.p.ErrFloor + (t.err[c]-t.p.ErrFloor)*(1-rate)
			t.time[c] = t.p.TimeFloor + (t.time[c]-t.p.TimeFloor)*(1-rate)
		}
		out = append(out, smp)
		prev = c
	}
	return out
}

// chunks is where each word of the text begins; it counts the words as typed once more.
func (t *Typist) chunks(text string) map[int]string {
	if t.p.Chunk == 0 {
		return nil
	}
	out := map[int]string{}
	at := 0
	for _, w := range strings.Split(text, " ") {
		if w != "" {
			out[at] = w
			t.words[w]++
		}
		at += len(w) + 1
	}
	return out
}

// rested is how much a press of the letter or pair teaches, 0..1: less the sooner it follows the last one.
func (t *Typist) rested(c string) float64 {
	last, ok := t.last[c]
	t.last[c] = t.n
	if t.p.Massed == 0 || !ok {
		return 1
	}
	return 1 - math.Exp(-float64(t.n-last)/t.p.Massed)
}

// Rest is the time after a round: what the round left out fades.
func (t *Typist) Rest() {
	defer func() { t.began = t.n }()
	if t.p.Forget == 0 {
		return
	}
	fade := func(now, start map[string]float64) {
		for c, v := range now {
			if last, ok := t.last[c]; ok && last > t.began {
				continue
			}
			if s := start[c]; s > v {
				now[c] = v + (s-v)*t.p.Forget
			}
		}
	}
	fade(t.err, t.err0)
	fade(t.time, t.time0)
	fade(t.pairs, t.pairs0)
	fade(t.slips, t.slips0)
	for w, n := range t.words {
		t.words[w] = n * (1 - t.p.Forget)
	}
}

// Typed is how many letters the typist has typed.
func (t *Typist) Typed() int { return t.n }

// Everyday is the typist's speed in everyday text now, wpm; words is every word, the most common first.
func (t *Typist) Everyday(words []string) float64 {
	ms, n := 0.0, 0.0
	for r, w := range words {
		f := often(r)
		chunk := 1.0
		if t.p.Chunk > 0 {
			chunk = 1 - t.p.Chunk*min(1, t.words[w]/max(t.p.ChunkTimes, 1))
		}
		prev := ""
		for _, l := range w {
			c := string(l)
			ms += f * chunk * (t.time[c] + t.pairs[prev+c])
			n += f
			prev = c
		}
	}
	return 12000 / (ms / n)
}

// Seen is the presses as the trainer gets them: a press of a hidden letter is
// clean and takes the mean time of the other presses.
func (t *Typist) Seen(samples []engine.Sample) []engine.Sample {
	hidden := make([]bool, len(samples))
	ms, n := 0.0, 0
	for i, s := range samples {
		hidden[i] = t.hidden[s.Char]
		if s.Char != " " && !hidden[i] {
			ms, n = ms+s.Ms, n+1
		}
	}
	if n > 0 {
		ms /= float64(n)
	}
	out := make([]engine.Sample, len(samples))
	for i, s := range samples {
		if hidden[i] {
			s.Errors, s.Typed, s.Ms = 0, "", ms
		}
		out[i] = s
	}
	return out
}
