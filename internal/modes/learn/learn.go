// Package learn is the Learn mode: it trains accuracy. Letters open one at
// a time from the home row; the words lean on the letter in focus and the
// weak spots. Once every open letter is mastered a check opens the next one.
package learn

import (
	"math"
	"net/http"
	"slices"
	"time"

	"typetrain/internal/history"
	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

type mode struct{ t *trainer.Trainer }

func Register(mux *http.ServeMux, t *trainer.Trainer) {
	m := mode{t}
	mux.HandleFunc("POST /api/learn/portion", t.Route(m.portion))
	mux.HandleFunc("POST /api/learn/results", t.Route(trainer.Limited(t.Cfg.Limits.Results, m.results)))
	mux.HandleFunc("GET /api/learn/stats", t.Route(m.stats))
	mux.HandleFunc("POST /api/learn/checkin", t.Route(m.checkin))
	mux.HandleFunc("POST /api/learn/reset", t.Route(m.reset))
}

func (m mode) portion(w http.ResponseWriter, r *http.Request, user string) {
	var req trainer.PortionRequest
	if !trainer.Read(w, r, m.t.Cfg.MaxBodyBytes, &req) {
		return
	}
	if msg := m.t.CheckPortion(req); msg != "" {
		trainer.Bad(w, msg)
		return
	}
	if req.Kind == storage.KindSprint || req.Kind == storage.KindChase || req.Level != 0 {
		trainer.Bad(w, "kind, level: Learn has the usual round and the check")
		return
	}
	out, err := m.t.LetterPortions(user, req, false)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, out)
}

// Result is what a finished round changed.
type Result struct {
	Unlocked  int    `json:"unlocked"`
	NewLetter string `json:"newLetter"` // the letter the round opened, "" for none
	Finished  bool   `json:"finished"`  // the round mastered the last of the letters
	Skilled   bool   `json:"skilled"`   // the typist types already: Learn has nothing to teach them (config.Skilled)
}

func (m mode) results(w http.ResponseWriter, r *http.Request, user string) {
	var res trainer.Result
	if !trainer.Read(w, r, m.t.Cfg.MaxBodyBytes, &res) {
		return
	}
	if msg := m.t.Check(res); msg != "" {
		trainer.Bad(w, msg)
		return
	}
	if res.Kind == storage.KindSprint || res.Kind == storage.KindChase || res.Level != 0 {
		trainer.Bad(w, "kind, level: Learn has the usual round and the check")
		return
	}
	m.t.Write.Lock()
	defer m.t.Write.Unlock()
	again, err := m.t.Store.HasRound(user, res.ID)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	learnt := res.Keys
	if again {
		learnt = nil
	}
	speed := res.WPM
	if res.Struck {
		speed = 0
	}
	done, err := m.t.Learn(user, learnt, speed, 0, res.Kind == storage.KindCheck && !res.Struck)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	round := m.t.Round(res, storage.ModeLearn)
	round.Unlocked, round.Lap = done.Progress.Unlocked, done.Lap
	if err := m.t.Store.Save(user, &done.Progress, &round); err != nil {
		trainer.Fail(w, err)
		return
	}
	skilled, err := m.skilled(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, Result{Unlocked: done.Progress.Unlocked, NewLetter: done.NewLetter, Finished: done.Finished, Skilled: skilled})
}

// skilled is whether the typist's last Learn rounds, the one just saved
// among them, are each fast and right enough to say they type already.
func (m mode) skilled(user string) (bool, error) {
	c := m.t.Cfg.Skilled
	rounds, err := m.t.Store.Rounds(user, storage.ModeLearn, c.Rounds)
	if err != nil || len(rounds) < c.Rounds {
		return false, err
	}
	for _, r := range rounds {
		if r.WPM < c.WPM || r.Accuracy < c.Accuracy {
			return false, nil
		}
	}
	return true, nil
}

// Check is the round that opens the next letter, once every open one is
// mastered: everyday text to type ahead of a caret that goes at the typist's
// own speed, with a few misses more than usual to spare. Each check lost makes the next one easier.
type Check struct {
	Ready bool    `json:"ready"` // the next round is the check
	Words int     `json:"words"`
	WPM   float64 `json:"wpm"`   // the speed of the caret to stay ahead of; 0 for none, before the first whole round
	Lives int     `json:"lives"` // the miss that ends it
}

// check is the check these rounds, newest first, lead to.
func (m mode) check(rounds []storage.Round, ready bool) Check {
	c := m.t.Cfg.Check
	// the checks lost since a letter was opened
	lost, open := 0, 0
	for _, r := range slices.Backward(rounds) {
		switch {
		case r.Unlocked > open:
			lost, open = 0, r.Unlocked
		case r.Kind == storage.KindCheck && r.Struck:
			lost++
		}
	}
	whole := trainer.Whole(rounds)
	whole = whole[:min(len(whole), c.Rounds)]
	speed, wrong := 0.0, 0.0 // the means of the typist's own rounds
	for _, r := range whole {
		speed += r.WPM / float64(len(whole))
		wrong += (100 - r.Accuracy) / 100 / float64(len(whole))
	}
	misses := int(math.Round(wrong * float64(c.Words*c.Presses))) // as many as usual in a round this long
	share := max(c.LeastShare, c.Share-float64(lost)*c.ShareStep)
	return Check{Ready: ready, Words: c.Words, Lives: min(c.MostLives, max(c.Lives, misses+c.Spare)+lost),
		WPM: math.Round(10*share*speed) / 10}
}

