package engine

import (
	"math/rand"
	"slices"
	"strings"
	"testing"
	"unicode/utf8"

	"typetrain/data"
)

func newRng(seed int64) *rand.Rand { return rand.New(rand.NewSource(seed)) }

// realGen is a generator over the 2000 most common words of the app.
func realGen(seed int64) *Generator {
	return NewGenerator(strings.Fields(string(data.Words))[:2000], strings.Split("asdfjkl", ""), newRng(seed), testParams)
}

// play is a whole round, asked for portion by portion.
func (g *Generator) play(r Round, p Params) []string {
	for range p.RoundPortions {
		r.Recent = append(r.Recent, slices.Concat(g.Portions(1, r, p).Words...)...)
	}
	return r.Recent
}

// everything is a round with every letter open and mastered.
func everything(g *Generator) Round { return Round{Open: len(g.Order()), Letters: allMastered()} }

func allMastered() map[string]KeyStat {
	out := map[string]KeyStat{}
	for r := 'a'; r <= 'z'; r++ {
		out[string(r)] = KeyStat{Count: 200, TimeEMA: 100, TimedCount: 200, Held: true}
	}
	return out
}

// typed is the presses of these words, each 200 ms, the last letter of a pair in slow 900 ms.
func typed(words []string, slow ...string) []Sample {
	var out []Sample
	for _, w := range words {
		before := ""
		for _, r := range w {
			k := Sample{Char: string(r), Ms: 200}
			if slices.Contains(slow, before+k.Char) {
				k.Ms = 900
			}
			out, before = append(out, k), k.Char
		}
		out = append(out, Sample{Char: " ", Ms: 200})
	}
	return out
}

// missing is the presses of a word with a mistake on its first letter.
func missing(word string) []Sample {
	out := typed([]string{word})
	out[0].Errors = 1
	return out
}

// slowHands is the hands of a typist slow on these pairs, who typed every word long ago: all of them are rested.
func slowHands(g *Generator, slow ...string) Hands {
	return ReadHands(append(make([][]Sample, testParams.Rounds-1), typed(g.words, slow...)), testParams)
}

// with is those of the words that have the part in them, edges included.
func with(words []string, part string) []string {
	return slices.DeleteFunc(slices.Clone(words), func(w string) bool { return !strings.Contains(edge+w+edge, part) })
}

func TestPortions_OpenLettersOnly(t *testing.T) {
	g := newTestGen(2)
	open := strings.Join(g.Order()[:g.Start()], "")
	hands := ReadHands([][]Sample{missing("water"), typed(testWords, "wh", "om")}, testParams)
	round := g.play(Round{Hands: hands, Retry: []string{"zzz", "people"}}, testParams)
	if len(round) != testParams.RoundWords() {
		t.Fatalf("got %d words, want %d", len(round), testParams.RoundWords())
	}
	for _, w := range round {
		if strings.Trim(w, open) != "" {
			t.Errorf("%q has a letter that is not one of %s", w, open)
		}
	}
}

// A check has one of the three newest letters in every word, none twice, and words long enough to fill the page's lines.
func TestPortions_ACheckIsAboutTheNewestLetters(t *testing.T) {
	g := NewGenerator(strings.Fields(string(data.Words)), strings.Split("saldfe", ""), newRng(1), testParams) // as in the app
	for open := g.Start(); open < len(g.Order()); open++ {
		newest := strings.Join(g.Order()[open-3:open], "")
		seen, letters := map[string]bool{}, 0
		for _, w := range g.play(Round{Open: open, Letters: allMastered(), Focus: g.Order()[open-1], Check: true}, testParams)[:15] {
			if !strings.ContainsAny(w, newest) || len(w) < checkWord || seen[w] {
				t.Errorf("%d letters open: %q in a check about %s", open, w, newest)
			}
			seen[w], letters = true, letters+len(w)
		}
		if letters < 60 {
			t.Errorf("%d letters open: a check of %d letters", open, letters)
		}
	}
}

