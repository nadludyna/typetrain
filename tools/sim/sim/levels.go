package sim

import (
	"math/rand"
	"slices"

	"typetrain/internal/config"
)

// Variant is the app with one level of what it knows of the typist switched
// off, or random words.
type Variant struct {
	Name string
	From Words
	Off  func(*config.Config)
}

// flat is a temperature at which every word weighs the same, whatever the
// difficulty of its letters.
const flat = 1e9

// Variants is the app, the app without each of the letter, pair and finger
// levels, and random words.
func Variants() []Variant {
	return []Variant{
		{"the app", AppWords, func(*config.Config) {}},
		{"without the letters", AppWords, func(c *config.Config) { c.Engine.Temperature = flat }},
		{"without the pairs", AppWords, func(c *config.Config) { c.Engine.PairBoost = 0 }},
		{"without the finger", AppWords, func(c *config.Config) { c.Engine.FingerBoost = 0 }},
		{"random words", RandomWords, func(*config.Config) {}},
	}
}

// Levels is what one typist with weak letters, stumble pairs and a weak
// finger got from Learn and, separately, from Practice.
type Levels struct {
	LearnRounds int     // rounds to open every letter; 0 for not in MaxRounds
	FirstGoal   int     // Practice rounds to the first speed goal; 0 for not in PracticeRounds
	Finger      float64 // the weak finger's mean share of mistakes after LevelRounds Practice rounds
	Pairs       float64 // the mean extra time left on the stumble pairs after ControlRounds, ms
	Named       bool    // Practice's stats named the weak finger by then
}

func RunLevels(cfg config.Config, p Params, seed int64, v Variant) (Levels, error) {
	v.Off(&cfg)
	out := Levels{}
	app, t, rng, _, _, err := ailing(cfg, p, seed)
	if err != nil {
		return out, err
	}
	for r := 1; r <= p.MaxRounds && out.LearnRounds == 0; r++ {
		if err := app.Round(t, v.From, rng); err != nil {
			return out, err
		}
		if app.Open() == len(app.Letters()) {
			out.LearnRounds = r
		}
	}

	app, t, rng, finger, pairs, err := ailing(cfg, p, seed)
	if err != nil {
		return out, err
	}
	for r := 1; r <= p.PracticeRounds && (out.FirstGoal == 0 || r <= max(p.LevelRounds, p.ControlRounds)); r++ {
		if err := app.PracticeRound(t, v.From, rng); err != nil {
			return out, err
		}
		if out.FirstGoal == 0 && app.Step() > 0 {
			out.FirstGoal = r
		}
		if r <= p.LevelRounds && app.WeakFinger() == finger.name {
			out.Named = true
		}
		if r == p.LevelRounds {
			out.Finger = mean(t.Err, finger.letters)
		}
		if r == p.ControlRounds {
			out.Pairs = mean(t.Delay, pairs)
		}
	}
	return out, nil
}

type finger struct {
	name    string
	letters []string
}

// ailing is a new app and a typist who, besides their letters, stumbles on
// StumblePairs common pairs and has a weak finger: WeakFingerErr more
// mistakes on each of its letters. The finger is drawn among those with at
// least two letters.
func ailing(cfg config.Config, p Params, seed int64) (*App, *Typist, *rand.Rand, finger, []string, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return nil, nil, nil, finger{}, nil, err
	}
	pairs := commonPairs(app.Corpus()[:cfg.WordLevels[0]], p.CommonPairs)
	rng.Shuffle(len(pairs), func(i, j int) { pairs[i], pairs[j] = pairs[j], pairs[i] })
	pairs = pairs[:min(p.StumblePairs, len(pairs))]
	for _, pr := range pairs {
		t.Stumble(pr, p.StumbleMs, false)
	}
	fingers := app.Fingers()
	var names []string
	for f, cs := range fingers {
		if len(cs) >= 2 {
			names = append(names, f)
		}
	}
	slices.Sort(names)
	f := finger{name: names[rng.Intn(len(names))]}
	f.letters = fingers[f.name]
	for _, c := range f.letters {
		t.Weaken(c, min(1, t.Err(c)+p.WeakFingerErr), 0, false)
	}
	return app, t, rng, f, pairs, nil
}
