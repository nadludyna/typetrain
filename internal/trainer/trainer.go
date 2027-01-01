// Package trainer is what Learn and Practice share: the words and the
// keyboard, the store, the letter model, the weak spots read from a typist's
// rounds, and the HTTP helpers. Each mode is its own package under
// internal/modes; neither uses the other.
package trainer

import (
	"math/rand"
	"strings"
	"sync"

	"typetrain/data"
	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/layout"
	"typetrain/internal/storage"
)

// Words is the word list and the keyboard, read once at start.
type Words struct {
	Gen    *engine.Generator          // Learn's words, the most common first
	Levels []func() *engine.Generator // Practice's word levels, each built when it is first typed
	Common []string                   // every word, the most common first
	Layout []byte                     // the keyboard layout, as the page gets it
}

type Trainer struct {
	Cfg   config.Config
	Store storage.Store
	Words *Words

	// Write is held around every read-modify-write of a typist's data, so
	// two requests never interleave. Enough for one server process.
	Write sync.Mutex
	gen   sync.Mutex // held while words are picked: the generators are not safe in parallel

	known knownCache
}

func New(cfg config.Config, store storage.Store, words *Words) *Trainer {
	return &Trainer{Cfg: cfg, Store: store, Words: words, known: knownCache{entries: map[knownKey]Known{}}}
}

// LoadWords builds the words and the keyboard from the data built in.
func LoadWords(cfg config.Config, seed int64) (*Words, error) {
	lay, err := layout.Parse(data.Layout)
	if err != nil {
		return nil, err
	}
	words := strings.Fields(string(data.Words))
	gen := engine.NewGenerator(words[:min(cfg.Engine.OrderWords, len(words))], lay.RestingKeys(), rand.New(rand.NewSource(seed)), cfg.Engine).
		WithWords(words[:min(cfg.Engine.CommonWords, len(words))], 0, cfg.Engine)
	w := &Words{Gen: gen, Common: words, Layout: data.Layout}
	known := 0 // the words of the level below
	for _, n := range cfg.WordLevels {
		below := known
		known = min(n, len(words))
		w.Levels = append(w.Levels, sync.OnceValue(func() *engine.Generator {
			return gen.WithWords(words[:min(n, len(words))], below, cfg.Engine)
		}))
	}
	return w, nil
}
