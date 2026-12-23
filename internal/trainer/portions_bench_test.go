package trainer

import (
	"math/rand"
	"testing"
	"time"

	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// A round's start after 60 rounds: every word of the longest list, the hands and the owned words read again.
func BenchmarkLetterPortions_Start(b *testing.B) {
	cfg := config.Default()
	words, err := LoadWords(cfg, 1)
	if err != nil {
		b.Fatal(err)
	}
	store, rng := storage.NewMemoryStore(), rand.New(rand.NewSource(1))
	for range cfg.Owned.Rounds {
		var keys []engine.Sample
		for range cfg.Engine.RoundWords() {
			for _, c := range words.Common[rng.Intn(5000)] {
				k := engine.Sample{Char: string(c), Ms: 200 + 200*rng.Float64()}
				if rng.Intn(20) == 0 {
					k.Errors, k.Typed = 1, string(rune('a'+rng.Intn(26)))
				}
				keys = append(keys, k)
			}
			keys = append(keys, engine.Sample{Char: " ", Ms: 200})
		}
		r := storage.Round{Mode: storage.ModePractice, Keys: keys, FinishedAt: time.Now()}
		if err := store.Save("g1", &storage.Progress{Unlocked: 26}, &r); err != nil {
			b.Fatal(err)
		}
	}
	tr := New(cfg, store, words)
	for _, mode := range []struct {
		name string
		req  PortionRequest
	}{
		{"practice", PortionRequest{Start: true, Level: len(cfg.WordLevels)}},
		{"next portion", PortionRequest{Level: len(cfg.WordLevels)}},
	} {
		b.Run(mode.name, func(b *testing.B) {
			for b.Loop() {
				if _, err := tr.LetterPortions("g1", mode.req, true); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
	// The words of a list, or of one more open letter, are read once and kept.
	for _, mode := range []struct {
		name     string
		req      PortionRequest
		practice bool
	}{
		{"practice, first round at the level", PortionRequest{Start: true, Level: len(cfg.WordLevels)}, true},
		{"learn, a new letter", PortionRequest{Start: true}, false},
	} {
		b.Run(mode.name, func(b *testing.B) {
			for b.Loop() {
				b.StopTimer()
				if tr.Words, err = LoadWords(cfg, 1); err != nil {
					b.Fatal(err)
				}
				tr.Words.Levels[len(cfg.WordLevels)-1]()
				b.StartTimer()
				if _, err := tr.LetterPortions("g1", mode.req, mode.practice); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
}
