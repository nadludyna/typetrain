// What a typist's rounds say about them: their hands, the owned words and tiredness.

package trainer

import (
	"slices"
	"strings"
	"sync"
	"time"

	"typetrain/internal/engine"
	"typetrain/internal/profile"
	"typetrain/internal/storage"
)

// Move is what a round did with a slow pair: what the pair cost over the
// rounds before it, and what it cost in this round alone.
type Move struct {
	Pair   string  `json:"pair"`
	Was    float64 `json:"was"`
	Now    float64 `json:"now"`
	Misses bool    `json:"misses,omitempty"` // both count its mistakes; else they are its time, ms (engine.Pair)
}

// Moves is what a Practice round did with the slow pairs it brought more of;
// known is what its words were chosen by. Never nil: the page gets [].
func (t *Trainer) Moves(res Result, known Known) []Move {
	typed := engine.PairCosts(res.Keys, t.Cfg.Engine)
	out := []Move{}
	t.gen.Lock()
	defer t.gen.Unlock()
	gen, round := t.practiceRound(res.Kind, res.Level, known)
	for _, p := range gen.SlowPairs(round, t.Cfg.Engine) {
		if c := typed[p.Pair]; c.N > 0 {
			now := c.Time(t.Cfg.Engine)
			if p.Misses {
				now = float64(c.Missed)
			}
			out = append(out, Move{Pair: p.Pair, Was: p.Cost, Now: now, Misses: p.Misses})
		}
	}
	return out
}

// Tired says whether these rounds (newest first) end in a sitting where
// accuracy fell round after round.
func (t *Trainer) Tired(rounds []storage.Round) bool {
	stamps := make([]profile.Stamp, len(rounds))
	for i, r := range rounds {
		stamps[len(rounds)-1-i] = profile.Stamp{At: r.FinishedAt, Accuracy: r.Accuracy}
	}
	return profile.Tired(stamps, t.Cfg.Time)
}

// ---------- the hands and the owned words ----------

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
	Hands engine.Hands
	Owned map[string]bool // the words they own
	at    time.Time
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
	rounds, err := t.Store.Rounds(user, "", t.Cfg.Owned.Rounds)
	if err != nil {
		return Known{}, err
	}
	keys := Keys(rounds)
	now := Known{at: time.Now(), Hands: engine.ReadHands(keys[:min(len(keys), t.Cfg.Engine.Rounds)], t.Cfg.Engine)}
	slices.Reverse(keys) // ReadWords wants the oldest first
	now.Owned = profile.ReadWords(keys, t.Cfg.Owned)
	return now, nil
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

// OwnedPerList is how many of the n most common words the typist owns, for each n.
func (t *Trainer) OwnedPerList(owned map[string]bool, sizes []int) []int {
	out := make([]int, len(sizes))
	for at, w := range t.Words.Common {
		if !owned[w] {
			continue
		}
		for i, n := range sizes {
			if at < n {
				out[i]++
			}
		}
	}
	return out
}
