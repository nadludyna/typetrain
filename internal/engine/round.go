package engine

// The words of a round. A round has a theme: two families of words that share a move of three keys (night right fought),
// the ones that cost these hands the most in everyday text and, in Learn, have the letter in focus. It begins and ends on
// short words; one of fewer words than RoundWords is cut by the page, after any word. In between come the words missed
// lately, those of letters that lag behind, and everyday text.

import (
	"cmp"
	"math/rand"
	"slices"
	"strings"
)

// Round is what the words of a round are chosen from.
type Round struct {
	Letters map[string]KeyStat
	Open    int    // how many letters are open
	Focus   string // the letter Learn leans on, "" in Practice
	Drill   bool   // every word has Focus: each round of Learn
	Check   bool   // everyday text with one of the newest letters in every word, and no short words (checkLetters)
	Hands   Hands
	Recent  []string // the words of the round so far
	Retry   []string // those just typed with a mistake
}

// Portions is the next words of a round, a few at a time, and what its words lean on.
type Portions struct {
	Words [][]string `json:"words"`
	Focus string     `json:"focus"` // the letter Learn leans on, "" in Practice
	Pairs []Pair     `json:"pairs"` // the slow pairs the round brings more of. Never nil: the page gets []
}

// Pair is a pair of letters that costs the typist more than usual, and why.
type Pair struct {
	Pair   string  `json:"pair"`
	Cost   float64 `json:"cost"`             // the time it takes, ms
	Misses bool    `json:"misses,omitempty"` // its mistakes single it out: the cost is how many the last rounds had
}

// part is what a word of a round is there for.
type part int

const (
	first  part = iota // the round's first family
	second             // its second one
	missed             // a word missed lately, due again; with none due the same as behind
	behind             // a letter that is not mastered yet: each in turn, in a word that is new at the level if it has any
	short              // a short word, in Learn with the letter in focus
	plain              // everyday text, in Learn with the letter in focus: what any other part falls back on
)

// The words of a round's first portion, of its last one and of those between. Two of the first family stand side by side,
// so the hand meets the move again at once, and it comes back in every portion.
var (
	opening = [portionWords]part{short, short, first, first, second, missed}
	middle  = [portionWords]part{first, first, second, missed, behind, behind}
	closing = [portionWords]part{first, first, second, missed, short, short}
	check   = [portionWords]part{behind, behind, behind, behind, behind, behind}
)

// The words of a check have the checkLetters newest letters in turn. They are of checkWord letters or more: its few words
// must fill the lines of the page, and short ones prove little.
const (
	checkLetters = 3
	checkWord    = 4
)

const portionWords = 6

// weakPull is how much likelier a word is in Learn for a letter in it: at one miss in ten presses, twice as likely.
const weakPull = 10

// RoundWords is how many words a whole round has.
func (p Params) RoundWords() int { return p.RoundPortions * portionWords }

// parts is what the words of a portion are for.
func (b *builder) parts(portion int) [portionWords]part {
	switch {
	case b.Check:
		return check
	case portion == 0:
		return opening
	case portion == b.p.RoundPortions-1:
		return closing
	}
	return middle
}

// builder is a round while its words are chosen.
type builder struct {
	*pool
	Round
	p      Params
	rng    *rand.Rand
	rested []float64  // how likely each word is: its share of everyday text, less while it rests
	weight []float64  // the same, 0 once the word is in the round
	forms  []int      // how many words of each stem are in the round
	runs   [2]*family // the families that run through it
	missed []int      // the words to come back
	behind []string   // the letters that are not mastered: the furthest from it first, and later while their words rest
	turn   int        // which of them is next
	fresh  *family    // the words that are new at the level, nil for none
	last   int        // the word before the next one, -1 for one that is not in the pool
}

