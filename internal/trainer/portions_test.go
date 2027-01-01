package trainer

import (
	"reflect"
	"slices"
	"strings"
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

// Practice's round comes whole, and the word for a stumble is none of those the page has.
func TestLetterPortions_AWordForAStumbleIsNew(t *testing.T) {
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
		round := ask(PortionRequest{Start: true})
		for i, w := range round {
			if slices.Contains(round[:i], w) {
				t.Errorf("%s is in the round twice", w)
			}
		}
		for _, w := range round[len(round)-2:] {
			if len(w) > cfg.Engine.ShortLetters {
				t.Errorf("the round ends on %v", round)
			}
		}
		got := ask(PortionRequest{Recent: round, With: "th"})
		if len(got) != 1 || !strings.Contains(got[0], "th") || slices.Contains(round, got[0]) {
			t.Errorf("for th after %v: %v", round, got)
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