func TestPortions_ARoundBeginsAndEndsOnShortWords(t *testing.T) {
	g := realGen(1)
	for _, focus := range []string{"", "t", "g", "q"} {
		r := everything(g)
		r.Focus, r.Hands = focus, slowHands(g, "th", "ng", "ea")
		few := len(g.build(r, testParams).short[focus].words) < 8 // half of them are left for the next round
		round := g.play(r, testParams)
		for _, w := range slices.Concat(round[:2], round[len(round)-2:]) {
			if utf8.RuneCountInString(w) > testParams.ShortLetters || !few && !strings.Contains(w, focus) {
				t.Errorf("focus %q: %q at an end of %v", focus, w, round)
			}
		}
	}
}

func TestPortions_LearnLeansOnTheFocus(t *testing.T) {
	g := realGen(5)
	for _, focus := range g.Order() {
		r := everything(g)
		r.Focus = focus
		has := g.build(r, testParams).letters[focus].words
		n := len(with(g.play(r, testParams), focus))
		// the four short words come on top, or do without it when few short ones have it
		if half := len(has) / 2; n < min(testParams.RoundWords()-4, half) || n > half+4 {
			t.Errorf("%s: %d words of the round have it, of %d in the list", focus, n, len(has))
		}
		if got := g.Portions(1, r, testParams).Focus; got != focus {
			t.Errorf("the round says that it leans on %q, not %s", got, focus)
		}
	}
}

func TestPortions_TheSlowPairsLeadTheRound(t *testing.T) {
	g := realGen(3)
	for _, slow := range [][]string{{"gh"}, {"ck"}, {"th", "ng"}} {
		r := everything(g)
		r.Hands = slowHands(g, slow...)
		got := g.Portions(testParams.RoundPortions, r, testParams)
		if len(got.Pairs) != len(slow) {
			t.Fatalf("slow on %v, the round brings more of %v", slow, got.Pairs)
		}
		for _, p := range got.Pairs {
			if !slices.Contains(slow, p.Pair) || p.Cost != 900 || p.Misses {
				t.Errorf("slow on %v, 900 ms: got %v", slow, p)
			}
		}
		for i, words := range got.Words {
			if n := len(with(words, got.Pairs[0].Pair)); n < 2 {
				t.Errorf("portion %d has %d words with %s: %v", i, n, got.Pairs[0].Pair, words)
			}
		}
	}
}

func TestPortions_TheSlowestPairComesFirst(t *testing.T) {
	g := realGen(3)
	r := everything(g)
	for _, slow := range []string{"ea", "ou"} { // about as common
		keys := typed(g.words, "ea", "ou")
		for i := 1; i < len(keys); i++ {
			if keys[i-1].Char+keys[i].Char == slow {
				keys[i].Ms = 1800
			}
		}
		r.Hands = ReadHands(append(make([][]Sample, testParams.Rounds-1), keys), testParams)
		if got := g.Portions(1, r, testParams).Pairs; len(got) != 2 || got[0].Pair != slow {
			t.Errorf("%s is the slowest, and the round names %v", slow, got)
		}
	}
}

func TestPortions_InLearnTheFamiliesHaveTheFocus(t *testing.T) {
	g := realGen(3)
	r := everything(g)
	r.Focus, r.Hands = "a", slowHands(g, "th", "er", "ea", "at", "an")
	for _, f := range g.build(r, testParams).runs {
		if f == nil || !strings.Contains(f.move, "a") {
			t.Errorf("a family without a: %+v", f)
		}
	}
}

func TestPortions_TheTwoFamiliesShareNoPair(t *testing.T) {
	g := realGen(3)
	r := everything(g)
	r.Hands = slowHands(g, "th", "he", "er", "re")
	b := g.build(r, testParams)
	if b.runs[0] == nil || b.runs[1] == nil || b.runs[0].shares(b.runs[1]) {
		t.Fatalf("want two families with no pair in common, got %+v", b.runs)
	}
}

