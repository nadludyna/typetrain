// Package engine is the adaptive learning model.
package engine

import (
	"encoding/json"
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
	OrderWords     int // the most common this many say in which order the letters open. Changing it changes the letters of who is in the middle of Learn
	CommonWords    int // Learn's words are the most common this many; a missed word comes back only if it is one of them
	MinWords       int // the first lesson has as many letters as it takes for this many words, and a letter opens once it has them
	LetterWords    int // and then as many as it takes for each of them to have this many words: with fewer the rounds of a letter are the same words again
	MinWordLetters int

	RoundPortions int
	AheadPortions int

	Rounds       int     // the last rounds the words of the next one are chosen by; what was typed rests for as long
	MissMs       float64 // what a mistake costs a pair of letters, as time, on top of its own
	MissesFrom   int     // a pair of letters mistyped fewer times than this in the last rounds is judged by its time alone: one typo says nothing
	SlowFrom     float64 // a pair of letters is called slow from this share over what a press usually costs
	Returns      []int   // a missed word comes back this many rounds after its last try: first at once, then after it went right once, twice, …
	ShortLetters int     // a round begins and ends on words of this many letters or fewer

	// Learn's own rules; off while LearnWords is 0.
	LearnWords    int // the words of a round of Learn, each with the letter it is about
	LearnGain     int // percentage points per correct word during guided practice
	LearnHalf     int // end of guided practice, in %
	LearnCheck    int // start of the first-attempt check, in %
	LearnRequired int // clean first attempts required in one check
}

func (p Params) learns() bool { return p.LearnWords > 0 }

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
	Held       bool    `json:"held,omitempty"`   // met the speed goal: mastered in Practice until the goal changes
	Fill       int     `json:"fill"`             // how full the letter is in Learn, in %: at 100 it is learnt, for good
	Before     int     `json:"before,omitempty"` // presses made before Learn was last started over: Practice's, not Learn's
}

// UnmarshalJSON reads a letter saved until 2027 too. It had no fill, but the presses that led to one; slipped was one not mastered.
func (s *KeyStat) UnmarshalJSON(data []byte) error {
	type plain KeyStat
	old := struct {
		*plain
		Fill    *int `json:"fill"`
		Slipped bool `json:"slipped"`
	}{plain: (*plain)(s)}
	if err := json.Unmarshal(data, &old); err != nil {
		return err
	}
	switch {
	case old.Fill != nil:
		s.Fill = *old.Fill
	case !old.Slipped && s.Learnt() > 0:
		s.Fill = 100
	default:
		s.Fill = 0
	}
	return nil
}

// Learnt is how many presses of the letter Learn counts.
func (s KeyStat) Learnt() int { return s.Count - s.Before }

// StartOver makes every letter new to Learn: its accuracy counts from the next
// press. What Practice reads of a letter stays.
func StartOver(stats map[string]KeyStat) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		v.Before, v.Fill = v.Count, 0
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

// Update learns from one press.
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
	return s
}

// Filled advances at most one stage. Corrections count in practice, but only
// the original words count in a check. A failed check never removes progress.
func Filled(s KeyStat, keys []Sample, focus string, p Params) KeyStat {
	switch {
	case s.Fill < p.LearnHalf:
		s.Fill = min(p.LearnHalf, s.Fill+Right(keys, focus)*p.LearnGain)
	case s.Fill < p.LearnCheck:
		gain := Right(keys, focus) * (p.LearnCheck - p.LearnHalf) / p.LearnWords
		s.Fill = min(p.LearnCheck, s.Fill+gain)
	case s.Fill < 100:
		words := Words(keys)
		if len(words) < p.LearnWords {
			return s
		}
		clean := 0
		for _, w := range words[:p.LearnWords] {
			if w.Cut || !strings.Contains(w.Text, focus) {
				return s
			}
			if !w.Missed {
				clean++
			}
		}
		if clean >= p.LearnRequired {
			s.Fill = 100
		}
	}
	return s
}

// Practice is the model without Learn's rules: it adds speed.
func (p Params) Practice() Params {
	p.LearnWords = 0
	return p
}

// Apply learns from a batch of presses. A batch is whole words (a round's
// presses), so the first press of a batch and every press right after a space
// begin a word: their time includes reading the word, not only the finger, so
// they count for accuracy but not for speed.
func Apply(stats map[string]KeyStat, samples []Sample, p Params) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		out[k] = v
	}
	touched := map[string]bool{}
	for i, smp := range samples {
		s := out[smp.Char]
		if i == 0 || samples[i-1].Char == " " {
			smp.Ms = 0
		}
		out[smp.Char] = Update(s, smp, p)
		touched[smp.Char] = true
	}
	for c := range touched {
		s := out[c]
		s.Held = s.Held || MeetsGoal(s, p.Practice())
		out[c] = s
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
	if p.learns() {
		return 1 - float64(s.Fill)/100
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
	if p.learns() {
		return s.Fill >= 100
	}
	return s.Count >= p.MasteryMinSamples && s.TimedCount > 0 && Level(s, p) >= p.MasteryLevel
}

func Mastered(s KeyStat, p Params) bool {
	return !p.learns() && s.Held || MeetsGoal(s, p)
}
