package trainer

import (
	"reflect"
	"slices"
	"testing"
	"time"

	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// wholeHistory counts the reads of every round of a mode: each one loads
// every press the typist ever typed.
type wholeHistory struct {
	storage.Store
	reads []string
}

func (s *wholeHistory) Rounds(user, mode string, limit int) ([]storage.Round, error) {
	if limit <= 0 {
		s.reads = append(s.reads, mode)
	}
	return s.Store.Rounds(user, mode, limit)
}

// A portion is asked for every few words: with every letter of Learn open it
// must not read the whole Learn history only to count its letters.
func TestLetterPortions_EveryLetterOpenReadsNoWholeHistory(t *testing.T) {
	cfg := config.Default()
	words, err := LoadWords(cfg, 1)
	if err != nil {
		t.Fatal(err)
	}
	store := &wholeHistory{Store: storage.NewMemoryStore()}
	all := len(words.Gen.Order())
	r := storage.Round{Mode: storage.ModeLearn, Length: "words-30", Chars: 150, Unlocked: all, FinishedAt: time.Now()}
	if err := store.Save("g1", &storage.Progress{Unlocked: all}, &r); err != nil {
		t.Fatal(err)
	}
	tr := New(cfg, store, words)
	if _, err := tr.LetterPortions("g1", PortionRequest{Start: true}, false); err != nil {
		t.Fatal(err)
	}
	if len(store.reads) > 0 {
		t.Fatalf("a portion read every round of %q", store.reads)
	}
}

// What the page says of the round so far reaches the words of its next portion.
func TestLetterPortions_GoesOnFromTheRoundSoFar(t *testing.T) {
	cfg := config.Default()
	words, err := LoadWords(cfg, 1)
	if err != nil {
		t.Fatal(err)
	}
	tr := New(cfg, storage.NewMemoryStore(), words)
	ask := func(req PortionRequest) []string {
		t.Helper()
		req.Level = 5
		out, err := tr.LetterPortions("g1", req, true)
		if err != nil {
			t.Fatal(err)
		}
		return slices.Concat(out.Words...)
	}
	for range 20 {
		so := ask(PortionRequest{Start: true})
		last := ask(PortionRequest{Recent: so, Retry: so[4:5]})
		for i, w := range last {
			if w != so[4] && slices.Contains(so, w) {
				t.Errorf("%s is in the round twice", w)
			}
			if i >= len(last)-2 && len(w) > cfg.Engine.ShortLetters {
				t.Errorf("the round ends on %v", last)
			}
		}
		if !slices.Contains(last, so[4]) {
			t.Errorf("%s was missed, and is not in %v", so[4], last)
		}
	}
	owned := map[string]bool{}
	for _, w := range words.Common[500 : 500+cfg.Engine.MinWords] {
		if len(w) > 1 {
			owned[w] = true
		}
	}
	for range cfg.Owned.OwnHits {
		var keys []engine.Sample
		for w := range owned {
			for _, r := range w + " " {
				keys = append(keys, engine.Sample{Char: string(r), Ms: 200})
			}
		}
		if err := tr.Store.Save("g1", nil, &storage.Round{Mode: storage.ModePractice, Length: "words-30", Keys: keys, FinishedAt: time.Now()}); err != nil {
			t.Fatal(err)
		}
	}
	for _, w := range ask(PortionRequest{Start: true, Kind: storage.KindSprint}) {
		if !owned[w] {
			t.Errorf("%s in a sprint, and not owned", w)
		}
	}
}

// A round goes on by what it started with, though a round of the other mode was typed in between.
func TestKnown_EachModeKeepsItsOwn(t *testing.T) {
	cfg := config.Default()
	words, err := LoadWords(cfg, 1)
	if err != nil {
		t.Fatal(err)
	}
	tr := New(cfg, storage.NewMemoryStore(), words)
	typed := func(word string) {
		t.Helper()
		var keys []engine.Sample
		for _, r := range word {
			keys = append(keys, engine.Sample{Char: string(r), Ms: 200})
		}
		if err := tr.Store.Save("g1", nil, &storage.Round{Mode: storage.ModeLearn, Length: "words-30", Keys: keys, FinishedAt: time.Now()}); err != nil {
			t.Fatal(err)
		}
	}
	hands := func(practice, start bool) engine.Hands {
		t.Helper()
		known, err := tr.Known("g1", practice, start)
		if err != nil {
			t.Fatal(err)
		}
		return known.Hands
	}
	typed("the")
	before := hands(true, true)
	typed("sad")
	after := hands(false, true)
	if reflect.DeepEqual(before, after) {
		t.Fatal("Learn's round does not know of the last one")
	}
	if !reflect.DeepEqual(hands(true, false), before) {
		t.Error("Practice's round goes on by other hands than it started with")
	}
	if !reflect.DeepEqual(hands(true, true), after) {
		t.Error("Practice's next round does not know of the last one")
	}
}
