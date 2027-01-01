package sim

import (
	"math/rand"

	"typetrain/internal/config"
)

// Variant is the app, the app that knows nothing of the typist's hands, or random words.
type Variant struct {
	Name string
	From Words
	Off  func(*config.Config)
}

func Variants() []Variant {
	return []Variant{
		{"the app", AppWords, func(*config.Config) {}},
		{"without the hands", AppWords, func(c *config.Config) { c.Engine.Rounds = 0 }},
		{"random words", RandomWords, func(*config.Config) {}},
	}
}

// Levels is what one typist with weak letters and stumble pairs got from
// Learn and, separately, from Practice.
type Levels struct {
	LearnRounds  int     // rounds to open every letter; 0 for not in MaxRounds
	LearnLetters int     // the letters typed in them
	FirstGoal    int     // Practice rounds to the first speed goal; 0 for not in PracticeRounds
	GoalLetters  int     // the letters typed in them
	Pairs        float64 // the mean extra time left on the stumble pairs after StumbleLetters in Practice, ms
}

func RunLevels(cfg config.Config, p Params, seed int64, v Variant) (Levels, error) {
	v.Off(&cfg)
	out := Levels{}
	app, t, rng, _, err := ailing(cfg, p, seed)
	if err != nil {
		return out, err
	}
	for r := 1; r <= p.MaxRounds && out.LearnRounds == 0; r++ {
		if err := app.Round(t, v.From, rng); err != nil {
			return out, err
		}
		if app.Open() == len(app.Letters()) {
			out.LearnRounds, out.LearnLetters = r, t.Typed()
		}
	}

	app, t, rng, pairs, err := ailing(cfg, p, seed)
	if err != nil {
		return out, err
	}
	measured := false
	for r := 1; r <= p.PracticeRounds && (out.FirstGoal == 0 || !measured); r++ {
		if err := app.PracticeRound(t, v.From, rng); err != nil {
			return out, err
		}
		if out.FirstGoal == 0 && app.Step() > 0 {
			out.FirstGoal, out.GoalLetters = r, t.Typed()
		}
		if !measured && t.Typed() >= p.StumbleLetters {
			out.Pairs, measured = mean(t.Delay, pairs), true
		}
	}
	return out, nil
}

// ailing is a new app and a typist who, besides their letters, stumbles on
// StumblePairs common pairs.
func ailing(cfg config.Config, p Params, seed int64) (*App, *Typist, *rand.Rand, []string, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return nil, nil, nil, nil, err
	}
	pairs := stumblePairs(app, cfg, p, rng)
	for _, pr := range pairs {
		t.Stumble(pr, p.StumbleMs)
	}
	return app, t, rng, pairs, nil
}

// stumblePairs draws StumblePairs of the common pairs.
func stumblePairs(app *App, cfg config.Config, p Params, rng *rand.Rand) []string {
	pairs := commonPairs(app.Corpus()[:cfg.WordLevels[0]], p.CommonPairs)
	rng.Shuffle(len(pairs), func(i, j int) { pairs[i], pairs[j] = pairs[j], pairs[i] })
	return pairs[:min(p.StumblePairs, len(pairs))]
}
