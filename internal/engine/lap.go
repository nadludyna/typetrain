// Learn's laps after every letter is mastered.

package engine

type LapParams struct {
	StepWPM float64
	MaxWPM  float64
	Rounds  int // the last rounds that must reach the next goal before it steps up
}

func (p Params) ForLap(n int, lp LapParams) Params {
	p.TargetWPM = min(p.TargetWPM+float64(max(n, 0))*lp.StepWPM, max(lp.MaxWPM, p.TargetWPM))
	return p
}

func (p Params) LastLap(lp LapParams) int {
	if lp.StepWPM <= 0 || lp.MaxWPM <= p.TargetWPM {
		return 0
	}
	return int((lp.MaxWPM - p.TargetWPM) / lp.StepWPM)
}

// LapDone is whether each of the letters is mastered.
func LapDone(stats map[string]KeyStat, letters []string, p Params) bool {
	for _, c := range letters {
		if !Mastered(stats[c], p) {
			return false
		}
	}
	return len(letters) > 0
}

func StartLap(stats map[string]KeyStat) map[string]KeyStat {
	out := make(map[string]KeyStat, len(stats))
	for k, v := range stats {
		v.Held = false
		out[k] = v
	}
	return out
}

// RoundsReach is whether the speeds of the rounds typed at a step, the newest
// first, let the goal step up: each of the last lp.Rounds at least need wpm.
func RoundsReach(wpms []float64, need float64, lp LapParams) bool {
	if len(wpms) < lp.Rounds {
		return false
	}
	for _, w := range wpms[:lp.Rounds] {
		if w < need {
			return false
		}
	}
	return true
}
