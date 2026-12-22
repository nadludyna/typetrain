package trainer

import (
	"testing"
	"time"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// The history counts every round and lists the newest 50, without their
// presses: the stats are sent after every round.
func TestHistoryOf_CountsAllListsTheNewest(t *testing.T) {
	rounds := make([]storage.Round, 60)
	day := time.Date(2026, 3, 1, 22, 0, 0, 0, time.UTC)
	for i := range rounds {
		// newest first, one a minute; the slowest round is the newest, the fastest one is too old to be listed
		rounds[i] = storage.Round{Length: "words-30", WPM: float64(i), Keys: []engine.Sample{{Char: "a"}}, FinishedAt: day.Add(time.Duration(54-i) * time.Minute)}
	}
	speed := func(r storage.Round) float64 { return r.WPM }
	h := HistoryOf(rounds, day.UnixMilli(), speed)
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
	if h := HistoryOf(rounds, 0, speed); h.Today != 0 {
		t.Errorf("%d rounds of a day no one named, want 0", h.Today)
	}
	if none := HistoryOf(nil, day.UnixMilli(), speed); none.Count != 0 || none.Rounds == nil || none.Best != 0 {
		t.Fatalf("no rounds: %+v, want an empty list", none)
	}
}