func (g *Generator) build(r Round, p Params) *builder {
	r.Open = g.Clamp(r.Open)
	b := &builder{pool: g.pool(r.Open, p), Round: r, p: p, rng: g.rng, last: -1}
	b.rested, b.forms = slices.Clone(b.share), make([]int, b.stems)
	for w, ago := range r.Hands.words {
		if i, ok := b.place[w]; ok {
			b.rested[i] *= p.rested(ago)
		}
	}
	if !r.Check {
		b.chooseRuns()
	}
	b.weight = slices.Clone(b.rested)
	if r.Drill { // the words with letters often missed come sooner
		for i, w := range b.words {
			worst := 0.0
			for _, c := range w {
				worst = max(worst, r.Letters[string(c)].ErrEMA)
			}
			b.weight[i] *= 1 + weakPull*worst
		}
	}
	if g.fresh > 0 {
		b.fresh = &family{}
		for _, w := range g.words[g.fresh:] {
			if i, ok := b.place[w]; ok {
				b.fresh.words = append(b.fresh.words, i)
			}
		}
	}
	for _, w := range r.Recent {
		b.last = -1
		if i, ok := b.place[w]; ok {
			b.use(i)
		}
	}
	for _, w := range slices.Concat(r.Retry, r.Hands.due) {
		if i, ok := b.place[w]; ok && i < p.CommonWords && !slices.Contains(b.missed, i) {
			b.missed = append(b.missed, i)
		}
	}
	b.behind = slices.DeleteFunc(slices.Clone(g.order[:r.Open]), func(c string) bool { return c == r.Focus || Mastered(r.Letters[c], p) })
	if r.Check {
		b.behind = slices.Clone(g.order[max(0, r.Open-checkLetters):r.Open])
		slices.Reverse(b.behind)
		for i, w := range b.words {
			if len(w) < checkWord {
				b.weight[i] = 0
			}
		}
		return b
	}
	gap := map[string]float64{}
	for _, c := range b.behind {
		has, rested := 0.0, 0.0
		for _, w := range b.letters[c].words {
			has, rested = has+b.share[w], rested+b.rested[w]
		}
		gap[c] = (100 - Level(r.Letters[c], p)) * rested / has
	}
	slices.SortStableFunc(b.behind, func(x, y string) int { return cmp.Compare(gap[y], gap[x]) })
	return b
}

// rested grows from 0 to 1 over the Rounds rounds after a word was typed, slowly at first.
func (p Params) rested(ago int) float64 {
	share := float64(ago) / float64(p.Rounds)
	return share * share
}

// chooseRuns picks the round's two families: with the letter in focus, if there is one, and with no pair in common. There
// is none while no move is known to be slow.
func (b *builder) chooseRuns() {
	for i := range b.runs {
		need, most := 0, 0.0
		for n := range b.p.RoundPortions {
			for _, part := range b.parts(n) {
				if int(part) == i {
					need++
				}
			}
		}
		for _, f := range b.families {
			if !strings.Contains(f.move, b.Focus) || i > 0 && b.runs[0].shares(f) {
				continue
			}
			if w := b.worth(f, need); w > most {
				most, b.runs[i] = w, f
			}
		}
	}
}

// worth is how much of everyday typing a family would speed up for these hands, need words of it in a round: how much of
// the text its words are, times how much longer than usual its move takes. The most common word is left out, as a round
// has it once: of alone would call for proof and roof. A family rests with its words, the longer the more of a round they
// would fill; one with too few beginnings for a round is worth less, and with half as many as it needs nothing.
func (b *builder) worth(f *family, need int) float64 {
	slow := 0.0
	for _, pair := range f.pairs {
		slow += b.Hands.excess(pair, b.p)
	}
	if slow == 0 || 2*f.starts < need {
		return 0
	}
	share, most, resting := 0.0, 0.0, 0.0 // resting is how many of its words are
	for _, w := range f.words {
		share += b.rested[w]
		most = max(most, b.rested[w])
		resting += 1 - b.rested[w]/b.share[w]
	}
	rounds := resting / float64(need)
	return (share - most) * slow / (1 + rounds) * min(1, float64(f.starts)/float64(need))
}

func (f *family) shares(o *family) bool {
	return f != nil && slices.ContainsFunc(f.pairs, func(pair string) bool { return slices.Contains(o.pairs, pair) })
}

// slowPairs is the slow pairs a round brings more of: the slower one of each of its families, if it is SlowFrom slower
// than usual. A family may also be there for less: when the slow ones rest.
func (b *builder) slowPairs() []Pair {
	out := []Pair{}
	for _, f := range b.runs {
		if f == nil {
			continue
		}
		pair := slices.MaxFunc(f.pairs, func(x, y string) int { return cmp.Compare(b.Hands.excess(x, b.p), b.Hands.excess(y, b.p)) })
		if b.Hands.excess(pair, b.p) >= b.p.SlowFrom*b.Hands.usual {
			out = append(out, b.Hands.weak(pair, b.p))
		}
	}
	return out
}

