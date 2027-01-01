package trainer

import (
	"strings"
	"testing"

	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// The history counts every round and lists the newest whole ones, without their presses: the stats are sent after every
// round.
func TestHistoryOf_CountsAllListsTheNewest(t *testing.T) {
	rounds := make([]storage.Round, 60)
	for i := range rounds {
		rounds[i] = storage.Round{Length: "words-30", WPM: float64(i), Keys: []engine.Sample{{Char: "a"}}} // the slowest is the newest
	}
	h := HistoryOf(rounds, 50)
	if h.Count != 60 || len(h.Rounds) != 50 || h.Rounds[0].WPM != 0 || h.Rounds[49].WPM != 49 {
		t.Fatalf("%d counted, %d listed (want 60, 50), first %v, last %v", h.Count, len(h.Rounds), h.Rounds[0].WPM, h.Rounds[len(h.Rounds)-1].WPM)
	}
	for _, r := range h.Rounds {
		if r.Keys != nil {
			t.Fatal("a round of the history holds its presses")
		}
	}
	rounds[0].Struck = true // its mistake limit ended it
	if h := HistoryOf(rounds, 50); h.Count != 60 || h.Rounds[0].WPM != 1 {
		t.Errorf("%d counted, the first listed %v: want all 60, and no round that did not run to its end", h.Count, h.Rounds[0].WPM)
	}
	if none := HistoryOf(nil, 50); none.Count != 0 || none.Rounds == nil {
		t.Fatalf("no rounds: %+v, want an empty list", none)
	}
}

func TestCheckSamples_SkippedLetters(t *testing.T) {
	tr := &Trainer{Cfg: config.Default()}
	for _, c := range []struct {
		s  engine.Sample
		ok bool
	}{
		{engine.Sample{Char: " ", Skipped: "re"}, true},
		{engine.Sample{Char: " ", Skipped: "r e"}, false},
		{engine.Sample{Char: " ", Skipped: "<b>"}, false},
		{engine.Sample{Char: " ", Skipped: strings.Repeat("a", 65)}, false},
	} {
		if msg := tr.CheckSamples([]engine.Sample{c.s}); (msg == "") != c.ok {
			t.Errorf("%+v: %q", c.s, msg)
		}
	}
	cut, more := engine.Sample{Char: "e", Skipped: "re"}, engine.Sample{Char: "a"}
	if msg := tr.CheckSamples([]engine.Sample{more, cut}); msg != "" {
		t.Errorf("the round ended inside there: %q", msg)
	}
	if msg := tr.CheckSamples([]engine.Sample{cut, more}); msg == "" {
		t.Error("letters left out in the middle of a word")
	}
}
