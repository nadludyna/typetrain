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
// needed for MinWords words; the other resting letters come next.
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

// WithWords is this generator over some of its words, most frequent first: a
// Practice word level. The letter order stays.
func (g *Generator) WithWords(words []string, p Params) *Generator {
	out := *g
	out.words, out.pools = longWords(words, p), map[int]*pool{}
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

// NextUnlocked is how many letters are open after a round: one more once each open one is mastered.
func (g *Generator) NextUnlocked(stats map[string]KeyStat, unlocked int, p Params) int {
	unlocked = g.Clamp(unlocked)
	if !g.mastered(stats, unlocked, p) {
		return unlocked
	}
	return g.Clamp(unlocked + 1)
}

func (g *Generator) mastered(stats map[string]KeyStat, open int, p Params) bool {
	return !slices.ContainsFunc(g.order[:open], func(c string) bool { return !Mastered(stats[c], p) })
}

// Finished is whether every letter is open and mastered: Learn has nothing more to open.
func (g *Generator) Finished(stats map[string]KeyStat, unlocked int, p Params) bool {
	return g.Clamp(unlocked) == len(g.order) && g.mastered(stats, len(g.order), p)
}

// LearnParams is the model a round of Learn is made by: the accuracy rules, and once Learn is finished Practice's.
func (g *Generator) LearnParams(stats map[string]KeyStat, unlocked int, p Params) Params {
	if g.Finished(stats, unlocked, p) {
		return p.Practice()
	}
	return p
}

// RoundFocus is the letter a round of Learn leans on: by the accuracy rules, and once Learn is finished the one
// furthest from the speed goal, of equals the least typed.
func (g *Generator) RoundFocus(stats map[string]KeyStat, unlocked int, p Params) string {
	if p = g.LearnParams(stats, unlocked, p); p.accuracyRules() {
		return g.FocusLetter(stats, unlocked, p)
	}
	return slices.MinFunc(g.order, func(a, b string) int {
		x, y := stats[a], stats[b]
		return cmp.Or(cmp.Compare(Level(x, p), Level(y, p)), cmp.Compare(x.Count, y.Count))
	})
}

// FocusLetter is the focus of the accuracy rules: the letter not mastered whose accuracy is the lowest, the newest one
// after the others; with all mastered the newest.
func (g *Generator) FocusLetter(stats map[string]KeyStat, unlocked int, p Params) string {
	unlocked = g.Clamp(unlocked)
	newest := g.order[unlocked-1]
	left := slices.DeleteFunc(slices.Clone(g.order[:unlocked]), func(c string) bool {
		return Mastered(stats[c], p) || c == newest && unlocked > g.start
	})
	if len(left) == 0 {
		return newest
	}
	return slices.MinFunc(left, func(a, b string) int { return cmp.Compare(Accuracy(stats[a], p), Accuracy(stats[b], p)) })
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
