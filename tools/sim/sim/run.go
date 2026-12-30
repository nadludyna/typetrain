package sim

import (
	"cmp"
	"math/rand"
	"slices"
	"strings"

	"typetrain/internal/config"
)

// Kind is a kind of typist the tables are told for.
type Kind struct {
	Name string
	P    Params
}

// Kinds is a beginner and a middle typist, who learn as they type, and a
// fast one who no longer gets better.
func Kinds(p Params) []Kind {
	kind := func(errMin, errMax, timeMin, timeMax, learn float64) Params {
		q := p
		q.ErrMin, q.ErrMax, q.TimeMin, q.TimeMax = errMin, errMax, timeMin, timeMax
		q.LearnRate, q.PairRate = learn, learn
		return q
	}
	return []Kind{
		{"beginner", p},
		{"middle", kind(0.04, 0.08, 250, 450, p.LearnRate)},
		{"fast, steady", kind(0.02, 0.04, 120, 250, 0)},
	}
}

// Learners is three kinds who learn, with real hands: a beginner, a middle
// typist and a quick one.
func Learners(p Params) []Kind {
	kinds := Kinds(p)[:2]
	quick := p
	quick.ErrMin, quick.ErrMax, quick.TimeMin, quick.TimeMax, quick.TimeFloor = 0.02, 0.06, 150, 260, 110
	kinds = append(kinds, Kind{"quick", quick})
	for i := range kinds {
		kinds[i].P = kinds[i].P.Hands()
	}
	return kinds
}

// Unlock is how many Learn rounds a typist needed to open half the letters
// and all of them, the checks aside; 0 for one not reached in MaxRounds.
type Unlock struct {
	Half, All int
	Checks    int // the checks on the way, those lost too
	Variety
}

// Variety is how much of the text is new to the typist.
type Variety struct {
	Again     float64 // the share of a round's words that the round before it had
	Different int     // different words in the first VarietyRounds rounds
}

// reader counts the variety of a typist's rounds.
type reader struct {
	last       map[string]bool // the words of the round before
	seen       map[string]bool // of all rounds so far
	again, all int
}

func (r *reader) read(words []string) {
	now := map[string]bool{}
	for _, w := range words {
		if r.last[w] {
			r.again++
		}
		now[w], r.seen[w] = true, true
	}
	r.all, r.last = r.all+len(words), now
}

func (r *reader) variety() Variety {
	return Variety{Again: float64(r.again) / float64(max(r.all, 1)), Different: len(r.seen)}
}

// RunUnlock types Learn rounds until every letter is open.
func RunUnlock(cfg config.Config, p Params, seed int64, from Words) (Unlock, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return Unlock{}, err
	}
	n, out, text := len(app.Letters()), Unlock{}, reader{seen: map[string]bool{}}
	r := 0
	for r+out.Checks < p.MaxRounds && out.All == 0 {
		if app.Checking() {
			out.Checks++
		} else {
			r++
		}
		if err := app.Round(t, from, rng); err != nil {
			return out, err
		}
		if r+out.Checks <= p.VarietyRounds {
			text.read(app.Typed())
			out.Variety = text.variety()
		}
		if out.Half == 0 && app.Open() >= (n+1)/2 {
			out.Half = r
		}
		if app.Open() == n {
			out.All = r
		}
	}
	return out, nil
}

// Control is the control group of one typist: ControlLetters weak letters
// whose mistakes the trainer never sees, and as many equally weak letters
// next to them in the order that it does see. Both are measured after
// LearnRounds rounds, the checks between them aside.
type Control struct {
	Seen, Hidden float64 // mean share of mistakes of each group then
	Others       float64 // of the other letters then
}

func RunControl(cfg config.Config, p Params, seed int64, from Words) (Control, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return Control{}, err
	}
	letters := app.Letters()
	seen, hidden := controlPairs(letters, app.Open(), p.ControlLetters, rng)
	for i := range seen {
		t.Weaken(seen[i], p.ControlErr, 0, false)
		t.Weaken(hidden[i], p.ControlErr, 0, true)
	}
	out := Control{}
	for r := 0; r < p.LearnRounds; {
		if !app.Checking() {
			r++
		}
		if err := app.Round(t, from, rng); err != nil {
			return out, err
		}
	}
	out.Seen, out.Hidden, out.Others = mean(t.Err, seen), mean(t.Err, hidden), mean(t.Err, others(letters, seen, hidden))
	return out, nil
}

// Speed is where PracticeRounds rounds of Practice leave a typist.
type Speed struct {
	First int     // rounds until the speed goal first steps up; 0 for never
	Step  int     // the speed goal step then, 0..
	Level int     // the word level then, 1..
	WPM   float64 // the typist's own speed then, from the mean time per letter
}

