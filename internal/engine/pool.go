package engine

// The words a round draws from, and the families they make.

import (
	"iter"
	"strings"
	"unicode/utf8"
)

// pool is the words of the open letters. It is built the first time a number of open letters is asked for and kept, so,
// as with the random source, only one portion may be built at a time.
type pool struct {
	words    []string // the most common first
	place    map[string]int
	share    []float64 // how much of everyday text each word is, for each of its letters: of two as common the shorter comes first
	stem     []int     // the same number for look, looks and looking
	stems    int
	all      *family
	short    map[string]*family // the words of ShortLetters or fewer, "" for all and by letter
	letters  map[string]*family // the words with each letter
	families []*family          // the words with each move
}

// family is words, by their places, that have something in common. Those of a round share a move: three keys in a row,
// the edge of a word counting as one (_th, igh, ing, ow_).
type family struct {
	move   string
	pairs  []string // the pairs of letters in the move
	words  []int
	starts int // how many different beginnings they have: anyone, anything and anywhere are one word with many ends
}

// edge stands for the space around a word in a move.
const edge = "_"

func (g *Generator) pool(open int, p Params) *pool {
	if pl := g.pools[open]; pl != nil {
		return pl
	}
	pl := &pool{place: make(map[string]int, len(g.words)), all: &family{}, short: map[string]*family{"": {}}, letters: map[string]*family{}}
	for _, c := range g.order[:open] {
		pl.letters[c], pl.short[c] = &family{}, &family{}
	}
	families, stems, starts := map[string]*family{}, make(map[string]int, len(g.words)), map[string]int{}
	var start []int // the number of each word's first three letters
	letters := strings.Join(g.order[:open], "")
	for rank, w := range g.words {
		if strings.Trim(w, letters) != "" {
			continue
		}
		i, long := len(pl.words), utf8.RuneCountInString(w)
		pl.words, pl.place[w] = append(pl.words, w), i
		// Zipf's law, as Mandelbrot fitted it to English
		pl.share = append(pl.share, 1/(float64(rank)+2.7)/float64(long))
		pl.stem = append(pl.stem, number(stems, head(strings.TrimSuffix(w, "s"), 4)))
		start = append(start, number(starts, head(w, 3)))
		in := []*family{pl.all}
		if long <= p.ShortLetters {
			in = append(in, pl.short[""])
		}
		for at, r := range w {
			if strings.IndexRune(w, r) != at { // once a word
				continue
			}
			in = append(in, pl.letters[string(r)])
			if long <= p.ShortLetters {
				in = append(in, pl.short[string(r)])
			}
		}
		for m := range movesOf(w) {
			f := families[m]
			if f == nil {
				f = &family{move: m, pairs: pairsOf(m)}
				families[m], pl.families = f, append(pl.families, f)
			}
			if n := len(f.words); n == 0 || f.words[n-1] != i { // once a word
				in = append(in, f)
			}
		}
		for _, f := range in {
			f.words = append(f.words, i)
		}
	}
	pl.stems = len(stems)
	counted := make([]*family, len(starts))
	for _, f := range pl.families {
		for _, w := range f.words {
			if counted[start[w]] != f {
				counted[start[w]] = f
				f.starts++
			}
		}
	}
	g.pools[open] = pl
	return pl
}

// number is the number of a text among those met so far.
func number(met map[string]int, text string) int {
	n, ok := met[text]
	if !ok {
		n = len(met)
		met[text] = n
	}
	return n
}

// head is the first n letters of a word.
func head(w string, n int) string {
	for i := range w {
		if n--; n < 0 {
			return w[:i]
		}
	}
	return w
}

// movesOf is the moves of a word, one from each of its keys.
func movesOf(w string) iter.Seq[string] {
	return func(yield func(string) bool) {
		s := edge + w + edge + edge // the last one only says where the word ends
		from := [3]int{-1, -1, -1}  // where the last three keys begin
		for i := range s {
			if from[0] >= 0 && !yield(s[from[0]:i]) {
				return
			}
			from = [3]int{from[1], from[2], i}
		}
	}
}

// pairsOf is the pairs of letters in a move: one at the edge of a word, two inside it.
func pairsOf(move string) []string {
	r := []rune(strings.Trim(move, edge))
	out := []string{}
	for i := 1; i < len(r); i++ {
		out = append(out, string(r[i-1:i+1]))
	}
	return out
}
