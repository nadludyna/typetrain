// The letter model Learn and Practice share: a round's presses update each
// letter; Learn opens the next letter, and the speed goal steps up once
// the letters are mastered at it.

package trainer

import (
	"math"
	"strings"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// Learned is the progress after a round's presses.
type Learned struct {
	Progress  storage.Progress
	NewLetter string  // the letter the round opened, "" for none
	Finished  bool    // the round mastered the last of Learn's letters
	NewGoal   float64 // the speed goal of the step the round reached, 0 for none
	Lap       int     // the step the round was typed at
}

// Params is the model's numbers at a speed goal step.
func (t *Trainer) Params(lap int) engine.Params {
	return t.Cfg.Engine.ForLap(lap, t.Cfg.Laps)
}

// ParamsOf is the model's numbers for a typist: those of their speed goal step.
func (t *Trainer) ParamsOf(p storage.Progress) engine.Params { return t.Params(p.Lap) }

func (t *Trainer) LastLap() int { return t.Cfg.Engine.LastLap(t.Cfg.Laps) }

// Learn applies a round's presses to the typist's letters; wpm is the
// round's speed, 0 for a round that is no measure of it (Whole), and level
// the word level of a Practice round, 0 for a round of Learn. A Practice
// round trains every letter as a Learn round would, but only a round of Learn
// ends Learn, and only a check opens the next letter, if every open one was mastered before it and still is. The speed goal steps up when the letters, in Practice
// those its words time (Timed), open in Learn or not, are mastered at it and
// the rounds reach the next goal (reachesNext). The caller holds Write.
func (t *Trainer) Learn(user string, samples []engine.Sample, wpm float64, level int, check bool) (Learned, error) {
	p, err := t.Store.Progress(user)
	if err != nil {
		return Learned{}, err
	}
	gen := t.Words.Gen
	all := len(gen.Order())
	p.Unlocked = gen.Clamp(p.Unlocked)
	p.Lap = min(max(p.Lap, 0), t.LastLap())
	out := Learned{Progress: p, Lap: p.Lap}
	if len(samples) == 0 {
		return out, nil
	}
	params := t.ParamsOf(p)
	practice := level > 0
	before := p.Unlocked
	finished := gen.Finished(p.Letters, before, params)
	was := p.Letters
	p.Letters = engine.Apply(p.Letters, samples, params)
	switch {
	case finished: // for good: a miss takes no letter back
		for c, s := range p.Letters {
			s.Slipped = false
			p.Letters[c] = s
		}
	case !practice:
		// a letter that slipped in the check goes back to the usual rounds, and the check comes again after them
		if check && gen.Ready(was, before, params) && gen.Ready(p.Letters, before, params) {
			p.Unlocked++
		}
	case gen.Finished(p.Letters, before, params): // the end of Learn is Learn's to say: one more right press there
		for c, s := range p.Letters {
			s.Slipped = s.Slipped || !engine.Mastered(was[c], params)
			p.Letters[c] = s
		}
	}
	if p.Unlocked > before {
		out.NewLetter = gen.Order()[p.Unlocked-1]
	}
	if out.Finished = !finished && gen.Finished(p.Letters, p.Unlocked, params); out.Finished {
		p.Finished++
	}
	// Learn's goal waits for every letter to be open; Practice has them all
	needed, met := gen.Order(), p.Unlocked >= all
	if practice {
		needed, met = t.Timed(level), true
	}
	if p.Lap < t.LastLap() && met && engine.LapDone(p.Letters, needed, params.Practice()) {
		reach, err := t.reachesNext(user, p.Lap, wpm, practice)
		if err != nil {
			return Learned{}, err
		}
		if reach {
			p.Letters, p.Lap = engine.StartLap(p.Letters), p.Lap+1
			out.NewGoal = t.Params(p.Lap).TargetWPM
		}
	}
	out.Progress = p
	return out, nil
}

// reachesNext is whether the typist's rounds let the goal step up from lap:
// the last Laps.Rounds whole rounds of the mode at this step, wpm's round included,
// each at the next goal or faster. Mastered letters alone are not enough: a
// letter is timed without the reading and the spaces, so its level can master
// goals the rounds never reach. Nor is a part of the next goal: rounds a
// little under it fail (levels.Judge).
func (t *Trainer) reachesNext(user string, lap int, wpm float64, practice bool) (bool, error) {
	mode := storage.ModeLearn
	if practice {
		mode = storage.ModePractice
	}
	rounds, err := t.Store.Heads(user, mode)
	if err != nil {
		return false, err
	}
	wpms := []float64{wpm}
	for _, r := range Whole(rounds) {
		if r.Lap != lap {
			break
		}
		wpms = append(wpms, r.WPM)
	}
	return engine.RoundsReach(wpms, t.Params(lap+1).TargetWPM, t.Cfg.Laps), nil
}

// Letter is one letter as the page shows it.
type Letter struct {
	Char  string  `json:"char"`
	Count int     `json:"count"`
	Level float64 `json:"level"` // 0..100: in Learn its accuracy, in Practice the mix of accuracy and speed
	Open  bool    `json:"open"`
	Done  bool    `json:"done"` // mastered
}

// Letters is every letter in the order they open, by the numbers of params: Learn's or Practice's.
func (t *Trainer) Letters(p storage.Progress, open int, params engine.Params) []Letter {
	gen := t.Words.Gen
	out := make([]Letter, 0, len(gen.Order()))
	for i, c := range gen.Order() {
		st := p.Letters[c]
		out = append(out, Letter{Char: c, Count: st.Count,
			Level: math.Round(10*engine.Level(st, params)) / 10, Open: i < open, Done: engine.Mastered(st, params)})
	}
	return out
}

// WordsWith is the first words a letter brings once so many are open: the most common that have it, Config.NewWords of
// them. None for no letter; never nil.
func (t *Trainer) WordsWith(letter string, open int) []string {
	out := []string{}
	if letter == "" {
		return out
	}
	for _, w := range t.Words.Gen.Words(open) {
		if len(out) == t.Cfg.NewWords {
			break
		}
		if len(w) > 2 && strings.Contains(w, letter) {
			out = append(out, w)
		}
	}
	return out
}