// RunSpeed types Practice rounds from the first one, every letter open.
func RunSpeed(cfg config.Config, p Params, seed int64, from Words) (Speed, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return Speed{}, err
	}
	out := Speed{}
	for r := 1; r <= p.PracticeRounds; r++ {
		if err := app.PracticeRound(t, from, rng); err != nil {
			return out, err
		}
		if out.First == 0 && app.Step() > 0 {
			out.First = r
		}
	}
	out.Step, out.Level = app.Step(), app.Level()
	out.WPM = 12000 / mean(t.Ms, app.Letters())
	return out, nil
}

// Everyday is the typist's speed in everyday text before Practice and after
// each of EverydayLetters: letters, not rounds, as a round of long words
// teaches more and takes longer.
type Everyday struct {
	WPM []float64
	Variety
}

// RunEveryday types Practice rounds until the last of EverydayLetters.
func RunEveryday(cfg config.Config, p Params, seed int64, from Words) (Everyday, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return Everyday{}, err
	}
	out, text := Everyday{WPM: []float64{t.Everyday(app.Corpus())}}, reader{seen: map[string]bool{}}
	for r := 1; len(out.WPM) <= len(p.EverydayLetters); r++ {
		if err := app.PracticeRound(t, from, rng); err != nil {
			return out, err
		}
		if t.Typed() >= p.EverydayLetters[len(out.WPM)-1] {
			out.WPM = append(out.WPM, t.Everyday(app.Corpus()))
		}
		if r <= p.VarietyRounds {
			text.read(app.Typed())
			out.Variety = text.variety()
		}
	}
	return out, nil
}

// SpeedControl is the control group of Practice: ControlLetters slow
// letters whose presses the trainer gets at the round's mean time, and as
// many equally slow letters next to them that it sees as they are; the time
// per press of each group after ControlRounds rounds.
type SpeedControl struct {
	Seen, Hidden, Others float64
}

func RunSpeedControl(cfg config.Config, p Params, seed int64, from Words) (SpeedControl, error) {
	app, t, rng, err := start(cfg, p, seed)
	if err != nil {
		return SpeedControl{}, err
	}
	letters := app.Letters()
	seen, hidden := controlPairs(letters, 0, p.ControlLetters, rng)
	for i := range seen {
		t.Weaken(seen[i], t.Err(seen[i]), p.ControlMs, false)
		t.Weaken(hidden[i], t.Err(hidden[i]), p.ControlMs, true)
	}
	for range p.ControlRounds {
		if err := app.PracticeRound(t, from, rng); err != nil {
			return SpeedControl{}, err
		}
	}
	return SpeedControl{Seen: mean(t.Ms, seen), Hidden: mean(t.Ms, hidden), Others: mean(t.Ms, others(letters, seen, hidden))}, nil
}

func others(letters []string, groups ...[]string) []string {
	in := map[string]bool{}
	for _, g := range groups {
		for _, c := range g {
			in[c] = true
		}
	}
	var out []string
	for _, c := range letters {
		if !in[c] {
			out = append(out, c)
		}
	}
	return out
}

func start(cfg config.Config, p Params, seed int64) (*App, *Typist, *rand.Rand, error) {
	app, err := NewApp(cfg, seed)
	if err != nil {
		return nil, nil, nil, err
	}
	return app, NewTypist(app.Letters(), p, rand.New(rand.NewSource(seed))), rand.New(rand.NewSource(seed + 1)), nil
}

// controlPairs draws n pairs of letters next to each other in the order,
// among those not open at the start, so each pair opens at about the same
// time. A coin decides which one of a pair is hidden, so neither group is the
// more common one on the whole.
func controlPairs(letters []string, open, n int, rng *rand.Rand) (seen, hidden []string) {
	var firsts []int
	for i := open; i+1 < len(letters); i += 2 {
		firsts = append(firsts, i)
	}
	rng.Shuffle(len(firsts), func(i, j int) { firsts[i], firsts[j] = firsts[j], firsts[i] })
	for _, i := range firsts[:min(n, len(firsts))] {
		a, b := letters[i], letters[i+1]
		if rng.Intn(2) == 0 {
			a, b = b, a
		}
		seen, hidden = append(seen, a), append(hidden, b)
	}
	return seen, hidden
}

func mean(of func(string) float64, letters []string) float64 {
	if len(letters) == 0 {
		return 0
	}
	sum := 0.0
	for _, c := range letters {
		sum += of(c)
	}
	return sum / float64(len(letters))
}

// commonPairs is the n pairs of letters most common inside the words, the
// most common first.
func commonPairs(words []string, n int) []string {
	count := map[string]int{}
	for _, w := range words {
		r := []rune(w)
		for i := 1; i < len(r); i++ {
			count[string(r[i-1:i+1])]++
		}
	}
	pairs := make([]string, 0, len(count))
	for pr := range count {
		pairs = append(pairs, pr)
	}
	slices.SortFunc(pairs, func(a, b string) int { return cmp.Or(count[b]-count[a], strings.Compare(a, b)) })
	return pairs[:min(n, len(pairs))]
}
