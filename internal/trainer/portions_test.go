package trainer

import (
	"testing"
	"time"

	"typetrain/internal/config"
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
