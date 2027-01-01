package sim

import (
	"slices"

	"typetrain/internal/config"
)

// SpotVariants is the app, the app as it was while a single typo counted
// against a pair of letters, and random words.
func SpotVariants() []Variant {
	return []Variant{
		{"the app", AppWords, func(*config.Config) {}},
		{"one typo counts", AppWords, func(c *config.Config) { c.Engine.MissesFrom = 0 }},
		{"random words", RandomWords, func(*config.Config) {}},
	}
}

// Spots is what is left of a typist's weak pairs, and how they type everyday text then.
type Spots struct {
	Delay float64 // the mean extra time left on the slow pairs, ms
	Slip  float64 // the mean extra share of mistakes left on the mistyped pairs
	WPM   float64 // in everyday text
}

// RunSpots gives a typist StumblePairs weak pairs, the first half slow and the
// others mistyped, and measures what is left of them after each of
// SpotLetters letters of Practice.
func RunSpots(cfg config.Config, p Params, seed int64, v Variant) ([]Spots, error) {
	v.Off(&cfg)
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return nil, err
	}
	pairs := stumblePairs(app, cfg, p, rng)
	slow, mistyped := pairs[:len(pairs)/2], pairs[len(pairs)/2:]
	for _, pr := range slow {
		t.Stumble(pr, p.StumbleMs)
	}
	for _, pr := range mistyped {
		t.Mistype(pr, p.StumbleErr)
	}
	var out []Spots
	for len(out) < len(p.SpotLetters) {
		if err := app.PracticeRound(t, v.From, rng); err != nil {
			return nil, err
		}
		if t.Typed() >= p.SpotLetters[len(out)] {
			out = append(out, Spots{Delay: mean(t.Delay, slow), Slip: mean(t.Slip, mistyped), WPM: t.Everyday(app.Corpus())})
		}
	}
	return out, nil
}

// RunFound is how many pairs the rounds of an even typist brought more of:
// the two that are slow, and others, which the typist types as well as any.
func RunFound(cfg config.Config, p Params, seed int64, v Variant) (slow, others int, err error) {
	v.Off(&cfg)
	app, t, rng, err := start(cfg, p.even(p.FoundErr), seed)
	if err != nil {
		return 0, 0, err
	}
	pairs := stumblePairs(app, cfg, p, rng)[:2]
	for _, pr := range pairs {
		t.Stumble(pr, p.StumbleMs)
	}
	for range p.FoundRounds {
		if err := app.PracticeRound(t, v.From, rng); err != nil {
			return 0, 0, err
		}
		for _, pr := range app.SlowPairs() {
			if slices.Contains(pairs, pr) {
				slow++
			} else {
				others++
			}
		}
	}
	return slow, others, nil
}
