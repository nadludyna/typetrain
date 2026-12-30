package engine

import "testing"

func TestWord_InTempo(t *testing.T) {
	tempo := map[string]Tempo{"a": {Inside: 100, Start: 300}, "b": {Inside: 100, Start: 300}, "x": {}}
	word := func(ms ...float64) Word {
		w := Word{}
		for i, m := range ms {
			w.Letters = append(w.Letters, Sample{Char: string("abab"[i]), Ms: m})
		}
		return w
	}
	for _, c := range []struct {
		name string
		word Word
		want bool
	}{
		{"each press in time", word(300, 100, 100), true},
		{"one slow press the others make good", word(200, 180, 100), true},
		{"longer than its letters may take", word(300, 150, 100), false},
		{"a press with no time is left out", word(0, 100, 100), true},
		{"and lends its time to no other", word(0, 150, 100), false},
		{"no tempo known yet", Word{Letters: []Sample{{Char: "x", Ms: 5000}}}, true},
	} {
		if got := c.word.InTempo(tempo); got != c.want {
			t.Errorf("%s: %v, want %v", c.name, got, c.want)
		}
	}
}
