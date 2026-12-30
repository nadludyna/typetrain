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
	Retry  []string `json:"retry"`  // words typed with a mistake, to come back
	Kind   string   `json:"kind"`
	Level  int      `json:"level"` // the word level of Practice and free typing, 1..
}

// CheckPortion is what is wrong with the request, "" when nothing is.
func (t *Trainer) CheckPortion(req PortionRequest) string {
	n := t.Cfg.MaxEvents
	switch {
	case len(req.Recent) > n || len(req.Retry) > n:
		return "recent or retry: too long"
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
	gen, order := t.Words.Gen, t.Words.Gen.Order()
	round := engine.Round{Open: gen.Clamp(now.Unlocked), Hands: known.Hands}
	if practice {
		gen, round = t.practiceRound(req.Level, known)
	}
	p := t.ParamsOf(now)
	if practice {
		p = p.Practice()
	}
	round.Letters, round.Recent, round.Retry = now.Letters, req.Recent, req.Retry
	if !practice {
		if round.Check = req.Kind == storage.KindCheck; round.Check {
			round.Focus = order[round.Open-1]
		} else {
			round.Focus, round.Drill = gen.RoundFocus(now.Letters, round.Open, p), gen.Finished(now.Letters, round.Open, p)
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

// PlainPortions is the next portions of free typing: everyday text of the word level, the same for every typist.
func (t *Trainer) PlainPortions(req PortionRequest) engine.Portions {
	p, count := t.Cfg.Engine, 1
	if req.Start {
		count = min(p.AheadPortions+1, p.RoundPortions)
	}
	t.gen.Lock()
	defer t.gen.Unlock()
	return t.Words.Levels[req.Level-1]().Portions(count, engine.Round{Open: len(t.Words.Gen.Order()), Plain: true, Recent: req.Recent}, p)
}

// practiceRound is where a Practice round takes its words from, and what they are chosen by whatever the letters' numbers.
func (t *Trainer) practiceRound(level int, known Known) (*engine.Generator, engine.Round) {
	return t.Words.Levels[level-1](), engine.Round{Open: len(t.Words.Gen.Order()), Hands: known.Hands}
}
