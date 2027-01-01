package engine

import (
	"slices"
	"testing"
)

func TestReadHands_Pairs(t *testing.T) {
	keys := typed([]string{"when", "when", "then"}, "he")
	keys[1].Errors = 1                        // h, in the first word
	keys[3].Ms = 0                            // n, in the first word: not timed
	keys[8].Ms = testParams.MaxIntervalMs + 1 // n, in the second one: the typist stood still before it
	keys[11].Errors, keys[11].Ms = 1, 0       // h of then: not timed either
	keys = slices.Delete(keys, 12, 14)        // e and n
	p := testParams
	p.MissesFrom = 1
	costs := func(keys []Sample) map[string]Cost { return ReadHands([][]Sample{keys}, p).pairs }
	got := costs(keys)
	for pair, want := range map[string]Cost{"wh": {Ms: 200 + testParams.MissMs + 200, N: 2, Missed: 1}, "he": {Ms: 1800, N: 2}} {
		if got[pair] != want {
			t.Errorf("%s: %+v, want %+v", pair, got[pair], want)
		}
	}
	if len(got) != 2 {
		t.Errorf("only pairs inside a word: %v", got)
	}
	if got := costs([]Sample{{Char: "T", Ms: 1}, {Char: "h", Ms: 1}, {Char: ",", Ms: 1}, {Char: "e", Ms: 1}}); len(got) != 0 {
		t.Errorf("only lower-case letters: %v", got)
	}
}

func TestExcess_AFewPressesSayLittle(t *testing.T) {
	words := slices.Repeat([]string{"when", "then", "hand"}, 20)
	few, many := ReadHands([][]Sample{typed(append(words, "ck"), "ck")}, testParams), ReadHands([][]Sample{typed(append(words, slices.Repeat([]string{"ck"}, 30)...), "ck")}, testParams)
	if a, b := few.excess("ck", testParams), many.excess("ck", testParams); a <= 0 || a > b/2 {
		t.Errorf("one slow press counts %v, thirty %v", a, b)
	}
	if got := many.excess("he", testParams); got != 0 {
		t.Errorf("a quick pair has no excess, got %v", got)
	}
	for few.usual = 100; few.usual < 500; few.usual += 0.37 {
		if got := few.excess("zz", testParams); got != 0 {
			t.Fatalf("a pair never typed is as usual, got %v when that is %v", got, few.usual)
		}
	}
}

// A typo happens to anyone: only a pair mistyped again is a weak one.
func TestExcess_OneTypoSaysNothing(t *testing.T) {
	excess := func(typos int) float64 {
		keys := typed(append(slices.Repeat([]string{"when", "then", "hand"}, 20), "back", "back", "back"))
		for i := range keys {
			if keys[i].Char == "k" && typos > 0 {
				keys[i].Errors, typos = 1, typos-1
			}
		}
		return ReadHands([][]Sample{keys}, testParams).excess("ck", testParams)
	}
	if got := excess(1); got != 0 {
		t.Errorf("one typo makes the pair %v ms slower", got)
	}
	if got := excess(2); got <= 0 {
		t.Error("two do not")
	}
}

// A beginner takes longer for any press than a mistake costs, and the pair they always miss is their slowest all the same.
func TestExcess_AMissCostsTheSlowestTypistToo(t *testing.T) {
	keys := typed(slices.Repeat([]string{"that", "seat", "land"}, 20))
	for i := range keys {
		keys[i].Ms = 1.5 * testParams.MissMs
		if i > 0 && keys[i-1].Char == "t" && keys[i].Char == "h" {
			keys[i].Errors = 1
		}
	}
	h := ReadHands([][]Sample{keys}, testParams)
	if a, b := h.excess("th", testParams), h.excess("an", testParams); a <= b {
		t.Errorf("th, always missed: %v; an, always right: %v", a, b)
	}
}

// What a mistake adds to a pair is for choosing the words: it is no time anyone has typed. A pair says the time it takes,
// or, when it is its mistakes that single it out, how many there were.
func TestWeak_SaysTheTimeOrTheMistakes(t *testing.T) {
	keys := typed(append(slices.Repeat([]string{"when", "then", "hand"}, 20), slices.Repeat([]string{"back"}, 10)...), "ck")
	missed := 0
	for i := range keys {
		if i > 0 && keys[i-1].Char == "h" && keys[i].Char == "a" && missed < 8 {
			keys[i].Errors, missed = 1, missed+1
		}
	}
	for i := range keys { // a mistake in a pair that is slow anyway
		if keys[i].Char == "k" {
			keys[i].Errors = 1
			break
		}
	}
	h := ReadHands([][]Sample{keys}, testParams)
	for pair, want := range map[string]Pair{
		"ha": {Pair: "ha", Cost: 8, Misses: true},
		"ck": {Pair: "ck", Cost: 900},
		"he": {Pair: "he", Cost: 200},
	} {
		if got := h.weak(pair, testParams); got != want {
			t.Errorf("%+v, want %+v", got, want)
		}
	}
}

