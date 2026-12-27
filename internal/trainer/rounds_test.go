package trainer

import (
	"strings"
	"testing"
	"time"

	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// The history counts every round and lists the newest ones, as many as the chart shows, without their presses: the stats
// are sent after every round.
func TestHistoryOf_CountsAllListsTheNewest(t *testing.T) {
	rounds := make([]storage.Round, 60)
	day := time.Date(2026, 3, 1, 22, 0, 0, 0, time.UTC)
	for i := range rounds {
		// newest first, one a minute; the slowest round is the newest, the fastest one is too old to be listed
		rounds[i] = storage.Round{Length: "words-30", WPM: float64(i), Keys: []engine.Sample{{Char: "a"}}, FinishedAt: day.Add(time.Duration(54-i) * time.Minute)}
	}
	speed := func(r storage.Round) float64 { return r.WPM }
	h := HistoryOf(rounds, rounds[:3], 50, day.UnixMilli(), speed)
	if h.Count != 60 || len(h.Rounds) != 50 || h.Rounds[0].WPM != 0 || h.Rounds[49].WPM != 49 {
		t.Fatalf("%d counted, %d listed (want 60, 50), first %v, last %v", h.Count, len(h.Rounds), h.Rounds[0].WPM, h.Rounds[len(h.Rounds)-1].WPM)
	}
	for _, r := range h.Rounds {
		if r.Keys != nil {
			t.Fatal("a round of the history holds its presses")
		}
	}
	if h.Best != 59 || h.Today != 55 {
		t.Errorf("best %v, %d of today, want 59 and 55: over every round, and one finished as the day began is of today", h.Best, h.Today)
	}
	if h := HistoryOf(rounds, nil, 50, 0, speed); h.Today != 0 {
		t.Errorf("%d rounds of a day no one named, want 0", h.Today)
	}
	if none := HistoryOf(nil, nil, 50, day.UnixMilli(), speed); none.Count != 0 || none.Rounds == nil || none.Best != 0 || none.Last != nil {
		t.Fatalf("no rounds: %+v, want an empty list", none)
	}
}

// The newest round comes with its words, not with its presses, also when the mistake limit ended it: it is the last thing
// the typist did.
func TestHistoryOf_TheLastRoundHasItsWords(t *testing.T) {
	keys := []engine.Sample{{Char: "a", Ms: 200}, {Char: " ", Ms: 200}, {Char: "i", Ms: 200, Errors: 1}}
	rounds := []storage.Round{{WPM: 80, Struck: true, Keys: keys}, {WPM: 40, Keys: keys[:1]}}
	h := HistoryOf(rounds, rounds, 50, 0, func(r storage.Round) float64 { return r.WPM })
	if h.Last == nil || !h.Last.Struck || h.Last.WPM != 80 || h.Last.Keys != nil || len(h.Last.Words) != 2 {
		t.Fatalf("the last round: %+v", h.Last)
	}
	if h.Last.Words[0].Word != "a" || h.Last.Words[1].Accuracy != 0 {
		t.Errorf("its words: %+v", h.Last.Words)
	}
	if len(h.Rounds) != 1 || h.Best != 40 {
		t.Errorf("it is none of the whole rounds: %d, best %v", len(h.Rounds), h.Best)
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
