// Package engine is the adaptive learning model.
package engine

import (
	"math"
	"strings"
)

type Params struct {
	Alpha         float64
	ErrAlpha      float64
	MaxIntervalMs float64

	TargetWPM    float64
	SlowMs       float64
	MaxErrorRate float64
	ErrorWeight  float64
	SpeedWeight  float64

	PriorDifficulty float64
	PriorStrength   float64

	MasteryMinSamples int
	MasteryLevel      float64

	StartLetters   int
	CommonWords    int // Learn's words are the most common this many; a missed word comes back only if it is one of them
	MinWords       int // the first lesson has as many letters as it takes for this many words, and a letter opens once it has them
	MinWordLetters int

	RoundPortions int
	AheadPortions int

	Rounds       int     // the last rounds the words of the next one are chosen by; what was typed rests for as long
	MissMs       float64 // what a mistake costs a pair of letters, as time, on top of its own
	SlowFrom     float64 // a pair of letters is called slow from this share over what a press usually costs
	Returns      []int   // a missed word comes back this many rounds after its last try: first at once, then after it went right once, twice, …
	ShortLetters int     // a round begins and ends on words of this many letters or fewer

	// Accuracy rules of Learn; off while AccWindow is 0.
	AccWindow int     // presses of a letter the accuracy looks at
	AccPrior  float64 // imaginary misses added to them
	AccMaster float64 // accuracy of a mastered letter
	AccSlip   float64 // an older letter under this takes the focus
}

func (p Params) accuracyRules() bool { return p.AccWindow > 0 }

func (p Params) TargetMs() float64 { return 12000 / p.TargetWPM }

type Sample struct {
	Char    string  `json:"char"`
	Errors  int     `json:"errors"`
	Ms      float64 `json:"ms"`
	Typed   string  `json:"typed,omitempty"`
	Skipped string  `json:"skipped,omitempty"` // on a space: the letters left out before it, as it was pressed inside a word. On the last press: those the round had no time for
}

type KeyStat struct {
	Count      int     `json:"count"`
	ErrEMA     float64 `json:"errEma"`
	TimeEMA    float64 `json:"timeEma"`
	TimedCount int     `json:"timedCount"`
	StartEMA   float64 `json:"startEma,omitempty"`   // the time of presses that begin a word, with the reading of the word in it: for Paces alone
	StartCount int     `json:"startCount,omitempty"` // those presses
	Held       bool    `json:"held,omitempty"`       // met the speed goal: mastered in Practice until the goal changes
	Hits       string  `json:"hits,omitempty"`       // last AccWindow presses, 1 = correct
	Slipped    bool    `json:"slipped,omitempty"`    // under AccSlip, back at AccMaster clears it
	Before     int     `json:"before,omitempty"`     // presses made before Learn was last started over: Practice's, not Learn's
}

// Learnt is how many presses of the letter Learn counts.
func (s KeyStat) Learnt() int { return s.Count - s.Before }

// StartOver makes every letter new to Learn: its accuracy counts from the next
// press. What Practice reads of a letter stays.
func StartOver(stats map[string]KeyStat) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		v.Before, v.Hits, v.Slipped = v.Count, "", false
		out[k] = v
	}
	return out
}

func emaStep(n int, alpha float64) float64 {
	return math.Max(alpha, 1/float64(n))
}

// timed is whether the press says how fast the finger is: right at once, and not after a pause.
func (p Params) timed(smp Sample) bool {
	return smp.Errors == 0 && smp.Ms > 0 && smp.Ms <= p.MaxIntervalMs
}

func Update(s KeyStat, smp Sample, p Params) KeyStat {
	s.Count++
	miss := 0.0
	if smp.Errors > 0 {
		miss = 1
	}
	s.ErrEMA += emaStep(s.Count, p.ErrAlpha) * (miss - s.ErrEMA)

	if p.timed(smp) {
		s.TimedCount++
		s.TimeEMA += emaStep(s.TimedCount, p.Alpha) * (smp.Ms - s.TimeEMA)
	}
	if p.accuracyRules() {
		hit := "1"
		if smp.Errors > 0 {
			hit = "0"
		}
		s.Hits += hit
		if len(s.Hits) > p.AccWindow {
			s.Hits = s.Hits[len(s.Hits)-p.AccWindow:]
		}
	}
	return s
}

// Accuracy: correct presses over the last AccWindow presses plus AccPrior
// imaginary misses (Laplace's rule of succession); 0 for an unseen letter.
func Accuracy(s KeyStat, p Params) float64 {
	n := float64(len(s.Hits))
	if n+p.AccPrior == 0 {
		return 0
	}
	return float64(strings.Count(s.Hits, "1")) / (n + p.AccPrior)
}

