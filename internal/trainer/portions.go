// The text is a stream of short portions, a few words each, built while the
// typist types. Learn and Practice build theirs from the letter model here.

package trainer

import (
	"math"
	"slices"
	"time"

	"typetrain/internal/engine"
	"typetrain/internal/levels"
	"typetrain/internal/profile"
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

// Portions is the answer.
type Portions struct {
	Portions []engine.Portion `json:"portions"`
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
func (t *Trainer) LetterPortions(user string, req PortionRequest, practice bool) (Portions, error) {
	now, err := t.Store.Progress(user)
	if err != nil {
		return Portions{}, err
	}
	gen, all := t.Words.Gen, len(t.Words.Gen.Order())
	open := gen.Clamp(now.Unlocked)
	if practice {
		open = all
	}
	p := t.ParamsOf(now).ForStage(open, all)
	typed := 0
	if practice {
		gen, typed = t.Words.Levels[req.Level-1](), math.MaxInt32
		if req.Kind == storage.KindSprint {
			p.OwnedBoost = t.Cfg.SprintBoost
		}
	} else if open == all {
		// how far the ramp to rarer words has come
		if typed, err = t.Store.LearnChars(user, all); err != nil {
			return Portions{}, err
		}
	}
	owned, seen, err := t.Vocabulary(user, req.Start)
	if err != nil {
		return Portions{}, err
	}
	returning := profile.Returning(seen, gen.Order()[:open], time.Now(), t.Cfg.Time)
	pairs, letters, err := t.WeakSpots(user)
	if err != nil {
		return Portions{}, err
	}
	gen = gen.WithPairs(append(returning, levels.Names(pairs)...)).WithFinger(letters)
	if practice {
		gen = gen.WithOwned(owned)
	} else {
		gen = gen.WithFocus(req.Focus)
	}
	count := 1
	if req.Start {
		count = min(p.AheadPortions+1, p.RoundPortions)
	}
	t.gen.Lock()
	defer t.gen.Unlock()
	return Portions{Portions: gen.Portions(count, now.Letters, open, typed, req.Recent, req.Retry, p)}, nil
}
