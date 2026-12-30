// Package levels says how far a typist is on a ladder of levels: Practice's word
// levels. A level fills to 100 % word by word, as a letter of Learn does press by
// press, and is never taken away.
package levels

// Full is the fill of a level that is passed.
const Full = 100

type Params struct {
	LevelStart int
	Gain       int // what a word that counts adds to the level, in %
	Loss       int // what a word with a mistake takes from it
}

// Word is what a word is to its level.
type Word int

const (
	Slow    Word = iota // right, but not in the typist's own tempo: it changes nothing
	Counted             // right and in tempo
	Missed              // with a mistake
)

// Fill is the level after these words, in %. Once full it stays so.
func Fill(from int, words []Word, p Params) int {
	for _, w := range words {
		switch {
		case from >= Full:
			return Full
		case w == Counted:
			from = min(Full, from+p.Gain)
		case w == Missed:
			from = max(0, from-p.Loss)
		}
	}
	return from
}

// Round is the level a round was typed at, and that level's fill after it.
type Round struct {
	Level int
	Fill  int
}

type Place struct {
	Level int `json:"level"`
	Fill  int `json:"fill"` // of the level, in %
}

// Standing is where the rounds, the oldest first, leave the level, 1 to top: at
// the highest one typed, or the next one once that is full.
func Standing(rounds []Round, top int, p Params) Place {
	clamp := func(level int) int { return max(1, min(top, level)) }
	at := Place{Level: clamp(p.LevelStart)}
	for _, r := range rounds {
		if level := clamp(r.Level); level >= at.Level {
			at = Place{Level: level, Fill: r.Fill}
		}
		if at.Fill >= Full && at.Level < top {
			at = Place{Level: at.Level + 1}
		}
	}
	return at
}
