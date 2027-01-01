package sim

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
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
	FocusedWords               // random words containing the current letter
	EverydayWords              // the same, each as often as in everyday text
)

func (w Words) String() string {
	return [...]string{"the app", "random words", "random with focus", "everyday words"}[w]
}

const (
	roundsOfALevel = 4  // of Practice, on the page (web/src/modes/practice.ts)
	maxTimesBack   = 50 // of the words with a mistake: a simulated typist may never get one right
	// of Practice, on the page: the words a round opens with, and how many stand ahead of the typist (web/src/modes/live.ts)
	wordsFirst = 12
	wordsAhead = 8
	// what the page takes for a stumble (web/src/modes/stumble.ts)
	stumbleSlow  = 1.8
	stumbleKnown = 12
)

// App is Learn and Practice as one typist's browser sees them: the app's own
// handlers and settings, over a store in memory.
type App struct {
	h               http.Handler
	t               *trainer.Trainer
	learn, practice int      // the words of a round of each
	open            int      // Learn's open letters
	level           int      // Practice's word level, 1..
	step            int      // Practice's speed goal step
	typed           []string // the words of the last round
	pairs           []string // the slow pairs it brought more of
	sent            int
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
	return &App{h: mux, t: t, learn: cfg.Engine.LearnWords, practice: 100 / cfg.Levels.Gain / roundsOfALevel,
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

// Level is Practice's word level, 1..
func (a *App) Level() int { return a.level }

// Step is Practice's speed goal step, 0..
func (a *App) Step() int { return a.step }

// Round types one Learn round and sends it, as the page does.
func (a *App) Round(t *Typist, from Words, rng *rand.Rand) error {
	candidates := a.t.Words.Gen.Words(a.open)
	if from == RandomWords || from == FocusedWords {
		// Every check must contain the focus letter. Only the focused control also requires it in practice.
		var st learn.Stats
		if err := a.get("/api/learn/stats", &st); err != nil {
			return err
		}
		if from == FocusedWords || slices.ContainsFunc(st.Letters, func(l trainer.Letter) bool { return l.Char == st.Focus && l.Level >= float64(st.Check) }) {
			candidates = slices.DeleteFunc(candidates, func(w string) bool { return !strings.Contains(w, st.Focus) })
		}
	}
	res, err := a.typeRound(t, from, rng, "learn", a.learn, candidates)
	if err != nil {
		return err
	}
	if err := a.post("/api/learn/results", res, &learn.Result{}); err != nil {
		return err
	}
	var st learn.Stats
	if err := a.get("/api/learn/stats", &st); err != nil {
		return err
	}
	a.open = st.Unlocked
	return nil
}

// PracticeRound types one usual Practice round at the word level and sends
// it; then the word level follows the rounds, as on the page.
func (a *App) PracticeRound(t *Typist, from Words, rng *rand.Rand) error {
	res, err := a.typeRound(t, from, rng, "practice", a.practice, a.t.Words.Levels[a.level-1]().Words(len(a.Letters())))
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
	a.level = st.Standing.Level
	return nil
}

// typeRound types a round, from the app's portions of mode or random words
// of cands, and is the result as the page sends it.
func (a *App) typeRound(t *Typist, from Words, rng *rand.Rand, mode string, words int, cands []string) (trainer.Result, error) {
	a.sent++
	var keys []engine.Sample
	switch from {
	case AppWords:
		var err error
		if keys, err = a.portions(t, mode, words); err != nil {
			return trainer.Result{}, err
		}
	case RandomWords, FocusedWords:
		a.typed = pick(cands, words, rng)
		keys = t.Type(strings.Join(a.typed, " "))
	case EverydayWords:
		a.typed = everyday(cands, words, rng)
		keys = t.Type(strings.Join(a.typed, " "))
	}
	// the words with a mistake come back at the end until they are right
	for back, times := mistyped(a.typed, t.Seen(keys)), 0; len(back) > 0 && times < maxTimesBack; times++ {
		again := t.Type(" " + strings.Join(back, " "))
		keys = append(keys, again...)
		back = mistyped(back, t.Seen(again))
	}
	t.Rest()
	keys = t.Seen(keys)
	keys[0].Ms = 0
	res := trainer.Result{ID: fmt.Sprintf("sim-%d", a.sent), Keys: keys, Length: fmt.Sprintf("words-%d", words)}
	res.WPM, res.Accuracy = score(keys)
	return res, nil
}

// portions types the round of the app's portions, asking for more as the page does, until it has its words.
func (a *App) portions(t *Typist, mode string, words int) ([]engine.Sample, error) {
	path := "/api/" + mode + "/portion"
	level := 0
	if mode == "practice" {
		level = a.level
	}
	a.typed, a.pairs = nil, nil
	for len(a.typed) < words {
		got := engine.Portions{}
		if err := a.post(path, trainer.PortionRequest{Start: a.typed == nil, Level: level, Recent: a.typed}, &got); err != nil {
			return nil, err
		}
		if a.typed == nil {
			for _, p := range got.Pairs {
				a.pairs = append(a.pairs, p.Pair)
			}
		}
		a.typed = append(a.typed, slices.Concat(got.Words...)...)
	}
	if mode == "practice" {
		return a.live(t, path, a.typed, words)
	}
	a.typed = a.typed[:words]
	return t.Type(strings.Join(a.typed, " ")), nil
}

// live types a round of Practice as its words come on the page: a few ahead of the typist, and after a stumble one with
// the same letters in place of the next planned one.
func (a *App) live(t *Typist, path string, planned []string, words int) ([]engine.Sample, error) {
	first := min(wordsFirst, words)
	a.typed, planned = slices.Clone(planned[:first]), planned[first:]
	coming := make([]string, words) // the letters each word was chosen for
	var keys []engine.Sample
	for i := range words {
		typed := a.typed[i]
		if i < words-1 {
			typed += " "
		}
		keys = append(keys, t.Type(typed)...)
		at := len(a.typed)
		if at == words {
			continue
		}
		letters := stumble(t.Seen(keys), len([]rune(a.typed[i])))
		if letters != "" && !slices.ContainsFunc(coming[i+1:at], func(c string) bool { return strings.Contains(c, letters) }) {
			got := engine.Portions{}
			req := trainer.PortionRequest{Level: a.level, Recent: slices.Concat(a.typed, planned), With: letters}
			if err := a.post(path, req, &got); err != nil {
				return nil, err
			}
			word := ""
			if len(got.Words) > 0 {
				word = got.Words[0][0]
			} else if p := slices.IndexFunc(planned, func(w string) bool { return len(w) > len(letters) && strings.Contains(w, letters) }); p >= 0 {
				word, planned = planned[p], slices.Delete(planned, p, p+1)
			}
			if word != "" {
				a.typed, coming[at] = append(a.typed, word), letters
				continue
			}
		}
		if at-(i+1) < wordsAhead {
			a.typed, planned = append(a.typed, planned[0]), planned[1:]
		}
	}
	return keys, nil
}

// stumble is the letters the typist stumbled on in the last word of these presses, n letters and a space, "" for none:
// those of its first mistake or, without one, of its slowest press if that one is slow.
func stumble(keys []engine.Sample, n int) string {
	var times []float64
	for _, k := range keys {
		if k.Char != " " && k.Ms > 0 && k.Errors == 0 {
			times = append(times, k.Ms)
		}
	}
	most := math.Inf(1)
	if len(times) >= stumbleKnown {
		slices.Sort(times)
		most = times[len(times)/2] * stumbleSlow
	}
	word := keys[len(keys)-1-n : len(keys)-1]
	at := slices.IndexFunc(word, func(k engine.Sample) bool { return k.Errors > 0 })
	if at == 0 {
		return word[0].Char
	}
	if at < 0 {
		for i, k := range word {
			if i > 0 && k.Ms >= most {
				at, most = i, k.Ms
			}
		}
	}
	if at < 0 {
		return ""
	}
	return word[at-1].Char + word[at].Char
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
