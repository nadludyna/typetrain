package sim

import (
	"math/rand"

	"typetrain/internal/config"
)

// Pictured is one typist of the picture: their weak spots, what the trainer
// found, and the words it gives them next.
type Pictured struct {
	Name         string
	Finger       string   // the weak finger, as the layout names it
	Letters      []string // its letters
	Pairs        []string // the stumble pairs
	FoundFinger  string   // the weak finger Practice's stats name
	FoundPairs   []string // the slow pairs they name
	Words, Whys  []string // the next round's first words, and why each came
	RoundsBefore int
}

// pictureRounds is how many Practice rounds each typist of the picture
// types before the words are taken.
const pictureRounds = 20

// Picture is two typists with the same letters and different weak spots, a
// weak finger (+WeakFingerErr) and two stumble pairs (+StumbleMs), after
// pictureRounds Practice rounds of the same app. They do not learn, so the
// weak spots are still there when the words are taken.
func Picture(cfg config.Config, p Params) ([]Pictured, error) {
	p.LearnRate, p.PairRate = 0, 0
	typists := []Pictured{
		{Name: "A", Finger: "lp", Pairs: []string{"th", "er"}},
		{Name: "B", Finger: "ri", Pairs: []string{"in", "ou"}},
	}
	for i := range typists {
		x := &typists[i]
		app, t, _, err := start(cfg, p, 1)
		if err != nil {
			return nil, err
		}
		x.Letters = app.Fingers()[x.Finger]
		for _, c := range x.Letters {
			t.Weaken(c, min(1, t.Err(c)+p.WeakFingerErr), 0, false)
		}
		for _, pr := range x.Pairs {
			t.Stumble(pr, p.StumbleMs, false)
		}
		rng := rand.New(rand.NewSource(1))
		for range pictureRounds {
			if err := app.PracticeRound(t, AppWords, rng); err != nil {
				return nil, err
			}
		}
		x.RoundsBefore = pictureRounds
		x.FoundFinger, x.FoundPairs = app.WeakFinger(), append([]string(nil), app.SlowPairs()...)
		if x.Words, x.Whys, err = app.NextPractice(); err != nil {
			return nil, err
		}
	}
	return typists, nil
}
