// What a typist's rounds say about them: their hands and the owned words.

package trainer

import (
	"slices"
	"strings"
	"sync"
	"time"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

// ---------- the hands ----------

type knownCache struct {
	mu      sync.Mutex
	entries map[knownKey]Known
}

type knownKey struct {
	user     string
	practice bool
}

// Known is what the last rounds of every mode say of the typist.
type Known struct {
	Hands   engine.Hands
	Reviews []engine.Review
	at      time.Time
}

// knownFor is how long it is kept.
const knownFor = time.Hour

// Known is what a round of the mode is built by. It is read when the round
// starts and kept for its other portions and its result: a round of the other
// mode may come between.
func (t *Trainer) Known(user string, practice, start bool) (Known, error) {
	c, key := &t.known, knownKey{user, practice}
	c.mu.Lock()
	kept, ok := c.entries[key]
	c.mu.Unlock()
	if ok && !start && time.Since(kept.at) < knownFor {
		return kept, nil
	}
	now, err := t.ReadKnown(user)
	if err != nil {
		return Known{}, err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	for k, old := range c.entries {
		if time.Since(old.at) >= knownFor {
			delete(c.entries, k)
		}
	}
	c.entries[key] = now
	return now, nil
}

// ReadKnown reads the last rounds.
func (t *Trainer) ReadKnown(user string) (Known, error) {
	rounds, err := t.Store.Rounds(user, "", t.Cfg.Engine.Rounds)
	if err != nil {
		return Known{}, err
	}
	rounds = rounds[:min(len(rounds), t.Cfg.Engine.Rounds)]
	var learn [][]engine.Sample
	for _, r := range rounds {
		if r.Mode == storage.ModeLearn {
			learn = append(learn, r.Keys)
		}
	}
	keys := Keys(rounds)
	return Known{at: time.Now(), Reviews: engine.Reviews(learn, t.Cfg.Engine), Hands: engine.ReadHands(keys, t.Cfg.Engine)}, nil
}

// Absent is, for each n, the letters that none of the n most common words has.
func (t *Trainer) Absent(sizes []int) []string {
	out := make([]string, len(sizes))
	for _, c := range t.Words.Gen.Order() {
		first := slices.IndexFunc(t.Words.Common, func(w string) bool { return strings.Contains(w, c) })
		for i, n := range sizes {
			if first < 0 || first >= n {
				out[i] += c
			}
		}
	}
	return out
}

// Timed is the letters that some word of a Practice level has after its beginning: a letter is timed nowhere else
// (engine.Apply), so a goal that waited for the others, j and q in just and quite, would never step up.
func (t *Trainer) Timed(level int) []string {
	words := t.Words.Common[:min(t.Cfg.WordLevels[level-1], len(t.Words.Common))]
	var out []string
	for _, c := range t.Words.Gen.Order() {
		if slices.ContainsFunc(words, func(w string) bool { return strings.LastIndex(w, c) > 0 }) {
			out = append(out, c)
		}
	}
	return out
}
