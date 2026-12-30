// The text is a stream of short portions, a few words each, built while the
// typist types. Learn and Practice build theirs from the letter model and the
// last rounds here.

package trainer

import (
	"slices"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// PortionRequest asks for the next portions of a round.
type PortionRequest struct {
	Start  bool     `json:"start"`  // the round's first request: the portion and those waiting after it
	Recent []string `json:"recent"` // the words of the round so far
	Retry  []string `json:"retry"`  // words typed with a mistake, to come back
	Kind   string   `json:"kind"`
	Level  int      `json:"level"` // Practice's word level, 1..
	Focus  string   `json:"focus"` // Learn: the letter the typist picked to practise, "" for Learn's own choice
}

// CheckPortion is what is wrong with the request, "" when nothing is.
func (t *Trainer) CheckPortion(req PortionRequest) string {
	n := t.Cfg.MaxEvents
	switch {
	case len(req.Recent) > n || len(req.Retry) > n:
		return "recent or retry: too long"
	case !storage.ValidKind(req.Kind):
		return "kind: the usual round or a sprint"
	case req.Focus != "" && !slices.Contains(t.Words.Gen.Order(), req.Focus):
		return "focus: not a letter of the keyboard"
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
		gen, round = t.practiceRound(req.Kind, req.Level, known)
	}
	p := t.ParamsOf(now)
	if practice {
		p = p.Practice()
	}
	round.Letters, round.Recent, round.Retry = now.Letters, req.Recent, req.Retry
	if !practice {
		picked := slices.Contains(order[:round.Open], req.Focus)
		round.Focus, round.Drill = req.Focus, picked || gen.Finished(now.Letters, round.Open, p)
		if round.Check = req.Kind == storage.KindCheck; round.Check {
			round.Focus, round.Drill = order[round.Open-1], false
		} else if !picked {
			round.Focus = gen.RoundFocus(now.Letters, round.Open, p)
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
func (t *Trainer) practiceRound(kind string, level int, known Known) (*engine.Generator, engine.Round) {
	round := engine.Round{Open: len(t.Words.Gen.Order()), Hands: known.Hands}
	if kind == storage.KindSprint {
		round.Sprint = known.Owned
	}
	return t.Words.Levels[level-1](), round
}
