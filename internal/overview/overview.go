// Package overview sums up what a typist did day by day, for the Progress screen. It reads the rounds of Learn and Practice
// and changes nothing.
package overview

import (
	"cmp"
	"math"
	"net/http"
	"slices"
	"strconv"
	"time"

	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

// Overview is the whole screen.
type Overview struct {
	// the days with a round of the stage, the oldest first. Never nil
	Learn    []Day `json:"learn"`
	Practice []Day `json:"practice"`
}

// Day is one day of the typist's own calendar.
type Day struct {
	Date     string   `json:"date"`    // 2027-01-31
	Minutes  float64  `json:"minutes"` // typed in all its rounds, without the time between them
	WPM      float64  `json:"wpm"`     // the mean of its rounds
	Accuracy float64  `json:"accuracy"`
	Letters  []string `json:"letters"` // learnt that day
	Level    int      `json:"level"`   // the word level reached that day, 0 for none
}

const (
	farthest = 14 * 60 // minutes: no time zone is further from UTC
	wordLen  = 5       // the characters of a word, as wpm counts them
)

func Register(mux *http.ServeMux, t *trainer.Trainer) {
	mux.HandleFunc("GET /api/overview", t.Route(func(w http.ResponseWriter, r *http.Request, user string) {
		offset := 0
		if s := r.URL.Query().Get("offset"); s != "" {
			n, err := strconv.Atoi(s)
			if err != nil || n < -farthest || n > farthest {
				trainer.Bad(w, "offset: the typist's time zone, minutes east of UTC")
				return
			}
			offset = n
		}
		heads, err := t.Store.Heads(user, "")
		if err != nil {
			trainer.Fail(w, err)
			return
		}
		slices.Reverse(heads)
		zone := time.FixedZone("", offset*60)
		of := func(mode string) []Day {
			other := func(r storage.Round) bool { return r.Mode != mode }
			return days(slices.DeleteFunc(slices.Clone(heads), other), t.Words.Gen.Order(), zone)
		}
		trainer.JSON(w, Overview{Learn: of(storage.ModeLearn), Practice: of(storage.ModePractice)})
	}))
}

// days groups the rounds of one stage, the oldest first. order is the letters as Learn opens them.
func days(rounds []storage.Round, order []string, zone *time.Location) []Day {
	byDate := map[string][]storage.Round{}
	letters, levels := map[string][]string{}, map[string]int{}
	open, level := 0, 0
	for _, r := range rounds {
		date := r.FinishedAt.In(zone).Format(time.DateOnly)
		byDate[date] = append(byDate[date], r)
		if r.Mode == storage.ModeLearn {
			if c := learnt(r, open, order); c != "" && !slices.Contains(letters[date], c) {
				letters[date] = append(letters[date], c)
			}
			open = r.Unlocked
			continue
		}
		if r.Level > level {
			if level > 0 {
				levels[date] = r.Level
			}
			level = r.Level
		}
	}
	out := []Day{}
	for date, rounds := range byDate {
		d := Day{Date: date, Letters: append([]string{}, letters[date]...), Level: levels[date]}
		for _, r := range rounds {
			if r.WPM > 0 {
				d.Minutes += float64(r.Chars) / wordLen / r.WPM
			}
		}
		of := trainer.Whole(rounds)
		for _, r := range of {
			d.WPM += r.WPM / float64(len(of))
			d.Accuracy += r.Accuracy / float64(len(of))
		}
		d.Minutes, d.WPM, d.Accuracy = round1(d.Minutes), round1(d.WPM), round1(d.Accuracy)
		out = append(out, d)
	}
	slices.SortFunc(out, func(a, b Day) int { return cmp.Compare(a.Date, b.Date) })
	return out
}

// learnt is the letter a round of Learn finished. One from before rounds said so shows it by the letter it opened, which
// comes only once the one before it is learnt. open is how many were open before the round, 0 for the first one.
func learnt(r storage.Round, open int, order []string) string {
	if r.Learnt == "" && open > 0 && r.Unlocked == open+1 && open <= len(order) {
		return order[open-1]
	}
	return r.Learnt
}

func round1(x float64) float64 { return math.Round(10*x) / 10 }
