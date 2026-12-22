package sim

import (
	"math/rand"
	"strings"
	"unicode/utf8"

	"typetrain/internal/config"
)

// Pictured is one typist of the picture: their weak spots, what the trainer
// found, and the words it gives them next.
type Pictured struct {
	Name         string
	Finger       string   // the weak finger, as the layout names it
	Letters      []string // its letters
	Pairs        []string // the stumble pairs
	FoundFinger  string   // the weak finger the app found
	FoundPairs   []string // the slow pairs it found
	Words, Whys  []string // the next round's first words, and the weak spot each holds (why)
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
			t.Stumble(pr, p.StumbleMs)
		}
		rng := rand.New(rand.NewSource(1))
		for range pictureRounds {
			if err := app.PracticeRound(t, AppWords, rng); err != nil {
				return nil, err
			}
		}
		x.RoundsBefore = pictureRounds
		x.FoundFinger, x.FoundPairs = app.WeakFinger(), app.SlowPairs()
		words, focus, err := app.NextPractice()
		if err != nil {
			return nil, err
		}
		x.Words = words
		finger := strings.Join(app.Fingers()[x.FoundFinger], "")
		for i, w := range words {
			x.Whys = append(x.Whys, x.why(w, focus[i], finger, cfg.Engine.FingerShare))
		}
	}
	return typists, nil
}

// why is the weak spot that makes the app bring the word more often: the first
// slow pair in it, else the weak finger, when share of the word's letters or
// more are among its letters (finger), else the letter in focus. "" for none.
func (x *Pictured) why(word, focus, finger string, share float64) string {
	for _, p := range x.FoundPairs {
		if strings.Contains(word, p) {
			return "pair:" + p
		}
	}
	on := 0
	for _, c := range word {
		if strings.ContainsRune(finger, c) {
			on++
		}
	}
	switch {
	case x.FoundFinger != "" && float64(on) >= share*float64(utf8.RuneCountInString(word)):
		return "finger:" + x.FoundFinger
	case focus != "" && strings.Contains(word, focus):
		return "focus:" + focus
	}
	return ""
}
