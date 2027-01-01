package sim

import "typetrain/internal/config"

// Pictured is one typist of the picture: their slow pairs, the ones the
// trainer found, and the words it gives them.
type Pictured struct {
	Name       string
	Pairs      []string // the stumble pairs
	FoundPairs []string // the slow pairs the round brings more of
	Words      []string // the round's words
	Round      int
}

// pictureRound is the Practice round of each typist that the picture shows.
const pictureRound = 21

// even is a typist who types every letter equally well, makes so many mistakes
// and does not learn: slow pairs given to them stay slow.
func (p Params) even(err float64) Params {
	p.LearnRate, p.PairRate = 0, 0
	p.ErrMin, p.ErrMax, p.TimeMin, p.TimeMax = err, err, 200, 200
	return p
}

// Picture is two even typists with no mistakes who stumble on two different
// pairs (+StumbleMs), in the same round of the same app.
func Picture(cfg config.Config, p Params) ([]Pictured, error) {
	p = p.even(0)
	typists := []Pictured{
		{Name: "A", Pairs: []string{"th", "er"}},
		{Name: "B", Pairs: []string{"in", "ou"}},
	}
	for i := range typists {
		x := &typists[i]
		app, t, rng, err := start(cfg, p, 1)
		if err != nil {
			return nil, err
		}
		for _, pr := range x.Pairs {
			t.Stumble(pr, p.StumbleMs)
		}
		for range pictureRound {
			if err := app.PracticeRound(t, AppWords, rng); err != nil {
				return nil, err
			}
		}
		x.Round, x.FoundPairs, x.Words = pictureRound, app.SlowPairs(), app.Typed()
	}
	return typists, nil
}
