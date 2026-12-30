// Package levels says which level a mode's rounds have reached: Practice's word
// level. A level is never taken away.
package levels

type Params struct {
	LevelStart   int
	PassAccuracy float64 // a round passes with this accuracy or more; its speed decides nothing
	PassesUp     int     // rounds that pass, in a row or not, open the next level
}

type Round struct {
	Level    int
	Accuracy float64
}

type Place struct {
	Level  int `json:"level"`
	Passes int `json:"passes"` // rounds passed at the level, of PassesUp; 0 at the last level, which leads nowhere
}

// Standing is where the rounds, the oldest first, leave the level, 1 to top: at
// the highest one typed, or the next one when enough of its rounds have passed.
func Standing(rounds []Round, top int, p Params) Place {
	clamp := func(level int) int { return max(1, min(top, level)) }
	at := Place{Level: clamp(p.LevelStart)}
	for _, r := range rounds {
		if level := clamp(r.Level); level > at.Level {
			at = Place{Level: level}
		} else if level < at.Level {
			continue
		}
		if at.Level < clamp(top) && r.Accuracy >= p.PassAccuracy {
			at.Passes++
		}
		if at.Passes >= p.PassesUp {
			at = Place{Level: at.Level + 1}
		}
	}
	return at
}
