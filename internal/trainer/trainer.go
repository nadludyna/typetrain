// Package trainer is what the three modes share: the words and the keyboard,
// the store, the letter model of Learn and Practice, the weak spots read
// from a typist's rounds, and the HTTP helpers. Each mode is its own package
// under internal/modes and only uses this one.
package trainer

import (
	"fmt"
	"math/rand"
	"strings"
	"sync"

	"typetrain/data"
	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/layout"
	"typetrain/internal/profile"
	"typetrain/internal/storage"
)

// Words is the word list and the keyboard, read once at start.
type Words struct {
	Gen     *engine.Generator          // Learn's words, the most common first
	Levels  []func() *engine.Generator // Practice's word levels, each built when it is first typed
	Common  []string                   // every word, the most common first
	Layout  []byte                     // the keyboard layout, as the page gets it
	Places  map[string]profile.Place
	Fingers []string // left little to right little
}

type Trainer struct {
	Cfg   config.Config
	Store storage.Store
	Words *Words

	// Write is held around every read-modify-write of a typist's data, so
	// two requests never interleave. Enough for one server process.
	Write sync.Mutex
	gen   sync.Mutex // the random sources are not safe in parallel

	portions portionCache
	vocab    vocabCache
}

func New(cfg config.Config, store storage.Store, words *Words) *Trainer {
	return &Trainer{Cfg: cfg, Store: store, Words: words,
		portions: portionCache{entries: map[string]*cachedPortion{}, ttl: cfg.PortionCacheTTL, cap: cfg.PortionCacheRounds},
		vocab:    vocabCache{entries: map[string]vocabAt{}}}
}

// Corpus is the word list's words made only of the alphabet's letters, the
// most common first, and the keys under the resting fingers.
func Corpus(cfg config.Config) (words, home []string, err error) {
	lay, err := layout.Parse(data.Layout)
	if err != nil {
		return nil, nil, err
	}
	words = wordsOf(string(data.Words), cfg.Alphabet)
	if len(words) == 0 {
		return nil, nil, fmt.Errorf("the word list is empty")
	}
	return words, lay.RestingKeys(), nil
}

// Top is the n most common words.
func (w *Words) Top(n int) []string { return w.Common[:min(max(n, 0), len(w.Common))] }

// LoadWords builds the words and the keyboard from the data built in.
func LoadWords(cfg config.Config, seed int64) (*Words, error) {
	words, home, err := Corpus(cfg)
	if err != nil {
		return nil, err
	}
	lay, err := layout.Parse(data.Layout)
	if err != nil {
		return nil, err
	}
	gen := engine.NewGenerator(words, rand.New(rand.NewSource(seed)), cfg.Engine)
	gen.SetHome(home, cfg.Engine)
	gen.SetWordParams(cfg.Words)
	w := &Words{Gen: gen, Layout: data.Layout, Fingers: lay.FingerOrder(), Places: map[string]profile.Place{},
		Common: words}
	for c, at := range lay.Places() {
		w.Places[c] = profile.Place{Finger: at.Finger}
	}
	for _, n := range cfg.WordLevels {
		w.Levels = append(w.Levels, sync.OnceValue(func() *engine.Generator {
			return gen.WithWords(words[:min(n, len(words))], cfg.Engine)
		}))
	}
	return w, nil
}

// wordsOf is the list's words made only of the alphabet's letters, each once.
func wordsOf(list, alphabet string) []string {
	seen := map[string]bool{}
	out := []string{}
	for _, w := range strings.Fields(strings.ToLower(list)) {
		if seen[w] || w == "" || strings.Trim(w, alphabet) != "" {
			continue
		}
		seen[w] = true
		out = append(out, w)
	}
	return out
}
