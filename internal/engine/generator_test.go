package engine

import (
	"math/rand"
	"slices"
	"strings"
	"testing"
)

var testWords = strings.Fields(`the to and a in is it you that he was for on are as with
at be this have from or one had by not but what all were we when your can said there
use an each which she do how their if will up other about out many then them these so
some her would make like him into time has look two more write go see number no way
could people my than first water been call who oil its now find long down day did get
come made may part over new sound take only little work know place year live me back
give most very after thing our just name good sentence man think say great where help
through much before line right too mean old any same tell boy follow came want show
also around form three small set put end does another well large must big even such
because turn here why ask went men read need land different home us move try kind hand`)

func newTestGen(seed int64) *Generator {
	return NewGenerator(testWords, nil, rand.New(rand.NewSource(seed)), testParams)
}

func TestLetterOrder_MostFrequentFirst(t *testing.T) {
	order := letterOrder([]string{"eee", "ee", "ta", "t"}, nil)
	if strings.Join(order, "") != "eta" {
		t.Fatalf("got %v, want e t a", order)
	}
}

func TestLetterOrder_HomeLettersFirst(t *testing.T) {
	words := []string{"eee", "eee", "ttt", "a", "ss"}
	if got := strings.Join(letterOrder(words, map[string]bool{"a": true, "s": true}), ""); got != "saet" {
		t.Errorf("got %s, want s a (home, by frequency), then e t", got)
	}
	if got := strings.Join(letterOrder(words, nil), ""); got != "etsa" {
		t.Errorf("no home: got %s, want e t s a", got)
	}
}

func TestSetHome_FirstLessonStillHasEnoughWords(t *testing.T) {
	g := newTestGen(1)
	plain := strings.Join(g.Order(), "")
	g.SetHome([]string{"a", "s", "d", "f", "j", "k", "l"}, testParams)
	if g.Order()[0] != "a" {
		t.Errorf("order starts with %q, want the home letter a", g.Order()[0])
	}
	if n := len(g.eligible(g.Start())); n < testParams.MinWords {
		t.Errorf("first lesson has only %d words", n)
	}
	g.SetHome(nil, testParams)
	if got := strings.Join(g.Order(), ""); got != plain {
		t.Errorf("no home letters: order %s, want the plain %s", got, plain)
	}
}

func TestFirstLesson_HasEnoughRealWords(t *testing.T) {
	g := newTestGen(1)
	if g.Start() < testParams.StartLetters {
		t.Fatalf("start = %d, below StartLetters", g.Start())
	}
	if n := len(g.eligible(g.Start())); n < testParams.MinWords {
		t.Fatalf("first lesson has only %d words", n)
	}
}

func TestPortion_MultiByteLetters(t *testing.T) {
	for name, words := range map[string][]string{
		"polish":    strings.Fields("się że jest już tak nie mnie coś będzie wiem pan może są tylko ją ta za na"),
		"ukrainian": strings.Fields("я не що на це ти так у і з а ми все тебе він як за ви до мене їх її"),
		"russian":   strings.Fields("я не что в и ты это на с он мы как вы да все мне у нет меня так но"),
	} {
		p := testParams
		p.StartLetters, p.MinWords = 4, 3
		g := NewGenerator(words, nil, rand.New(rand.NewSource(7)), p)
		for _, c := range g.Order() {
			if n := len([]rune(c)); n != 1 {
				t.Fatalf("%s: %q is %d letters, want 1", name, c, n)
			}
		}
		open := strings.Join(g.Order()[:g.Start()], "")
		for _, w := range g.play(Round{}, p) {
			for _, r := range w {
				if !strings.ContainsRune(open, r) {
					t.Fatalf("%s: locked letter %q in %q", name, r, w)
				}
			}
		}
		if all := g.play(Round{Open: len(g.Order())}, p); len(all) != p.RoundPortions*portionWords {
			t.Fatalf("%s: got %q", name, all)
		}
	}
}