// Nothing is known of a new typist's hands, and an even typist has no slow pair: their rounds have no theme.
func TestPortions_NoThemeWhileNoPairIsSlow(t *testing.T) {
	g := realGen(3)
	for name, hands := range map[string]Hands{"new": ReadHands(nil, testParams), "even": slowHands(g)} {
		r := everything(g)
		r.Hands = hands
		if got := g.Portions(1, r, testParams).Pairs; got == nil || len(got) != 0 {
			t.Errorf("%s: %v, want an empty list and not nil", name, got)
		}
	}
}

// A family of hundreds of words must rest after the ten a round has of it, or every round is about -er.
func TestPortions_AFamilyRests(t *testing.T) {
	g := realGen(4)
	slow := []string{"er", "th", "ng", "ea", "ou"}
	r := everything(g)
	past := append(make([][]Sample, testParams.Rounds-1), typed(g.words, slow...))
	var led []string
	again := 0
	for i := range 20 {
		r.Hands = ReadHands(past, testParams)
		led = append(led, g.build(r, testParams).runs[0].move)
		if i > 0 && led[i] == led[i-1] {
			again++
		}
		past = slices.Insert(past, 0, typed(g.play(r, testParams), slow...))
	}
	if again > 2 {
		t.Errorf("%d rounds of 20 are about the same as the one before: %v", again, led)
	}
}

func moveOf(b *builder, move string) *family {
	return b.families[slices.IndexFunc(b.families, func(f *family) bool { return f.move == move })]
}

// anyone, anything and anywhere are one move with many ends: a round of them reads as one word.
func TestWorth_AFamilyThatBeginsAlikeIsWorthLess(t *testing.T) {
	p := testParams
	p.StartLetters, p.MinWords = 1, 0
	g := NewGenerator(strings.Fields("anya anyb anyc anyd anye bank cano dani fang"), nil, newRng(1), p)
	r := Round{Open: len(g.Order()), Hands: slowHands(g, "an")}
	b := g.build(r, p)
	if n := moveOf(b, "_an").starts; n != 1 {
		t.Errorf("_an has %d beginnings, want 1", n)
	}
	if one, two := b.worth(moveOf(b, "_an"), 1), b.worth(moveOf(b, "_an"), 2); one <= 0 || two <= 0 || two >= one {
		t.Errorf("one beginning is worth %v for one word and %v for two", one, two)
	}
	if got := b.worth(moveOf(b, "_an"), 5); got != 0 {
		t.Errorf("one beginning for five words is no theme: worth %v, want 0", got)
	}
}

// of is the ninth word of English and comes once in a round, so it is no reason to fill the rest with proof and roof.
func TestWorth_OneCommonWordMakesNoTheme(t *testing.T) {
	g := realGen(3)
	r := everything(g)
	r.Hands = slowHands(g, "of", "ea")
	if got := g.build(r, testParams).runs[0]; strings.Contains(got.move, "of") {
		t.Errorf("the round is about %s", got.move)
	}
}

// The first word level has one word with z: a round with it every time would say crazy more often than the.
func TestPortions_ALetterWithTiredWordsWaits(t *testing.T) {
	g := newTestGen(3)
	r := everything(g)
	r.Letters["k"], r.Letters["w"] = KeyStat{}, KeyStat{Count: 5, TimeEMA: 500, TimedCount: 5}
	if got := g.build(r, testParams).behind; got[0] != "k" {
		t.Fatalf("k is the furthest from the goal, and the turns go %v", got)
	}
	r.Hands = ReadHands([][]Sample{typed(with(g.words, "k"))}, testParams)
	if got := g.build(r, testParams).behind; got[0] != "w" {
		t.Errorf("every word with k was just typed, and the turns go %v", got)
	}
}

// The words of a round are all different, and no two are forms of one, as long as the list has enough of them.
func TestPortions_NoWordTwiceInARound(t *testing.T) {
	g := realGen(3)
	for range 30 {
		r := everything(g)
		r.Hands = slowHands(g, "th", "ng")
		forms := map[string]string{}
		for _, w := range g.play(r, testParams) {
			form := head(strings.TrimSuffix(w, "s"), 4)
			if was, ok := forms[form]; ok {
				t.Fatalf("%s after %s", w, was)
			}
			forms[form] = w
		}
	}
}

