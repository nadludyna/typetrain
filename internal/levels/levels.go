// Package levels says how far a typist is on a ladder of levels: Practice's word
// levels. A level fills to 100 % word by word, and nothing is taken back.
package levels

// Full is the fill of a level that is passed.
const Full = 100

type Params struct {
	LevelStart int
	Gain       int // what a word that counts adds to the level, in %
}

// Fill is the level after so many words that count: right, and in the typist's own
// tempo. No other word changes it.
func Fill(from, counted int, p Params) int {
	return min(Full, from+counted*p.Gain)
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
