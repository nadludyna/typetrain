// The text is a stream of short portions, a few words each, built while the
// typist types. Learn and Practice build theirs from the letter model and the
// last rounds here.

package trainer

import (
	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// PortionRequest asks for the next portions of a round.
type PortionRequest struct {
	Start  bool     `json:"start"`  // the round's first request: the portion and those waiting after it
	Recent []string `json:"recent"` // the words of the round so far
	Kind   string   `json:"kind"`
	Level  int      `json:"level"` // Practice's word level, 1..
}

// CheckPortion is what is wrong with the request, "" when nothing is.
func (t *Trainer) CheckPortion(req PortionRequest) string {
	n := t.Cfg.MaxEvents
	switch {
	case len(req.Recent) > n:
		return "recent: too long"
	case !storage.ValidKind(req.Kind):
		return "kind: unknown kind of round"
	}
	return ""
}

// LetterPortions builds Learn's (practice false) or Practice's portions
// from the letter model as it is: the round's presses reach it only at the
// end, so every portion of a round reads the same numbers.
func (t *Trainer) LetterPortions(user string, req PortionRequest, practice bool) (engine.Portions, error) {
	now, err := t.Store.Progress(user)
	if err != nil {
		return engine.Portions{}, err
	}
	known, err := t.Known(user, practice, req.Start)
	if err != nil {
		return engine.Portions{}, err
	}
	gen := t.Words.Gen
	round := engine.Round{Open: gen.Clamp(now.Unlocked), Hands: known.Hands}
	if practice {
		gen, round = t.practiceRound(req.Level, known)
	}
	p := t.ParamsOf(now)
	if practice {
		p = p.Practice()
	}
	round.Letters, round.Recent = now.Letters, req.Recent
	if !practice {
		round.Reviews = known.Reviews
		round.Focus = gen.RoundFocus(now.Letters, round.Open, p)
		// the round from memory is on other words than the one with the key shown
		if fill := now.Letters[round.Focus].Fill; fill >= p.LearnHalf && fill < 100 {
			last, err := t.Store.Rounds(user, storage.ModeLearn, 1)
			if err != nil {
				return engine.Portions{}, err
			}
			if len(last) > 0 {
				for _, w := range engine.Words(last[0].Keys) {
					round.Previous = append(round.Previous, w.Text)
				}
			}
		}
	}
	count := 1
	if req.Start {
		count = min(p.AheadPortions+1, p.RoundPortions)
	}
	t.gen.Lock()
	defer t.gen.Unlock()
	return gen.Portions(count, round, p), nil
}

// practiceRound is where a Practice round takes its words from, and what they are chosen by whatever the letters' numbers.
func (t *Trainer) practiceRound(level int, known Known) (*engine.Generator, engine.Round) {
	return t.Words.Levels[level-1](), engine.Round{Open: len(t.Words.Gen.Order()), Hands: known.Hands}
}
