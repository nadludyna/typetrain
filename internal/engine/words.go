package engine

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

// InTempo is whether the word took no longer than its letters may in the
// typist's tempo, all together: one slow press is made good by the others. A
// press that was not timed, as the first of a round, is left out, and so is one
// whose tempo is not known yet.
func (w Word) InTempo(tempo map[string]Tempo) bool {
	took, may := 0.0, 0.0
	for i, k := range w.Letters {
		limit := tempo[k.Char].Inside
		if i == 0 {
			limit = tempo[k.Char].Start
		}
		if k.Ms > 0 && limit > 0 {
			took, may = took+k.Ms, may+limit
		}
	}
	return took <= may
}
