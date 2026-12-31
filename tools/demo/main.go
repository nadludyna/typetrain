// Command demo prints a made-up history of every mode as an import file, to
// look at the screens with data in them: go run ./tools/demo > demo.json,
// then "Load progress" at the bottom of the page. The same seed gives the same
// file.
package main

import (
	"encoding/json"
	"fmt"
	"math"
	"math/rand"
	"os"
	"strings"
	"time"

	"typetrain/internal/app"
	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

func main() {
	f, err := build(time.Now(), 1)
	if err != nil {
		fmt.Fprintln(os.Stderr, "demo:", err)
		os.Exit(1)
	}
	json.NewEncoder(os.Stdout).Encode(f)
}

const (
	learnRounds    = 37
	practiceRounds = 21
	firstLetters   = 6
	lastLetters    = 13
	atLevel        = 4 // so many of the last rounds of Practice are at the 500 most common words, the rest at the 200
	days           = 60
	roundWords     = 30
)

func build(now time.Time, seed int64) (app.File, error) {
	cfg := config.Default()
	w, err := trainer.LoadWords(cfg, seed)
	if err != nil {
		return app.File{}, err
	}
	order, words := w.Gen.Order(), w.Common
	rng := rand.New(rand.NewSource(seed))
	f := app.File{Progress: storage.Progress{Unlocked: lastLetters, Letters: map[string]engine.KeyStat{}}}
	at := func(i, n int) time.Time { // spread over the last `days` days, the last an hour ago
		return now.Add(-time.Hour - time.Duration(float64(n-1-i)/float64(max(n-1, 1))*float64(days)*24)*time.Hour).UTC()
	}
	all := learnRounds + practiceRounds
	for i := range learnRounds {
		open := min(lastLetters, firstLetters+i*(lastLetters-firstLetters+1)/learnRounds)
		acc := 0.86 + 0.10*float64(i)/learnRounds + (rng.Float64()-0.5)*0.04
		wpm := 18 + 14*float64(i)/learnRounds + rng.Float64()*3
		r := round(rng, pick(words, order[:open], 200), acc, wpm, at(i, all), storage.ModeLearn)
		r.Unlocked = open
		f.Rounds = append(f.Rounds, r)
	}
	for i := range practiceRounds {
		acc := 0.95 + rng.Float64()*0.03
		wpm := 38 + 16*float64(i)/practiceRounds + (rng.Float64()-0.5)*8
		level := 1
		if i >= practiceRounds-atLevel {
			level = 2
		}
		r := round(rng, words[:cfg.WordLevels[level-1]], acc, wpm, at(learnRounds+i, all), storage.ModePractice)
		r.Unlocked, r.Level = lastLetters, level
		if level == 2 {
			r.Fill = 16 * (i - (practiceRounds - atLevel) + 1)
		}
		f.Rounds = append(f.Rounds, r)
	}
	for _, r := range f.Rounds {
		f.Progress.Letters = engine.Apply(f.Progress.Letters, r.Keys, cfg.Engine)
	}
	for _, c := range order[:lastLetters-1] {
		st := f.Progress.Letters[c]
		st.Fill = 100
		f.Progress.Letters[c] = st
	}
	// the newest letter is on its way
	last := order[lastLetters-1]
	st := f.Progress.Letters[last]
	st.Fill = 0
	f.Progress.Letters[last] = st
	return f, nil
}

// pick is the words made only of these letters (or the first ones, if too few).
func pick(words, letters []string, n int) []string {
	set := strings.Join(letters, "")
	var out []string
	for _, w := range words {
		if strings.Trim(w, set) == "" {
			out = append(out, w)
			if len(out) == n {
				break
			}
		}
	}
	if len(out) < 10 {
		return words[:n]
	}
	return out
}

// round is one round of roundWords words at about this accuracy and speed,
// with its raw presses: a wrong press names the key typed instead.
func round(rng *rand.Rand, pool []string, acc, wpm float64, at time.Time, mode string) storage.Round {
	ms := 12000 / wpm
	var keys []engine.Sample
	right, chars := 0, 0
	for w := range roundWords {
		word := pool[rng.Intn(len(pool))]
		if w > 0 {
			keys = append(keys, engine.Sample{Char: " ", Ms: math.Round(ms)})
			chars++
			right++
		}
		for _, r := range word {
			k := engine.Sample{Char: string(r), Ms: math.Round(ms * (0.6 + rng.Float64()*0.8))}
			if rng.Float64() > acc {
				k.Errors, k.Typed = 1, string(word[rng.Intn(len(word))])
			} else {
				right++
			}
			keys = append(keys, k)
			chars++
		}
	}
	return storage.Round{Mode: mode, Length: "words-30", WPM: math.Round(wpm*10) / 10,
		Accuracy: math.Round(1000*float64(right)/float64(chars)) / 10, Chars: chars, FinishedAt: at, Keys: keys}
}
