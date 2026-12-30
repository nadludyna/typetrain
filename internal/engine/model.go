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
	AccWindow int     // presses of a letter that are kept
	AccGain   int     // what a right press adds to the letter's accuracy, in %
	AccLoss   int     // what a miss takes from it
	AccSlow   int     // how far right presses over the tempo take a letter, in %: from there on only those in tempo add
	AccTempo  float64 // a right press counts up to this many times as long as the typist's usual one (TempoOf); 0 for any
	AccTimed  int     // presses timed before a usual one is known
	AccSlip   int     // a mastered letter whose accuracy falls under this has to be mastered again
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
	StartEMA   float64 `json:"startEma,omitempty"`   // the time of presses that begin a word, with the reading of the word in it: for Tempo alone
	StartCount int     `json:"startCount,omitempty"` // those presses
	Held       bool    `json:"held,omitempty"`       // met the speed goal: mastered in Practice until the goal changes
	Hits       string  `json:"hits,omitempty"`       // last AccWindow presses: 0 a miss, 1 a right one, 3 a right one over the tempo (Tempo). 2, until 2027 one in a streak, counts twice
	From       int     `json:"from,omitempty"`       // the accuracy before the presses in Hits, in %
	Slipped    bool    `json:"slipped,omitempty"`    // not mastered: not at 100 % yet, or under AccSlip since
	Before     int     `json:"before,omitempty"`     // presses made before Learn was last started over: Practice's, not Learn's
}

// Learnt is how many presses of the letter Learn counts.
func (s KeyStat) Learnt() int { return s.Count - s.Before }

// StartOver makes every letter new to Learn: its accuracy counts from the next
// press. What Practice reads of a letter stays.
func StartOver(stats map[string]KeyStat) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		v.Before, v.Hits, v.From, v.Slipped = v.Count, "", 0, false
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

// Update learns from one press; slow is whether it took longer than the tempo (Tempo).
func Update(s KeyStat, smp Sample, slow bool, p Params) KeyStat {
	hits := s.hits(p)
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
		} else if slow {
			hit = "3"
		}
		s.Hits = hits + hit
		if over := len(s.Hits) - p.AccWindow; over > 0 {
			s.From, _ = p.accuracyAfter(s.From, s.Hits[:over])
			s.Hits = s.Hits[over:]
		}
		// at every press, not at the end of a round: a letter that got to 100 % in the round is mastered, one miss later too
		if a := Accuracy(s, p); a == 100 {
			s.Slipped = false
		} else if a < p.AccSlip {
			s.Slipped = true
		}
	}
	return s
}

// hits is the letter's kept presses. Until 2026-12 no press was kept once every letter was open: a letter typed only
// then counts as mastered.
func (s KeyStat) hits(p Params) string {
	if p.accuracyRules() && s.Hits == "" && s.Learnt() > 0 {
		return strings.Repeat("1", (100+p.AccGain-1)/p.AccGain)
	}
	return s.Hits
}

// Accuracy is the letter's way to mastered, 0 to 100 %: a right press in tempo adds AccGain, a slow one nothing, a miss takes
// AccLoss. So a full letter is one the finger finds by itself. The page counts it the same way while a round is typed (web/src/modes/learn.ts).
func Accuracy(s KeyStat, p Params) int {
	a, _ := p.accuracyAfter(s.From, s.hits(p))
	return a
}

// accuracyAfter is the accuracy after these presses, and the highest it was on the way.
func (p Params) accuracyAfter(from int, hits string) (now, top int) {
	now, top = from, from
	for _, hit := range hits {
		switch hit {
		case '2':
			now = min(100, now+2*p.AccGain)
		case '1':
			now = min(100, now+p.AccGain)
		case '3':
			now = max(now, min(p.AccSlow, now+p.AccGain))
		default:
			now = max(0, now-p.AccLoss)
		}
		top = max(top, now)
	}
	return now, top
}

