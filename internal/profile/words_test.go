package profile

import (
	"fmt"
	"testing"
)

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
