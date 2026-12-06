package trainer

import (
	"testing"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// The history counts every round and lists the newest 50, without their
// presses: the stats are sent after every round.
func TestHistoryOf_CountsAllListsTheNewest(t *testing.T) {
	rounds := make([]storage.Round, 60)
	for i := range rounds {
		rounds[i] = storage.Round{Length: "words-30", WPM: float64(i), Keys: []engine.Sample{{Char: "a"}}}
	}
	h := HistoryOf(rounds)
	if h.Count != 60 || len(h.Rounds) != 50 || h.Rounds[0].WPM != 0 || h.Rounds[49].WPM != 49 {
		t.Fatalf("%d counted, %d listed (want 60, 50), first %v, last %v", h.Count, len(h.Rounds), h.Rounds[0].WPM, h.Rounds[len(h.Rounds)-1].WPM)
	}
	for _, r := range h.Rounds {
		if r.Keys != nil {
			t.Fatal("a round of the history holds its presses")
		}
	}
	if none := HistoryOf(nil); none.Count != 0 || none.Rounds == nil {
		t.Fatalf("no rounds: %+v, want an empty list", none)
	}
}