func TestLetterRune(t *testing.T) {
	for in, want := range map[string]rune{"e": 'e', "ą": 'ą', "ж": 'ж', "ї": 'ї'} {
		if got := letterRune(in); got != want {
			t.Errorf("letterRune(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestWithWords_ALevelDrawsOnlyItsWords(t *testing.T) {
	g := newTestGen(1)
	level := g.WithWords([]string{"then", "the", "a", "when", "the"}, 0, testParams)
	if len(level.words) != 4 || len(g.words) == 4 {
		t.Fatalf("level size %d (want then, the, when, the: no 1-letter word), base %d", len(level.words), len(g.words))
	}
	all := len(g.Order())
	seen := map[string]bool{}
	for i := 0; i < 20; i++ {
		for _, w := range level.play(Round{Open: all}, testParams) {
			seen[w] = true
		}
	}
	for w := range seen {
		if w != "then" && w != "the" && w != "when" {
			t.Errorf("a word from outside the level: %q", w)
		}
	}
	if !slices.Equal(level.Order(), g.Order()) {
		t.Error("the letter order changed")
	}
}

func TestSetHome_MostCommonOtherLetterClosesTheFirstLesson(t *testing.T) {
	words := []string{"eee", "eee", "ttt", "aaaa", "sss", "dd", "ff"}
	g := NewGenerator(words, nil, newRng(1), testParams)
	p := testParams
	p.StartLetters, p.MinWords = 3, 0
	g.SetHome([]string{"a", "s", "d", "f"}, p)
	if got := strings.Join(g.Order(), ""); got != "asedft" {
		t.Errorf("got %s, want a s (home), e (most common other), then d f, then t", got)
	}
	p.StartLetters = 5
	g.SetHome([]string{"a", "s", "d", "f"}, p)
	if got := strings.Join(g.Order(), ""); got != "asdfet" {
		t.Errorf("a first lesson past the home letters: got %s, want the plain asdfet", got)
	}
}

// A letter with hardly any words would fill every round with the same two, so it waits.
func TestSetHome_ALetterOpensOnceItHasWords(t *testing.T) {
	g := realGen(1)
	open := g.Start()
	if first := len(g.eligible(open)); first < testParams.MinWords {
		t.Errorf("the first lesson has %d words, want %d", first, testParams.MinWords)
	}
	with := func(n int, c string) (count int) {
		for _, w := range g.words {
			if strings.Contains(w, c) && strings.Trim(w, strings.Join(g.Order()[:n], "")+c) == "" {
				count++
			}
		}
		return count
	}
	for n := open; n < len(g.Order()); n++ {
		if c := g.Order()[n]; with(n, c) < testParams.MinWords {
			for _, later := range g.Order()[n+1:] {
				if with(n, later) >= testParams.MinWords {
					t.Errorf("%s opens with %d words, and %s has %d", c, with(n, c), later, with(n, later))
				}
			}
		}
	}
}

// With fewer words than the rounds of a letter take they would be the same again and again.
func TestSetHome_EachLetterOfTheFirstLessonHasWords(t *testing.T) {
	p := testParams
	p.LetterWords = 20
	g := realGen(1)
	g.SetHome(strings.Split("asdfjkl", ""), p)
	count := func(open int, c string) (n int) {
		for _, w := range g.eligible(open) {
			if strings.Contains(w, c) {
				n++
			}
		}
		return n
	}
	fewest := func(open int) int {
		n := len(g.words)
		for _, c := range g.Order()[:open] {
			n = min(n, count(open, c))
		}
		return n
	}
	if n := fewest(g.Start()); n < p.LetterWords {
		t.Errorf("a letter of the first lesson has %d words, want %d", n, p.LetterWords)
	}
	if g.Start() > p.StartLetters && fewest(g.Start()-1) >= p.LetterWords {
		t.Errorf("%d letters, and one less was enough", g.Start())
	}
}

func TestRoundFocus_OnceFinishedIsTheLetterTypedWrongTheMost(t *testing.T) {
	g := newTestGen(1)
	p := learnParams()
	letters := map[string]KeyStat{}
	for _, c := range g.Order() {
		letters[c] = KeyStat{Count: 200, Fill: 100, TimeEMA: 200, TimedCount: 200}
	}
	slow, wrong := letters["w"], letters["k"]
	slow.TimeEMA, wrong.ErrEMA = 700, 0.2
	letters["w"], letters["k"] = slow, wrong
	if got := g.RoundFocus(letters, len(g.Order()), p); got != "k" {
		t.Errorf("k is typed wrong and w is slow, the focus is %s", got)
	}
}