// Portions is the next n portions of the round.
func (g *Generator) Portions(n int, r Round, p Params) Portions {
	b := g.build(r, p)
	out := Portions{Words: make([][]string, n), Focus: r.Focus, Pairs: b.slowPairs()}
	done := len(r.Recent) / portionWords
	b.turn = 2 * done // so the letters go on taking turns from one request to the next
	for i := range out.Words {
		for _, part := range b.parts(done + i) {
			word := b.next(part)
			b.use(word)
			out.Words[i] = append(out.Words[i], b.words[word])
		}
	}
	return out
}

// next is a word for a part of the round.
func (b *builder) next(part part) int {
	word := -1
	if b.Drill {
		return b.drill(part)
	}
	switch part {
	case first, second:
		word = b.pick(b.runs[part], 1)
	case short:
		if f := b.short[b.Focus]; f != nil && b.spare(f) {
			word = b.pick(f, 1)
		}
		if word < 0 {
			word = b.pick(b.short[""], 1)
		}
	case missed, behind:
		if part == missed {
			word = b.nextMissed()
		}
		if word < 0 && len(b.behind) > 0 {
			letter := b.letters[b.behind[b.turn%len(b.behind)]]
			if word = b.pick(b.newOf(letter), 1); word < 0 {
				word = b.pick(letter, 1)
			}
			b.turn++
		}
		if word < 0 {
			word = b.pick(b.fresh, 1)
		}
	}
	for word < 0 {
		if f := b.letters[b.Focus]; f != nil && b.spare(f) {
			word = b.pick(f, 2)
		}
		if word < 0 {
			word = b.pick(b.all, 2)
		}
		if word < 0 { // the round has the whole list: it starts over
			clear(b.forms)
			copy(b.weight, b.rested)
			if b.last >= 0 && len(b.words) > 1 {
				b.weight[b.last] = 0
			}
		}
	}
	return word
}

// newOf is the words of a family that are new at the level, nil for none.
func (b *builder) newOf(f *family) *family {
	if b.fresh == nil || len(b.fresh.words) == 0 {
		return nil
	}
	from, _ := slices.BinarySearch(f.words, b.fresh.words[0]) // both are in the order of the list
	return &family{words: f.words[from:]}
}

// drill is a word with the letter in focus: a short one where the round begins and ends, one missed lately when it is its
// turn. When the round has had them all they start over.
func (b *builder) drill(part part) int {
	f := b.letters[b.Focus]
	if part == missed {
		if word := b.nextMissed(); word >= 0 && slices.Contains(f.words, word) {
			return word
		}
	}
	if part == short {
		if word := b.pick(b.short[b.Focus], 1); word >= 0 {
			return word
		}
	}
	word := b.pick(f, 2)
	if word < 0 {
		clear(b.forms)
		for _, w := range f.words {
			if w != b.last || len(f.words) == 1 {
				b.weight[w] = b.share[w]
			}
		}
		word = b.pick(f, 1)
	}
	return word
}

// use puts the word into the round.
func (b *builder) use(word int) {
	b.weight[word], b.last = 0, word
	b.forms[b.stem[word]]++
}

// spare is whether the round may have more of the family's words: half of them are for the next one.
func (b *builder) spare(f *family) bool {
	n := 0
	for _, word := range f.words {
		if b.weight[word] == 0 {
			n++
		}
	}
	return n < len(f.words)/2
}

// pick is a word of the family that is not in the round, by chance, the likelier the more often. Up to forms words of one
// stem may be in it, a second only when there is no other. -1 for none.
func (b *builder) pick(f *family, forms int) int {
	if f == nil {
		return -1
	}
	weights := make([]float64, len(f.words))
	for had := range forms {
		for i, word := range f.words {
			weights[i] = 0
			if b.forms[b.stem[word]] <= had {
				weights[i] = b.weight[word]
			}
		}
		if i := draw(weights, b.rng.Float64()); i >= 0 {
			return f.words[i]
		}
	}
	return -1
}

// nextMissed is the next word to come back; -1 for none. One that was just missed is in the round and comes once more,
// one that was missed before only if it is not in the round for another reason.
func (b *builder) nextMissed() int {
	for len(b.missed) > 0 {
		word := b.missed[0]
		b.missed = b.missed[1:]
		if word != b.last && (b.weight[word] > 0 || slices.Contains(b.Retry, b.words[word])) {
			return word
		}
	}
	return -1
}

// draw is a place in the weights, the heavier the likelier, for r from 0 to 1; -1 when nothing has weight.
func draw(weights []float64, r float64) int {
	total := 0.0
	for _, w := range weights {
		total += w
	}
	r *= total
	last := -1
	for i, w := range weights {
		if w == 0 {
			continue
		}
		if last = i; r < w {
			break
		}
		r -= w
	}
	return last
}