func TestPortions_NoWordTwiceInARow(t *testing.T) {
	p := testParams
	p.StartLetters, p.MinWords = 2, 0
	for _, list := range []string{"ab ba", "ab ba aab", "ab abs ba bas"} {
		g := NewGenerator(strings.Fields(list), nil, newRng(1), p)
		var stream []string
		for range 100 {
			r := Round{Open: len(g.Order()), Focus: "a", Recent: stream, Retry: stream[max(0, len(stream)-1):]}
			stream = append(stream, g.Portions(1, r, p).Words[0]...)
		}
		for i := 1; i < len(stream); i++ {
			if stream[i] == stream[i-1] {
				t.Fatalf("%s: %q twice in a row at %d", list, stream[i], i)
			}
		}
	}
}

func TestPortions_MissedWordsComeBack(t *testing.T) {
	g := newTestGen(6)
	r := everything(g)
	r.Recent, r.Retry = []string{"water", "people", "this"}, []string{"water"}
	if words := g.Portions(1, r, testParams).Words[0]; !slices.Contains(words, "water") {
		t.Errorf("water was just missed, and is not in %v", words)
	}
	r = everything(g)
	r.Hands = ReadHands([][]Sample{missing("people")}, testParams)
	if round := g.play(r, testParams); !slices.Contains(round, "people") {
		t.Errorf("people was missed in the last round, and is not in %v", round)
	}
}

// A rare word missed at a high word level would come back for ever, and be of no use.
func TestPortions_ARareMissedWordDoesNotComeBack(t *testing.T) {
	p := testParams
	p.CommonWords = slices.Index(testWords, "people") - 5
	b := newTestGen(6).build(Round{Open: 26, Hands: ReadHands([][]Sample{missing("people"), missing("water")}, p)}, p)
	if len(b.missed) != 0 {
		t.Errorf("past the %d most common words, and coming back: %v", p.CommonWords, b.missed)
	}
}

func TestPortions_LettersBehindTakeTurns(t *testing.T) {
	g := realGen(6)
	r := everything(g)
	r.Letters["w"], r.Letters["k"], r.Letters["v"] = KeyStat{}, KeyStat{}, KeyStat{}
	round := g.play(r, testParams)
	for _, c := range []string{"w", "k", "v"} {
		if n := len(with(round, c)); n < 3 {
			t.Errorf("%s lags behind and is in %d words of %v", c, n, round)
		}
	}
	r.Letters["k"] = KeyStat{Count: 5, TimeEMA: 500, TimedCount: 5}
	if got := g.build(r, testParams).behind; !slices.Equal(got[2:], []string{"k"}) {
		t.Errorf("k is the nearest to the goal, and its turn comes %v", got)
	}
}

func TestPortions_ASprintHasOwnedWordsOnly(t *testing.T) {
	g := newTestGen(3)
	r := everything(g)
	r.Hands, r.Sprint = slowHands(g, "wh"), map[string]bool{}
	for _, w := range testWords[60 : 60+testParams.MinWords] {
		r.Sprint[w] = true
	}
	for range 25 { // past the end of the words it has
		for _, w := range g.Portions(1, r, testParams).Words[0] {
			if !r.Sprint[w] {
				t.Fatalf("%s is not owned", w)
			}
			if lately := r.Recent[max(0, len(r.Recent)-testParams.MinWords/2):]; slices.Contains(lately, w) {
				t.Fatalf("%s again, after %v", w, lately)
			}
			r.Recent = append(r.Recent, w)
		}
	}
	if got := g.Portions(1, r, testParams).Pairs; len(got) != 0 {
		t.Errorf("a sprint trains no pair, got %v", got)
	}
}

func TestPortions_ASprintOfAFewOwnedWordsAddsTheMostCommon(t *testing.T) {
	g := newTestGen(3)
	r := everything(g)
	r.Sprint = map[string]bool{"kind": true, "hand": true}
	common := g.words[:testParams.MinWords-2]
	for range 10 {
		for _, w := range g.play(r, testParams) {
			if !r.Sprint[w] && !slices.Contains(common, w) {
				t.Fatalf("%s is neither owned nor one of the %d most common", w, len(common))
			}
		}
	}
}

