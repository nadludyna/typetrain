package engine

// The words and the letters: their order, what opens the next one and which one is in focus.

import (
	"cmp"
	"math/rand"
	"slices"
	"sort"
	"strings"
	"unicode/utf8"
)

type Generator struct {
	words []string
	order []string
	start int
	rng   *rand.Rand
	pools map[int]*pool // by how many letters are open
	fresh int           // the words from this one on are what a Practice level is for (WithWords), 0 for none
}

// NewGenerator is a generator over the words, most frequent first, whose
// first letters are the home ones (SetHome).
func NewGenerator(words, home []string, rng *rand.Rand, p Params) *Generator {
	g := &Generator{words: longWords(words, p), rng: rng}
	g.SetHome(home, p)
	return g
}

// longWords is the words of MinWordLetters letters or more.
func longWords(words []string, p Params) []string {
	return slices.DeleteFunc(slices.Clone(words), func(w string) bool { return utf8.RuneCountInString(w) < p.MinWordLetters })
}

// SetHome puts the letters under the resting fingers first, then every
// other letter by how often it occurs. The first lesson is StartLetters
// letters: the most common resting ones and the most common other letter
// (a vowel in practice, without which there are hardly any words), more if
// needed for MinWords words or for LetterWords with each of them; the other
// resting letters come next.
func (g *Generator) SetHome(home []string, p Params) {
	set := map[string]bool{}
	for _, c := range home {
		set[c] = true
	}
	g.order = letterOrder(g.words, set)
	g.pools = map[int]*pool{}
	homes := 0
	for homes < len(g.order) && set[g.order[homes]] {
		homes++
	}
	if at := p.StartLetters - 1; at >= 0 && at < homes && homes < len(g.order) {
		first := g.order[homes]
		copy(g.order[at+1:homes+1], g.order[at:homes])
		g.order[at] = first
	}
	g.start = g.firstLessonSize(p)
	g.letWait(p.MinWords)
	g.start = g.variedLessonSize(p)
}

// letWait puts a letter off while fewer than n words can be made with it: with two (jade, jaded) every round would
// begin with both. The first letter in the order with enough of them goes ahead of it.
func (g *Generator) letWait(n int) {
	bit := map[rune]uint64{}
	for i, c := range g.order {
		bit[letterRune(c)] = 1 << i
	}
	words := make([]uint64, len(g.words))
	for i, w := range g.words {
		for _, r := range w {
			words[i] |= bit[r]
		}
	}
	open := uint64(0)
	for _, c := range g.order[:g.start] {
		open |= bit[letterRune(c)]
	}
	for at := g.start; at < len(g.order); at++ {
		next := at
		for i, c := range g.order[at:] {
			b, count := bit[letterRune(c)], 0
			for _, w := range words {
				if w&b != 0 && w&^(open|b) == 0 {
					count++
				}
			}
			if count >= n {
				next = at + i
				break
			}
		}
		c := g.order[next]
		copy(g.order[at+1:next+1], g.order[at:next])
		g.order[at] = c
		open |= bit[letterRune(c)]
	}
}

func letterOrder(words []string, home map[string]bool) []string {
	count := map[rune]int{}
	for _, w := range words {
		for _, r := range w {
			count[r]++
		}
	}
	order := make([]string, 0, len(count))
	for r := range count {
		order = append(order, string(r))
	}
	sort.Slice(order, func(i, j int) bool {
		if home[order[i]] != home[order[j]] {
			return home[order[i]]
		}
		if a, b := count[letterRune(order[i])], count[letterRune(order[j])]; a != b {
			return a > b
		}
		return order[i] < order[j]
	})
	return order
}

func (g *Generator) firstLessonSize(p Params) int {
	n := p.StartLetters
	if n > len(g.order) {
		n = len(g.order)
	}
	for n < len(g.order) && len(g.eligible(n)) < p.MinWords {
		n++
	}
	return n
}

// variedLessonSize is how many letters the first lesson has once each of them has LetterWords words, from as many as it has
// already; all of them where the list is too short for that.
func (g *Generator) variedLessonSize(p Params) int {
	for n := g.start; n < len(g.order); n++ {
		words := g.eligible(n)
		few := func(c string) bool {
			count := 0
			for _, w := range words {
				if strings.Contains(w, c) {
					count++
				}
			}
			return count < p.LetterWords
		}
		if !slices.ContainsFunc(g.order[:n], few) {
			return n
		}
	}
	return len(g.order)
}

// WithWords is this generator over some of its words, most frequent first: a
// Practice word level. The ones after the first known are new at that level, and
// every round has some of them. The letter order stays.
func (g *Generator) WithWords(words []string, known int, p Params) *Generator {
	out := *g
	out.words, out.pools, out.fresh = longWords(words, p), map[int]*pool{}, len(longWords(words[:known], p))
	return &out
}

func (g *Generator) Order() []string { return g.order }

func (g *Generator) Start() int { return g.start }

func (g *Generator) Clamp(unlocked int) int {
	if unlocked < g.start {
		return g.start
	}
	if unlocked > len(g.order) {
		return len(g.order)
	}
	return unlocked
}

// Ready is whether each open letter is mastered and there is one more to open.
func (g *Generator) Ready(stats map[string]KeyStat, unlocked int, p Params) bool {
	unlocked = g.Clamp(unlocked)
	return unlocked < len(g.order) && g.mastered(stats, unlocked, p)
}

func (g *Generator) mastered(stats map[string]KeyStat, open int, p Params) bool {
	return !slices.ContainsFunc(g.order[:open], func(c string) bool { return !Mastered(stats[c], p) })
}

// Finished is whether every letter is open and mastered: Learn has nothing more to open.
func (g *Generator) Finished(stats map[string]KeyStat, unlocked int, p Params) bool {
	return g.Clamp(unlocked) == len(g.order) && g.mastered(stats, len(g.order), p)
}

// RoundFocus is the letter a round of Learn is about: the first one that is not full, and once Learn is finished the one
// typed wrong the most, of equals the least typed.
func (g *Generator) RoundFocus(stats map[string]KeyStat, unlocked int, p Params) string {
	for _, c := range g.order[:g.Clamp(unlocked)] {
		if !Mastered(stats[c], p) {
			return c
		}
	}
	return slices.MinFunc(g.order[:g.Clamp(unlocked)], func(a, b string) int {
		x, y := stats[a], stats[b]
		return cmp.Or(cmp.Compare(y.ErrEMA, x.ErrEMA), cmp.Compare(x.Count, y.Count))
	})
}

func (g *Generator) Words(unlocked int) []string { return g.eligible(g.Clamp(unlocked)) }

func letterRune(c string) rune {
	r, _ := utf8.DecodeRuneInString(c)
	return r
}

func (g *Generator) eligible(n int) []string {
	open := strings.Join(g.order[:n], "")
	var out []string
	for _, w := range g.words {
		if strings.Trim(w, open) == "" {
			out = append(out, w)
		}
	}
	return out
}
