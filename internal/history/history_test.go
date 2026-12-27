package history

import (
	"strings"
	"testing"

	"typetrain/internal/engine"
	"typetrain/internal/storage"
)

func keys(spec ...engine.Sample) []engine.Sample { return spec }

// learnt is a progress in which Learn counts n presses of each of these letters.
func learnt(letters string, n int) map[string]engine.KeyStat {
	out := map[string]engine.KeyStat{}
	for _, c := range letters {
		out[string(c)] = engine.KeyStat{Count: n + 100, Before: 100}
	}
	return out
}

func TestConfusions(t *testing.T) {
	s := []storage.Round{
		{Keys: keys(
			engine.Sample{Char: "r", Errors: 1, Typed: "t"},
			engine.Sample{Char: "r", Errors: 2, Typed: "t"},
			engine.Sample{Char: "e", Errors: 1, Typed: "w"},
			engine.Sample{Char: "e", Errors: 1},
		)},
		{Keys: keys(
			engine.Sample{Char: "r", Errors: 1, Typed: "t"},
			engine.Sample{Char: "a", Errors: 1, Typed: "s"},
			engine.Sample{Char: "e", Errors: 1, Typed: "w"},
		)},
	}
	got := Confusions(s, learnt("rea", 9), 2)
	want := []Confusion{{Want: "r", Typed: "t", N: 3}, {Want: "e", Typed: "w", N: 2}}
	if len(got) != len(want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("%d: got %+v, want %+v", i, got[i], want[i])
		}
	}
	if got := Confusions(nil, nil, 1); len(got) != 0 {
		t.Errorf("no rounds: got %+v", got)
	}
}

// The slips are among the presses the stats name beside them: those since Learn was started over, the newest first.
func TestConfusions_OnlyPressesLearnCounts(t *testing.T) {
	slip := func(typed string) engine.Sample { return engine.Sample{Char: "e", Errors: 1, Typed: typed} }
	rounds := []storage.Round{ // the newest first
		{Keys: keys(slip("d"), engine.Sample{Char: "e"}, slip("w"))},
		{Keys: keys(slip("s"), slip("r"))},
	}
	for n, want := range []string{"", "w", "w", "dw", "drw", "drsw", "drsw"} {
		got := ""
		for _, c := range Confusions(rounds, learnt("e", n), 1) {
			got += c.Typed
		}
		if got != want {
			t.Errorf("%d presses since the start: got %q, want %q", n, got, want)
		}
	}
}

// typed is the presses the page sends for text typed as hit, with no Backspace: the same rules as in web/src/core/round.ts.
func typed(text, hit string) []engine.Sample {
	var out []engine.Sample
	at := 0
	press := func(c string) {
		wrong := string(text[at]) != c
		if len(out) == 0 || out[len(out)-1].Ms != float64(at+1) { // Ms names the place in the text here
			out = append(out, engine.Sample{Char: string(text[at]), Ms: float64(at + 1)})
		}
		if k := &out[len(out)-1]; wrong {
			k.Errors++
			if k.Typed == "" {
				k.Typed = c
			}
		}
	}
	for _, c := range strings.Split(hit, "") {
		if c == " " && text[at] != ' ' {
			end := at + strings.IndexByte(text[at:], ' ')
			skipped := text[at:end]
			at = end
			press(c)
			out[len(out)-1].Skipped = skipped
			at++
			continue
		}
		press(c)
		if text[at] != ' ' || c == " " {
			at++
		}
	}
	return out
}

// A letter left out, or typed twice, moves the rest of its word by one place: those keys were not hit by mistake.
func TestConfusions_NotAWordMovedByOne(t *testing.T) {
	for _, c := range []struct{ name, text, hit, want string }{
		{"a key hit instead of another", "there it is ", "thwre it is ", "e:w"},
		{"two in a row", "there it is ", "thwee it is ", "e:w r:e"},
		{"two letters in the wrong order", "there it is ", "theer it is ", "e:r r:e"},
		{"two in the wrong order at the start", "erase it ", "rease it ", "e:r r:e"},
		{"a letter left out", "there it is ", "tere it is ", ""},
		{"left out before a doubled letter", "letters it ", "ltters it ", ""},
		{"the last but one left out", "the cat ", "te cat ", ""},
		{"left out before a doubled end", "all of ", "ll of ", ""},
		{"a letter typed twice", "there it is ", "tthere it is ", ""},
		{"the last but one typed twice", "the cat ", "thhe cat ", ""},
		{"another key hit along with the right one", "there it is ", "thwere it is ", "e:w"},
		{"the last letter left out", "there it is ", "ther it is ", ""},
		{"a slip before a doubled letter", "all of ", "sll of ", "a:s"},
		{"a slip on the last letter", "the cat ", "thr cat ", "e:r"},
		{"left out in a word, a slip in the next", "there cat ", "tere cst ", "a:s"},
	} {
		var got []string
		for _, s := range Confusions([]storage.Round{{Keys: typed(c.text, c.hit)}}, learnt("abcdefghijklmnopqrstuvwxyz", 99), 1) {
			got = append(got, s.Want+":"+s.Typed)
		}
		if got := strings.Join(got, " "); got != c.want {
			t.Errorf("%s (%q typed %q): got %q, want %q", c.name, c.text, c.hit, got, c.want)
		}
	}
}
