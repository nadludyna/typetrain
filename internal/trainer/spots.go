// What a typist's rounds say about them: the weak pairs, the weak finger,
// the owned words and tiredness.

package trainer

import (
	"slices"
	"strings"
	"sync"
	"time"

	"typetrain/internal/levels"
	"typetrain/internal/profile"
	"typetrain/internal/storage"
)

// WeakSpots is what the words of the next round lean on: the slow pairs of the
// typist's last rounds in both modes, the slowest first, and the letters of
// their weak finger.
func (t *Trainer) WeakSpots(user string) (pairs []levels.Pair, letters string, err error) {
	rounds, err := t.Store.Rounds(user, "", max(t.Cfg.Levels.WeakRounds, t.Cfg.Profile.Rounds))
	if err != nil {
		return nil, "", err
	}
	pairs = levels.WeakPairs(Keys(rounds[:min(len(rounds), t.Cfg.Levels.WeakRounds)]), t.Cfg.Levels)
	_, finger := t.WeakFinger(rounds)
	return pairs, strings.Join(finger, ""), nil
}

// WeakFinger is the finger that misses the most in the last Profile.Rounds of
// these rounds (newest first), and its letters; "" for none.
func (t *Trainer) WeakFinger(rounds []storage.Round) (finger string, letters []string) {
	rounds = rounds[:min(len(rounds), t.Cfg.Profile.Rounds)]
	return profile.WeakFinger(Keys(rounds), t.Words.Fingers, t.Cfg.Profile)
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

// ---------- the owned words ----------

type vocabCache struct {
	mu      sync.Mutex
	entries map[string]vocabAt
}

type vocabAt struct {
	at    time.Time
	owned map[string]bool
	seen  profile.Seen // when each letter was last typed
}

// vocabKept is how long a typist's owned words are kept between the
// portions of one round.
const vocabKept = time.Hour

// Vocabulary is the words the typist owns, read from the last Owned.Rounds
// rounds of every mode, and when each letter was last typed. It is read again
// when a round starts (fresh) and kept for the round's other portions.
func (t *Trainer) Vocabulary(user string, fresh bool) (owned map[string]bool, seen profile.Seen, err error) {
	c := &t.vocab
	c.mu.Lock()
	kept, ok := c.entries[user]
	c.mu.Unlock()
	if ok && !fresh && time.Since(kept.at) < vocabKept {
		return kept.owned, kept.seen, nil
	}
	rounds, err := t.Store.Rounds(user, "", t.Cfg.Owned.Rounds)
	if err != nil {
		return nil, seen, err
	}
	seen.Last = map[string]time.Time{}
	for _, r := range rounds {
		if seen.Oldest.IsZero() || r.FinishedAt.Before(seen.Oldest) {
			seen.Oldest = r.FinishedAt
		}
		for _, k := range r.Keys {
			if r.FinishedAt.After(seen.Last[k.Char]) {
				seen.Last[k.Char] = r.FinishedAt
			}
		}
	}
	slices.Reverse(rounds) // ReadWords wants the oldest first
	owned = profile.ReadWords(Keys(rounds), t.Cfg.Owned)
	c.mu.Lock()
	for k, old := range c.entries {
		if time.Since(old.at) >= vocabKept {
			delete(c.entries, k)
		}
	}
	c.entries[user] = vocabAt{at: time.Now(), owned: owned, seen: seen}
	c.mu.Unlock()
	return owned, seen, nil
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
