package profile

import (
	"fmt"
	"strings"
	"testing"
)

var wordParams = WordParams{Rounds: 60, OwnHits: 3, Slack: 1.1}

// round types the words at ms per letter; slow words take 3 times as long,
// bad words get a mistake on their second letter.
func round(words string, ms float64, slow, bad string) []Key {
	var out []Key
	for _, w := range strings.Fields(words) {
		for i, c := range w {
			k := Key{Char: string(c), Ms: ms}
			if strings.Contains(" "+slow+" ", " "+w+" ") {
				k.Ms = 3 * ms
			}
			if i == 1 && strings.Contains(" "+bad+" ", " "+w+" ") {
				k.Errors = 1
			}
			out = append(out, k)
		}
		out = append(out, Key{Char: " ", Ms: ms})
	}
	return out
}

func owned(words map[string]bool) string {
	var out []string
	for _, w := range []string{"the", "quick", "brown", "fox", "jumps"} {
		if words[w] {
			out = append(out, w)
		}
	}
	return strings.Join(out, " ")
}

func TestReadWords_NoData(t *testing.T) {
	for _, rounds := range [][][]Key{nil, {}, {{{Char: " "}, {Char: "a"}, {Char: " "}}}} {
		if got := ReadWords(rounds, wordParams); len(got) != 0 {
			t.Fatalf("nothing to read: %v", got)
		}
	}
}

func TestReadWords_ThreeCleanFastRoundsOwnAWord(t *testing.T) {
	const text = "the quick brown fox jumps"
	two := [][]Key{round(text, 150, "", ""), round(text, 150, "", "")}
	if got := owned(ReadWords(two, wordParams)); got != "" {
		t.Fatalf("two rounds own nothing yet: %q", got)
	}
	three := append(two, round(text, 150, "", ""))
	if got := owned(ReadWords(three, wordParams)); got != text {
		t.Fatalf("three clean rounds: %q", got)
	}
	// the same word three times in one round is one hit
	if got := owned(ReadWords([][]Key{round("fox fox fox the the the", 150, "", "")}, wordParams)); got != "" {
		t.Fatalf("one round is one hit, however often the word comes: %q", got)
	}
}

func TestReadWords_SlowOrWrongDoesNotCount(t *testing.T) {
	const text = "the quick brown fox jumps"
	rounds := [][]Key{round(text, 150, "quick", "fox"), round(text, 150, "quick", "fox"), round(text, 150, "quick", "fox")}
	if got := owned(ReadWords(rounds, wordParams)); got != "the brown jumps" {
		t.Fatalf("a slow word and a word with a mistake are not owned: %q", got)
	}
}

func TestReadWords_AMistakeTakesAHitAway(t *testing.T) {
	const text = "the quick brown fox jumps"
	clean := round(text, 150, "", "")
	rounds := [][]Key{clean, clean, clean, round(text, 150, "", "fox")}
	if got := owned(ReadWords(rounds, wordParams)); got != "the quick brown jumps" {
		t.Fatalf("a mistake after three hits loses the word: %q", got)
	}
	if got := owned(ReadWords(append(rounds, clean), wordParams)); got != text {
		t.Fatalf("one more clean round wins it back: %q", got)
	}
	// clean and wrong in the same round: the worst try counts
	mixed := append(round("fox", 150, "", ""), round("fox", 150, "", "fox")...)
	if got := owned(ReadWords([][]Key{clean, clean, mixed}, wordParams)); strings.Contains(got, "fox") {
		t.Fatalf("a round with a wrong try is not a hit: %q", got)
	}
}

// The word was left in the middle: it is no clean "the", though every letter typed was right.
func TestReadWords_AWordLeftUnfinishedIsNotClean(t *testing.T) {
	cut := round("the", 150, "", "")
	cut[len(cut)-1].Skipped = "re"
	if got := owned(ReadWords([][]Key{cut, cut, cut}, wordParams)); got != "" {
		t.Fatalf("owned: %q", got)
	}
	cut = cut[:3] // the round ended there
	cut[2].Skipped = "re"
	if got := ReadWords([][]Key{cut, cut, cut}, wordParams); len(got) > 0 {
		t.Fatalf("owned: %v", got)
	}
}

func TestWords(t *testing.T) {
	keys := func(text string, ms float64) []Key {
		var out []Key
		for _, c := range text {
			out = append(out, Key{Char: string(c), Ms: ms})
		}
		return out
	}
	missed := keys("fox ", 200)
	missed[1].Errors = 1
	cut := keys("th ", 100)
	cut[2].Skipped = "ere"
	extra := keys("a ", 300)
	extra[1].Errors, extra[1].Typed = 2, "n"
	untimed := keys("go", 0)
	for _, c := range []struct {
		name string
		keys []Key
		want string
	}{
		{"no presses", nil, "[]"},
		{"the time of a word is its letters' and that of the space after it", append(keys("ab ", 200), keys("cd", 400)...), "[ab 60 100% cd 30 100%]"},
		{"a wrong letter", missed, "[fox 60 75%]"},
		{"letters left out are wrong and in the word", cut, "[there 120 50%]"},
		{"letters typed instead of the space", extra, "[a 40 50%]"},
		{"a press not timed is not a fast one", append(keys("i", 0), keys("t ", 200)...), "[it 60 100%]"},
		{"no press timed: no speed", untimed, "[go 0 100%]"},
		{"a space with no word before it", append(keys(" ", 200), keys("ab", 200)...), "[ab 60 100%]"},
	} {
		words := Words(c.keys)
		if words == nil {
			t.Errorf("%s: nil, want a list", c.name)
		}
		said := []string{}
		for _, w := range words {
			said = append(said, fmt.Sprintf("%s %d %d%%", w.Word, w.WPM, w.Accuracy))
		}
		if got := fmt.Sprint(said); got != c.want {
			t.Errorf("%s: %s, want %s", c.name, got, c.want)
		}
	}
}