// A missed word comes back at once, and after each clean try later; after three it is done.
func TestReadHands_AMissedWordComesBackLessAndLess(t *testing.T) {
	other, people := typed([]string{"this"}), typed([]string{"people"})
	past := [][]Sample{missing("people")} // newest first
	for clean, wait := range testParams.Returns {
		for ago := 1; ago < wait; ago++ {
			if h := ReadHands(past, testParams); slices.Contains(h.due, "people") {
				t.Errorf("right %d times, due after %d rounds, want %d", clean, ago, wait)
			}
			past = slices.Insert(past, 0, other)
		}
		for late := range 2 { // a round may have no room for it: then the next one
			if h := ReadHands(append(slices.Repeat([][]Sample{other}, late), past...), testParams); !slices.Contains(h.due, "people") {
				t.Errorf("right %d times, not due after %d rounds", clean, wait+late)
			}
		}
		past = slices.Insert(past, 0, people)
	}
	for range testParams.Rounds {
		if h := ReadHands(past, testParams); slices.Contains(h.due, "people") {
			t.Fatal("right three times, and still due")
		}
		past = slices.Insert(past, 0, other)
	}
	if h := ReadHands(append([][]Sample{missing("people")}, past...), testParams); !slices.Contains(h.due, "people") {
		t.Error("missed again, not due")
	}
}

func TestWords(t *testing.T) {
	change := func(keys []Sample, at int, f func(*Sample)) []Sample { f(&keys[at]); return keys }
	word := func(text string, missed, cut bool) Word { return Word{Text: text, Missed: missed, Cut: cut} }
	for _, c := range []struct {
		name string
		keys []Sample
		want []Word
	}{
		{"nothing", nil, nil},
		{"right, the last one with no space", typed([]string{"this", "is"})[:7], []Word{word("this", false, false), word("is", false, false)}},
		{"a wrong letter", change(typed([]string{"is"}), 1, func(k *Sample) { k.Errors = 1 }), []Word{word("is", true, false)}},
		{"an extra letter", change(typed([]string{"is"}), 2, func(k *Sample) { k.Errors = 1 }), []Word{word("is", true, false)}},
		{"letters left out", change(typed([]string{"peo"}), 3, func(k *Sample) { k.Skipped = "ple" }), []Word{word("people", true, false)}},
		{"the round ended inside it", change(typed([]string{"is", "the"})[:6], 5, func(k *Sample) { k.Skipped = "re" }), []Word{word("is", false, false), word("there", false, true)}},
		{"and by its mistake", change(typed([]string{"the"})[:3], 2, func(k *Sample) { k.Errors, k.Skipped = 1, "re" }), []Word{word("there", true, true)}},
	} {
		got := Words(c.keys)
		same := slices.EqualFunc(got, c.want, func(a, b Word) bool { return a.Text == b.Text && a.Missed == b.Missed && a.Cut == b.Cut })
		if !same {
			t.Errorf("%s: %+v", c.name, got)
		}
	}
}

// With no mistake in it a word the round cut off says nothing: it was not typed.
func TestReadHands_AWordTheRoundCutOff(t *testing.T) {
	cut := typed([]string{"this", "the"})[:8]
	cut[7].Skipped = "re"
	if h := ReadHands([][]Sample{cut}, testParams); len(h.due) > 0 || len(h.words) != 1 {
		t.Errorf("due %v, typed %v", h.due, h.words)
	}
	cut[7].Errors = 1
	if h := ReadHands([][]Sample{cut}, testParams); !slices.Equal(h.due, []string{"there"}) {
		t.Errorf("due %v, want there", h.due)
	}
}

// The same rounds must give the same words, so nothing may be added up in the random order of a map: floats differ by it.
func TestReadHands_TheSameEveryTime(t *testing.T) {
	keys := typed(testWords)
	for i := range keys {
		keys[i].Ms += 1 / float64(i+3)
	}
	want := ReadHands([][]Sample{keys}, testParams).usual
	for range 50 {
		if got := ReadHands([][]Sample{keys}, testParams).usual; got != want {
			t.Fatalf("%v, then %v", want, got)
		}
	}
}