// Why is what keeps a letter from mastered, for the page to say: "new" before its first press, then what its last presses
// lost the most by, "misses" or "slow". "" for one that only needs more of them.
func Why(s KeyStat, p Params) string {
	if !p.accuracyRules() {
		return ""
	}
	last, full := s.hits(p), (100+p.AccGain-1)/p.AccGain
	if last == "" {
		return "new"
	}
	now, top := p.accuracyAfter(s.From, last)
	last = last[max(0, len(last)-full):]
	missed, slow := strings.Count(last, "0")*(p.AccGain+p.AccLoss), strings.Count(last, "3")*p.AccGain
	if now >= p.AccSlip && top < 100 {
		missed = 0 // on its first way up and nearly there: the misses are made up for
	}
	switch {
	case missed == 0 && slow == 0:
		return ""
	case missed >= slow:
		return "misses"
	}
	return "slow"
}

// Tempo is the longest a press of a letter may take to count for its accuracy, in ms: one inside a word, and one that
// begins it, which has the reading of the word in it. 0 while the typist's usual time is not known: then any counts.
type Tempo struct {
	Inside float64 `json:"inside"`
	Start  float64 `json:"start"`
}

// TempoOf is the typist's tempo by the presses of all their letters so far.
func TempoOf(stats map[string]KeyStat, p Params) Tempo {
	var inside, start mean
	for c, s := range stats {
		if c != " " {
			inside.add(s.TimeEMA, s.TimedCount)
			start.add(s.StartEMA, s.StartCount)
		}
	}
	limit := func(m mean) float64 {
		if m.n < float64(p.AccTimed) {
			return 0
		}
		return math.Round(p.AccTempo * m.of())
	}
	return Tempo{Inside: limit(inside), Start: limit(start)}
}

// For is the tempo of one letter: a press as fast as usual for that letter counts too. A finger that is slower for good would
// never fill its letter otherwise.
func (t Tempo) For(s KeyStat) Tempo {
	if t.Inside > 0 {
		t.Inside = max(t.Inside, math.Round(s.TimeEMA))
	}
	if t.Start > 0 {
		t.Start = max(t.Start, math.Round(s.StartEMA))
	}
	return t
}

// Slow is whether a press took longer than the tempo, or nobody knows how long: after a pause and after a Backspace.
func (t Tempo) Slow(ms float64, begins bool) bool {
	limit := t.Inside
	if begins {
		limit = t.Start
	}
	return limit > 0 && (ms <= 0 || ms > limit)
}

// mean is a mean of n times.
type mean struct{ sum, n float64 }

func (m *mean) add(ms float64, n int) { m.sum, m.n = m.sum+ms*float64(n), m.n+float64(n) }
func (m mean) of() float64            { return m.sum / m.n }

// Practice is the model without Learn's accuracy rules: it adds speed.
func (p Params) Practice() Params {
	p.AccWindow = 0
	return p
}

// Apply learns from a batch of presses. A batch is whole words (a round's
// presses), so the first press of a batch and every press right after a space
// begin a word: their time includes reading the word, not only the finger, so
// they count for accuracy but not for speed. That time is kept apart (Tempo).
func Apply(stats map[string]KeyStat, samples []Sample, p Params) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		out[k] = v
	}
	touched := map[string]bool{}
	tempo := TempoOf(stats, p)
	for i, smp := range samples {
		s := out[smp.Char]
		begins := i == 0 || samples[i-1].Char == " "
		slow := i > 0 && tempo.For(stats[smp.Char]).Slow(smp.Ms, begins) // nothing stands before the first press to time it from
		if begins {
			if p.timed(smp) {
				s.StartCount++
				s.StartEMA += emaStep(s.StartCount, p.Alpha) * (smp.Ms - s.StartEMA)
			}
			smp.Ms = 0
		}
		out[smp.Char] = Update(s, smp, slow, p)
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
	if p.accuracyRules() {
		return 1 - float64(Accuracy(s, p))/100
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
		if s.Learnt() == 0 || s.Slipped {
			return false
		}
		// Until 2026-12 Slipped was set later, so a letter saved then may have neither it nor 100 % behind it. The mark was
		// 19 right presses in a row then, one less than now. Once presses are dropped, their way up is no longer known
		_, top := p.accuracyAfter(s.From, s.hits(p))
		return top >= 100-p.AccGain || len(s.Hits) >= p.AccWindow
	}
	return s.Count >= p.MasteryMinSamples && s.TimedCount > 0 && Level(s, p) >= p.MasteryLevel
}

func Mastered(s KeyStat, p Params) bool {
	if p.accuracyRules() {
		return MeetsGoal(s, p)
	}
	return s.Held || MeetsGoal(s, p)
}