// ForStage turns the accuracy rules off once every letter is open: they are
// Learn's; Practice adds speed.
func (p Params) ForStage(unlocked, all int) Params {
	if unlocked >= all {
		return p.practice()
	}
	return p
}

// practice is the model without Learn's accuracy rules.
func (p Params) practice() Params {
	p.AccWindow = 0
	return p
}

// Apply learns from a batch of presses. A batch is whole words (a round's
// presses), so the first press of a batch and every press right after a space
// begin a word: their time includes reading the word, not only the finger, so
// they count for accuracy but not for speed. That time is kept apart (Paces).
func Apply(stats map[string]KeyStat, samples []Sample, p Params) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		out[k] = v
	}
	touched := map[string]bool{}
	for i, smp := range samples {
		s := out[smp.Char]
		if i == 0 || samples[i-1].Char == " " {
			if p.timed(smp) {
				s.StartCount++
				s.StartEMA += emaStep(s.StartCount, p.Alpha) * (smp.Ms - s.StartEMA)
			}
			smp.Ms = 0
		}
		out[smp.Char] = Update(s, smp, p)
		touched[smp.Char] = true
	}
	for c := range touched {
		s := out[c]
		if p.accuracyRules() {
			if a := Accuracy(s, p); a < p.AccSlip {
				s.Slipped = true
			} else if a >= p.AccMaster {
				s.Slipped = false
			}
		}
		s.Held = s.Held || MeetsGoal(s, p.practice())
		out[c] = s
	}
	return out
}

// Paces is how long a press of each letter takes, in ms, for the page to show; a letter never timed is not in it. The
// common words have some letters only at their beginning (just, quite), where the time has the reading of the word in it.
// Such a letter is as much slower or faster inside a word as it is, at the beginning, than the typist's other letters
// there. The model does not read this: for it the letter is not timed yet.
func Paces(stats map[string]KeyStat) map[string]float64 {
	var inside, start, insides, starts float64
	for c, s := range stats {
		if c == " " {
			continue
		}
		inside, insides = inside+s.TimeEMA*float64(s.TimedCount), insides+float64(s.TimedCount)
		start, starts = start+s.StartEMA*float64(s.StartCount), starts+float64(s.StartCount)
	}
	out := make(map[string]float64, len(stats))
	for c, s := range stats {
		switch {
		case s.TimedCount > 0:
			out[c] = s.TimeEMA
		case s.StartCount > 0 && insides > 0 && start > 0:
			out[c] = s.StartEMA * (inside / insides) / (start / starts)
		}
	}
	return out
}

func clamp01(x float64) float64 { return math.Max(0, math.Min(1, x)) }

func RawDifficulty(s KeyStat, p Params) float64 {
	errorPart := clamp01(s.ErrEMA / p.MaxErrorRate)
	speedPart := 1.0
	if s.TimedCount > 0 {
		speedPart = clamp01((s.TimeEMA - p.TargetMs()) / (p.SlowMs - p.TargetMs()))
	}
	return p.ErrorWeight*errorPart + p.SpeedWeight*speedPart
}

func Difficulty(s KeyStat, p Params) float64 {
	if p.accuracyRules() {
		return 1 - Accuracy(s, p)
	}
	n := float64(s.Count)
	k := p.PriorStrength
	if n+k == 0 {
		return p.PriorDifficulty
	}
	return (n*RawDifficulty(s, p) + k*p.PriorDifficulty) / (n + k)
}

// Level is a letter's progress from 0 to 100: the same number as the
// difficulty, turned around (100 = no mistakes at the goal speed or faster).
func Level(s KeyStat, p Params) float64 {
	return 100 * (1 - Difficulty(s, p))
}

// MeetsGoal: enough presses, one of them timed, and the level high enough.
// Apply checks the speed goal once per batch of presses (a round), at every
// stage of Learn; once met, the letter stays mastered in Practice (KeyStat.Held).
func MeetsGoal(s KeyStat, p Params) bool {
	if p.accuracyRules() {
		return Accuracy(s, p) >= p.AccMaster
	}
	return s.Count >= p.MasteryMinSamples && s.TimedCount > 0 && Level(s, p) >= p.MasteryLevel
}

func Mastered(s KeyStat, p Params) bool {
	if p.accuracyRules() {
		return MeetsGoal(s, p)
	}
	return s.Held || MeetsGoal(s, p)
}