// Stats is Learn's stats and what the keys show of it.
type Stats struct {
	Letters    []trainer.Letter    `json:"letters"` // in the order they open
	Unlocked   int                 `json:"unlocked"`
	Start      int                 `json:"start"`  // how many letters Learn begins with
	Focus      string              `json:"focus"`  // the letter the next round leans on
	Gain       int                 `json:"gain"`   // what a right press adds to a letter's accuracy, in %
	Loss       int                 `json:"loss"`   // what a miss takes from it
	Streak     int                 `json:"streak"` // after this many right presses in a row each next one adds twice as much
	Slip       int                 `json:"slip"`   // under this accuracy a mastered letter has to be mastered again
	Check      Check               `json:"check"`
	History    trainer.History     `json:"history"`
	Confusions []history.Confusion `json:"confusions"` // the keys typed instead of others, in either mode
	Tired      bool                `json:"tired"`
	Days       int                 `json:"days"`     // how many days Learn has taken, from its first round to now
	Finished   int                 `json:"finished"` // how many times every letter was mastered
	Restarts   int                 `json:"restarts"` // how many times Learn was started over
}

func (m mode) stats(w http.ResponseWriter, r *http.Request, user string) {
	p, err := m.t.Store.Progress(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	// every round's head for the history, and the presses of the last ones only
	c := m.t.Cfg
	rounds, err := m.t.Store.Heads(user, storage.ModeLearn)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	last, err := m.t.Store.Rounds(user, storage.ModeLearn, 1)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	// the keys typed instead of others are what the hands do now, in any mode
	recent, err := m.t.Store.Rounds(user, "", c.ConfusionRounds)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	gen := m.t.Words.Gen
	open := gen.Clamp(p.Unlocked)
	params := m.t.ParamsOf(p)
	letters := m.t.Letters(p, open, params)
	for i, l := range letters {
		letters[i].Count = p.Letters[l.Char].Learnt()
	}
	trainer.JSON(w, Stats{
		Letters: letters, Unlocked: open, Start: gen.Start(),
		Focus: gen.RoundFocus(p.Letters, open, params),
		Gain:  params.AccGain, Loss: params.AccLoss, Streak: params.AccStreak, Slip: params.AccSlip,
		Check: m.check(rounds, gen.Ready(p.Letters, open, params)), History: trainer.HistoryOf(rounds, last, m.t.Cfg.HistoryRounds, trainer.Since(r), func(r storage.Round) float64 { return r.Accuracy }),
		Confusions: history.Confusions(recent, p.Letters, c.ConfusionMin), Tired: m.t.Tired(trainer.Whole(rounds)),
		Days: days(rounds), Finished: p.Finished, Restarts: p.Restarts,
	})
}

// days is how many days the rounds, newest first, have taken: from the first of them to now, a day begun counted whole.
func days(rounds []storage.Round) int {
	if len(rounds) == 0 {
		return 0
	}
	return int(time.Since(rounds[len(rounds)-1].FinishedAt)/(24*time.Hour)) + 1
}

// Checkin is the letters open after the answer.
type Checkin struct {
	Unlocked int `json:"unlocked"`
}

// checkin is Learn's first visit: "have you learned touch typing before?"
// A little or yes opens SomeLetters at once; only while Learn has no rounds,
// and never fewer letters than now.
func (m mode) checkin(w http.ResponseWriter, r *http.Request, user string) {
	var req struct {
		Answer string `json:"answer"` // no, little or yes
	}
	if !trainer.Read(w, r, m.t.Cfg.MaxSmallBodyBytes, &req) {
		return
	}
	if req.Answer != "no" && req.Answer != "little" && req.Answer != "yes" {
		trainer.Bad(w, "answer: no, little or yes")
		return
	}
	m.t.Write.Lock()
	defer m.t.Write.Unlock()
	p, err := m.t.Store.Progress(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	rounds, err := m.t.Store.Rounds(user, storage.ModeLearn, 1)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	gen := m.t.Words.Gen
	open := gen.Clamp(p.Unlocked)
	if len(rounds) == 0 && req.Answer != "no" {
		open = min(len(gen.Order()), max(open, m.t.Cfg.Checkin.SomeLetters))
	}
	if open != p.Unlocked {
		p.Unlocked = open
		if err := m.t.Store.Save(user, &p, nil); err != nil {
			trainer.Fail(w, err)
			return
		}
	}
	trainer.JSON(w, Checkin{Unlocked: open})
}

// reset starts Learn over: its letters and rounds go, the other modes stay.
func (m mode) reset(w http.ResponseWriter, r *http.Request, user string) {
	m.t.Write.Lock()
	defer m.t.Write.Unlock()
	if err := m.t.Store.ResetLearn(user); err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.Done(w)
}
