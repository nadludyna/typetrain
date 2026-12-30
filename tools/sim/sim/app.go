package sim

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"

	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/modes/learn"
	"typetrain/internal/modes/practice"
	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

// Words is where a round's words come from.
type Words int

const (
	AppWords      Words = iota // the app's portions, built from what it knows of the typist
	RandomWords                // words of the open letters or the word level, drawn at random
	EverydayWords              // the same, each as often as in everyday text
)

func (w Words) String() string { return [...]string{"the app", "random words", "everyday words"}[w] }

// App is Learn and Practice as one typist's browser sees them: the app's own
// handlers and settings, over a store in memory.
type App struct {
	h     http.Handler
	t     *trainer.Trainer
	words int      // a round's words
	open  int      // Learn's open letters
	level int      // Practice's word level, 1..
	step  int      // Practice's speed goal step
	typed []string // the words of the last round
	pairs []string // the slow pairs it brought more of
	sent  int
	check learn.Check // the round that opens the next letter
}

func NewApp(cfg config.Config, seed int64) (*App, error) {
	words, err := trainer.LoadWords(cfg, seed)
	if err != nil {
		return nil, err
	}
	// a simulated typist sends hundreds of rounds a second, far past what the
	// limits allow a person: they guard the server, not the trainer
	cfg.Limits = config.Limits{}
	t := trainer.New(cfg, storage.NewMemoryStore(), words)
	mux := http.NewServeMux()
	learn.Register(mux, t)
	practice.Register(mux, t)
	return &App{h: mux, t: t, words: cfg.Engine.RoundWords(),
		open: words.Gen.Clamp(0), level: cfg.Levels.LevelStart}, nil
}

// Typed is the words of the last round.
func (a *App) Typed() []string { return a.typed }

// SlowPairs is the slow pairs the last round of the app's words brought more of.
func (a *App) SlowPairs() []string { return a.pairs }

// Corpus is every word, the most common first.
func (a *App) Corpus() []string { return a.t.Words.Common }

// Letters is every letter in the order Learn opens them.
func (a *App) Letters() []string { return a.t.Words.Gen.Order() }

// Open is how many letters Learn has open.
func (a *App) Open() int { return a.open }

// Checking is whether the next Learn round is a check, which opens a letter.
func (a *App) Checking() bool { return a.check.Ready }

// Level is Practice's word level, 1..
func (a *App) Level() int { return a.level }

// Step is Practice's speed goal step, 0..
func (a *App) Step() int { return a.step }

// Round types one Learn round and sends it, as the page does, but for one thing: it types on to the round's last word
// when its letters are mastered before.
func (a *App) Round(t *Typist, from Words, rng *rand.Rand) error {
	if a.check.Ready {
		usual := a.words
		a.words = a.check.Words
		defer func() { a.words = usual }()
	}
	res, err := a.typeRound(t, from, rng, "learn", a.t.Words.Gen.Words(a.open))
	if err != nil {
		return err
	}
	if a.check.Ready {
		res.Kind, res.Struck = storage.KindCheck, lost(a.check, res)
	}
	if err := a.post("/api/learn/results", res, &learn.Result{}); err != nil {
		return err
	}
	var st learn.Stats
	if err := a.get("/api/learn/stats", &st); err != nil {
		return err
	}
	a.open, a.check = st.Unlocked, st.Check
	return nil
}

// lost is whether a check typed to its end has used up its lives or was slower than its caret.
func lost(c learn.Check, res trainer.Result) bool {
	misses := 0
	for _, k := range res.Keys {
		if k.Errors > 0 {
			misses++
		}
	}
	return misses >= c.Lives || res.WPM < c.WPM
}

// PracticeRound types one usual Practice round at the word level and sends
// it; then the word level follows the rounds, as on the page.
func (a *App) PracticeRound(t *Typist, from Words, rng *rand.Rand) error {
	res, err := a.typeRound(t, from, rng, "practice", a.t.Words.Levels[a.level-1]().Words(len(a.Letters())))
	if err != nil {
		return err
	}
	res.Level = a.level
	if err := a.post("/api/practice/results", res, &practice.Result{}); err != nil {
		return err
	}
	var st practice.Stats
	if err := a.get("/api/practice/stats", &st); err != nil {
		return err
	}
	a.step = st.Step
	if st.Standing.Moved != 0 {
		a.level = st.Standing.Level
	}
	return nil
}

// typeRound types a round, from the app's portions of mode or random words
// of cands, and is the result as the page sends it.
func (a *App) typeRound(t *Typist, from Words, rng *rand.Rand, mode string, cands []string) (trainer.Result, error) {
	a.sent++
	var keys []engine.Sample
	switch from {
	case AppWords:
		var err error
		if keys, err = a.portions(t, mode); err != nil {
			return trainer.Result{}, err
		}
	case RandomWords:
		a.typed = pick(cands, a.words, rng)
		keys = t.Type(strings.Join(a.typed, " "))
	case EverydayWords:
		a.typed = everyday(cands, a.words, rng)
		keys = t.Type(strings.Join(a.typed, " "))
	}
	t.Rest()
	keys = t.Seen(keys)
	keys[0].Ms = 0
	res := trainer.Result{ID: fmt.Sprintf("sim-%d", a.sent), Keys: keys, Length: fmt.Sprintf("words-%d", a.words)}
	res.WPM, res.Accuracy = score(keys)
	return res, nil
}