func TestRested(t *testing.T) {
	before := 0.0
	for ago := 1; ago <= testParams.Rounds; ago++ {
		r := testParams.rested(ago)
		if r <= before || r > 1 {
			t.Fatalf("%d rounds ago: %v after %v", ago, r, before)
		}
		before = r
	}
	if before != 1 {
		t.Errorf("a word last typed %d rounds ago is rested, got %v", testParams.Rounds, before)
	}
}

func TestMovesOf(t *testing.T) {
	for w, want := range map[string]string{"the": "_th the he_", "is": "_is is_", "żółw": "_żó żół ółw łw_"} {
		if got := strings.Join(slices.Collect(movesOf(w)), " "); got != want {
			t.Errorf("%s: %s, want %s", w, got, want)
		}
	}
}

func TestDraw(t *testing.T) {
	for r, want := range map[float64]int{0: 1, 0.24: 1, 0.26: 3, 0.99: 3, 1: 3} {
		if got := draw([]float64{0, 1, 0, 3, 0}, r); got != want {
			t.Errorf("draw at %v: %d, want %d", r, got, want)
		}
	}
	if got := draw([]float64{0, 0}, 0.5); got != -1 {
		t.Errorf("nothing has weight: %d, want -1", got)
	}
	n := map[int]int{}
	rng := newRng(1)
	for range 4000 {
		n[draw([]float64{1, 3}, rng.Float64())]++
	}
	if n[0] < 900 || n[0] > 1100 {
		t.Errorf("weights 1 and 3: %v", n)
	}
}

func TestNewGenerator_MinWordLetters(t *testing.T) {
	words := strings.Fields("a i as is sa si ass")
	p := testParams
	p.StartLetters, p.MinWords = 1, 0
	g := NewGenerator(words, nil, newRng(1), p)
	for _, w := range g.Words(len(g.Order())) {
		if len(w) < p.MinWordLetters {
			t.Fatalf("short word %q in %v", w, g.Words(len(g.Order())))
		}
	}
	p.MinWordLetters = 0
	if g = NewGenerator(words, nil, newRng(1), p); len(g.Words(len(g.Order()))) != len(words) {
		t.Fatalf("MinWordLetters 0 must keep every word: %v", g.Words(len(g.Order())))
	}
}

func TestPortions_AListOfOneWord(t *testing.T) {
	p := testParams
	p.StartLetters, p.MinWords = 1, 0
	g := NewGenerator([]string{"aaa"}, nil, newRng(1), p)
	r := Round{Open: 1, Focus: "a", Recent: []string{"aaa"}, Retry: []string{"aaa"}}
	if words := g.Portions(1, r, p).Words[0]; len(words) != portionWords {
		t.Fatalf("got %v", words)
	}
}

// "th 205 ms, slow" on a key whose letter takes 200 is noise.
func TestPortions_APairHardlySlowerThanUsualIsNotNamed(t *testing.T) {
	g := realGen(3)
	keys := typed(g.words)
	for i := 1; i < len(keys); i++ {
		if keys[i-1].Char == "t" && keys[i].Char == "h" {
			keys[i].Ms = 210
		}
	}
	r := everything(g)
	r.Hands = ReadHands(append(make([][]Sample, testParams.Rounds-1), keys), testParams)
	if b := g.build(r, testParams); b.runs[0] == nil {
		t.Fatal("want the words of th all the same")
	}
	if got := g.Portions(1, r, testParams).Pairs; len(got) != 0 {
		t.Errorf("named as slow: %v", got)
	}
}

func TestPortions_EveryWordOfADrillHasTheLetter(t *testing.T) {
	g := newTestGen(1)
	r := Round{Open: len(g.Order()), Focus: "k", Drill: true}
	last := ""
	for range 8 {
		for _, w := range g.Portions(1, r, accParams()).Words[0] {
			if !strings.Contains(w, "k") {
				t.Fatalf("%q has no k", w)
			}
			if w == last {
				t.Fatalf("%q twice in a row", w)
			}
			last, r.Recent = w, append(r.Recent, w)
		}
	}
}
