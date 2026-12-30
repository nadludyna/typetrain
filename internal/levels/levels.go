// Package levels moves a mode's level by its rounds: Practice's word level
// judged by accuracy (Judge) over the last run at one level (Standing).
package levels

type Params struct {
	LevelStart   int
	PassAccuracy float64
	FailAccuracy float64
	PassesUp     int
	FailsDown    int
}

type Verdict string

const (
	Pass Verdict = "pass"
	Hold Verdict = "hold"
	Fail Verdict = "fail"
)

// Judge: a round passes with PassAccuracy or more, fails below FailAccuracy and
// holds in between. Speed decides nothing: the page asks the typist for none.
func Judge(r Round, p Params) Verdict {
	switch {
	case r.Accuracy >= p.PassAccuracy:
		return Pass
	case r.Accuracy < p.FailAccuracy:
		return Fail
	}
	return Hold
}

type Round struct {
	Level    int
	Accuracy float64
	Cold     bool // a warm-up round: it can pass, but a fail only holds
}

type Place struct {
	Level  int `json:"level"`
	Passes int `json:"passes"`
	Fails  int `json:"fails"`
	Moved  int `json:"moved"`
}

// Standing is where the last run of rounds at one level of 1..top leaves it. A
// fail takes no pass away: the way to the next level only grows.
func Standing(rounds []Round, top int, p Params) Place {
	top = max(top, 1)
	if len(rounds) == 0 {
		return Place{Level: clampLevel(p.LevelStart, top)}
	}
	level := clampLevel(rounds[len(rounds)-1].Level, top)
	first := len(rounds) - 1
	for first > 0 && clampLevel(rounds[first-1].Level, top) == level {
		first--
	}
	var at Place
	for _, r := range rounds[first:] {
		at.Moved = 0
		verdict := Judge(r, p)
		if r.Cold && verdict == Fail {
			verdict = Hold
		}
		switch verdict {
		case Pass:
			at.Passes, at.Fails = at.Passes+1, 0
			if at.Passes >= p.PassesUp {
				at.Passes = 0
				if level < top {
					at.Moved = 1
				}
			}
		case Fail:
			at.Fails++
			if at.Fails >= p.FailsDown {
				at.Passes, at.Fails = 0, 0
				if level > 1 {
					at.Moved = -1
				}
			}
		default:
			at.Fails = 0
		}
	}
	at.Level = level + at.Moved
	return at
}

func clampLevel(level, top int) int { return max(1, min(top, level)) }