// portions types the app's portions, asking for the next one after each typed,
// with the words typed with a mistake, until the round has its words: as the
// first answer has most of them, that is once.
func (a *App) portions(t *Typist, mode string) ([]engine.Sample, error) {
	path := "/api/" + mode + "/portion"
	level, kind := 0, ""
	if mode == "practice" {
		level = a.level
	} else if a.check.Ready {
		kind = storage.KindCheck
	}
	var got engine.Portions
	if err := a.post(path, trainer.PortionRequest{Start: true, Level: level, Kind: kind}, &got); err != nil {
		return nil, err
	}
	a.pairs = nil
	for _, p := range got.Pairs {
		a.pairs = append(a.pairs, p.Pair)
	}
	portions := got.Words
	loaded := slices.Concat(portions...)
	if kind != "" { // a check is typed to its last word and no further: its lives and its speed are for so many
		loaded = loaded[:min(len(loaded), a.words)]
		portions = [][]string{loaded}
	}
	var keys []engine.Sample
	for i := 0; i < len(portions); i++ {
		text := strings.Join(portions[i], " ")
		if i > 0 {
			text = " " + text
		}
		typed := t.Type(text)
		keys = append(keys, typed...)
		if len(loaded) >= a.words {
			continue
		}
		req := trainer.PortionRequest{Level: level, Kind: kind, Recent: loaded, Retry: mistyped(portions[i], t.Seen(typed))}
		got = engine.Portions{}
		if err := a.post(path, req, &got); err != nil {
			return nil, err
		}
		portions = append(portions, got.Words...)
		loaded = append(loaded, slices.Concat(got.Words...)...)
	}
	a.typed = loaded
	return keys, nil
}

func (a *App) post(path string, in, out any) error {
	body, err := json.Marshal(in)
	if err != nil {
		return err
	}
	return a.do(httptest.NewRequest(http.MethodPost, path, bytes.NewReader(body)), out)
}

func (a *App) get(path string, out any) error {
	return a.do(httptest.NewRequest(http.MethodGet, path, nil), out)
}

func (a *App) do(r *http.Request, out any) error {
	w := httptest.NewRecorder()
	a.h.ServeHTTP(w, r)
	if w.Code != http.StatusOK {
		body, _ := io.ReadAll(w.Body)
		return fmt.Errorf("%s %s: %d %s", r.Method, r.URL.Path, w.Code, strings.TrimSpace(string(body)))
	}
	return json.Unmarshal(w.Body.Bytes(), out)
}

// mistyped is the words with a mistake in their presses; the presses may
// start with the space before the first word.
func mistyped(words []string, presses []engine.Sample) []string {
	if len(presses) > 0 && presses[0].Char == " " {
		presses = presses[1:]
	}
	var out []string
	i := 0
	for _, w := range words {
		n := len([]rune(w))
		for _, s := range presses[min(i, len(presses)):min(i+n, len(presses))] {
			if s.Errors > 0 {
				out = append(out, w)
				break
			}
		}
		i += n + 1
	}
	return out
}

// score is the round's speed in words per minute and its accuracy in %.
func score(keys []engine.Sample) (wpm, accuracy float64) {
	ms, clean := 0.0, 0
	for _, k := range keys {
		ms += k.Ms
		if k.Errors == 0 {
			clean++
		}
	}
	if ms > 0 {
		wpm = min(float64(clean)/5/(ms/60000), 400)
	}
	return wpm, 100 * float64(clean) / float64(len(keys))
}

// often is how often a word comes in everyday text, by its place among the most common, 0 for the first: Zipf's law, as
// Mandelbrot fitted it to English.
func often(place int) float64 { return 1 / (float64(place) + 2.7) }

// everyday is n words of cands, the most common first, each drawn as often as it comes in everyday text.
func everyday(cands []string, n int, rng *rand.Rand) []string {
	sum := 0.0
	for r := range cands {
		sum += often(r)
	}
	out := make([]string, 0, n)
	for len(out) < n {
		at := rng.Float64() * sum
		for r, w := range cands {
			if at -= often(r); at <= 0 {
				out = append(out, w)
				break
			}
		}
	}
	return out
}

// pick is n words drawn at random, never the same one twice in a row.
func pick(cands []string, n int, rng *rand.Rand) []string {
	out := make([]string, 0, n)
	for len(out) < n {
		w := cands[rng.Intn(len(cands))]
		if len(out) > 0 && w == out[len(out)-1] && len(cands) > 1 {
			continue
		}
		out = append(out, w)
	}
	return out
}
