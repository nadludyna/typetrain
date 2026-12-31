package engine

import "strings"

// Word is a word of a round as it was typed.
type Word struct {
	Text    string   // as the round had it, with the letters left out
	Letters []Sample // its presses
	Space   *Sample  // the one after it, nil for the last word
	Missed  bool     // typed with a mistake, an extra letter or one left out
	Cut     bool     // the round ended inside it
}

// Words is the words in a round's presses.
func Words(keys []Sample) []Word {
	var out []Word
	from, text, missed := 0, "", false
	end := func(at int, space *Sample, cut bool) {
		if at > from {
			out = append(out, Word{Text: text, Letters: keys[from:at], Space: space, Missed: missed, Cut: cut})
		}
		from, text, missed = at+1, "", false
	}
	for i := range keys {
		k := &keys[i]
		missed = missed || k.Errors > 0
		if k.Char == " " {
			text, missed = text+k.Skipped, missed || k.Skipped != ""
			end(i, k, false)
			continue
		}
		text += k.Char + k.Skipped
	}
	end(len(keys), nil, len(keys) > 0 && keys[len(keys)-1].Skipped != "")
	return out
}

// Right is how many words of a round that have the letter were typed right; "" for all of them.
func Right(keys []Sample, letter string) int {
	n := 0
	for _, w := range Words(keys) {
		if !w.Missed && !w.Cut && strings.Contains(w.Text, letter) {
			n++
		}
	}
	return n
}
