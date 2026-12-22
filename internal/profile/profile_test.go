package profile

import (
	"slices"
	"strings"
	"testing"
)

var testParams = Params{Rounds: 20, MinPresses: 50, WeakRatio: 1.5, WeakMargin: 0.02, Prior: 3}

// The letter block of QWERTY: the fingers of its columns.
var fingerOf = func() map[string]string {
	out := map[string]string{}
	fingers := []string{"lp", "lr", "lm", "li", "li", "ri", "ri", "rm", "rr", "rp"}
	for _, keys := range []string{"qwertyuiop", "asdfghjkl", "zxcvbnm"} {
		for col, c := range keys {
			out[string(c)] = fingers[col]
		}
	}
	return out
}()

const text = "the quick brown fox jumps over the lazy dog pack my box with five dozen liquor jugs "

// typed is text typed n times, clean at 150 ms; wrong gives the key pressed
// instead of a character, every time it comes.
func typed(n int, wrong map[rune]string) []Key {
	var out []Key
	for _, c := range strings.Repeat(text, n) {
		k := Key{Char: string(c), Ms: 150}
		if w, ok := wrong[c]; ok {
			k.Errors, k.Typed = 1, w
		}
		out = append(out, k)
	}
	return out
}

func TestWeakFinger_NoneWithoutPresses(t *testing.T) {
	for _, rounds := range [][][]Key{nil, {}, {{{Char: " ", Errors: 1}, {Char: ".", Errors: 1}}}} {
		if weak, letters := WeakFinger(rounds, fingerOf, testParams); weak != "" || len(letters) != 0 {
			t.Fatalf("nothing to read: %q, letters %v", weak, letters)
		}
	}
}

func TestWeakFinger_NoneOfACleanTypist(t *testing.T) {
	if weak, letters := WeakFinger([][]Key{typed(10, nil)}, fingerOf, testParams); weak != "" || len(letters) != 0 {
		t.Fatalf("no mistake: %q, letters %v", weak, letters)
	}
}

func TestWeakFinger_NoneWithEvenMistakes(t *testing.T) {
	// every tenth press wrong, whatever the finger
	keys := typed(10, nil)
	for i := range keys {
		if i%10 == 0 {
			keys[i].Errors = 1
		}
	}
	if weak, letters := WeakFinger([][]Key{keys}, fingerOf, testParams); weak != "" || len(letters) != 0 {
		t.Fatalf("mistakes spread evenly: %q, letters %v", weak, letters)
	}
}

func TestWeakFinger_TheOneThatMisses(t *testing.T) {
	// the left pinky misses every a, q and z; the rest is clean
	weak, letters := WeakFinger([][]Key{typed(10, map[rune]string{'a': "s", 'q': "w", 'z': "x"})}, fingerOf, testParams)
	if weak != "lp" || !slices.Equal(letters, []string{"a", "q", "z"}) {
		t.Fatalf("weak %q, letters %v", weak, letters)
	}
}

func TestWeakFinger_FewPressesAreNotJudged(t *testing.T) {
	keys := []Key{{Char: "q", Errors: 1, Typed: "w"}, {Char: "q", Errors: 1, Typed: "w"}}
	for range 200 {
		keys = append(keys, Key{Char: "j", Ms: 150})
	}
	if weak, _ := WeakFinger([][]Key{keys}, fingerOf, testParams); weak != "" {
		t.Fatalf("two presses of a finger say nothing: %q", weak)
	}
}

// Of two fingers that miss equally often the same one is named every time, so
// the words of one round lean on one finger.
func TestWeakFinger_ATieHasOneAnswer(t *testing.T) {
	var keys []Key
	for i := range 120 {
		keys = append(keys, Key{Char: "a", Errors: i % 2}, Key{Char: "p", Errors: i % 2}, Key{Char: "e"}, Key{Char: "e"})
	}
	first, _ := WeakFinger([][]Key{keys}, fingerOf, testParams)
	for range 50 {
		if weak, _ := WeakFinger([][]Key{keys}, fingerOf, testParams); weak == "" || weak != first {
			t.Fatalf("weak %q, then %q", first, weak)
		}
	}
}
