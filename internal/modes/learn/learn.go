// Package learn is the Learn mode: it trains accuracy. Letters open one at
// a time from the home row; the words lean on the letter in focus and the
// weak spots.
package learn

import (
	"net/http"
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
	if req.Kind != "" || req.Level != 0 {
		trainer.Bad(w, "kind, level: Learn has only the usual round")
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
	if res.Kind != "" || res.Level != 0 {
		trainer.Bad(w, "kind, level: Learn has only the usual round")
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
	done, err := m.t.Learn(user, learnt, res.WPM, 0)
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
	trainer.JSON(w, Result{Unlocked: done.Progress.Unlocked, NewLetter: done.NewLetter, Skilled: skilled})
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

// Stats is Learn's stats and what the keys show of it.
type Stats struct {
	Letters  []trainer.Letter `json:"letters"` // in the order they open
	Unlocked int              `json:"unlocked"`
	Start    int              `json:"start"`    // how many letters Learn begins with
	Focus    string           `json:"focus"`    // the letter the next round leans on
	Mastery  float64          `json:"mastery"`  // the accuracy a letter is mastered at, in %
	Slip     float64          `json:"slip"`     // the accuracy, in %, under which an open letter lets no other open
	FillFrom int              `json:"fillFrom"` // the accuracy, in %, from which a key fills faster toward the mark
	// how a letter's accuracy is counted, so the page can count it on as a round is typed: the last AccWindow presses,
	// with AccPrior misses added; a window of 0 when a letter's level is not its accuracy (every letter open)
	AccWindow  int                 `json:"accWindow"`
	AccPrior   float64             `json:"accPrior"`
	History    trainer.History     `json:"history"`
	Confusions []history.Confusion `json:"confusions"` // the keys typed instead of others, in either mode
	Tired      bool                `json:"tired"`
	Days       int                 `json:"days"`     // how many days Learn has taken, from its first round to now
	Finished   int                 `json:"finished"` // how many times every letter was opened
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
	// the keys typed instead of others are what the hands do now, in any mode, as a letter's accuracy and its presses are
	recent, err := m.t.Store.Rounds(user, "", c.ConfusionRounds)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	gen := m.t.Words.Gen
	open := gen.Clamp(p.Unlocked)
	params := m.t.ParamsOf(p).ForStage(open, len(gen.Order()))
	letters := m.t.Letters(p, open)
	for i, l := range letters {
		letters[i].Count = p.Letters[l.Char].Learnt()
	}
	trainer.JSON(w, Stats{
		Letters: letters, Unlocked: open, Start: gen.Start(),
		Focus:   gen.RoundFocus(p.Letters, open, params),
		Mastery: float64(m.t.Mastery()), Slip: 100 * m.t.Cfg.Engine.AccSlip, FillFrom: m.t.Cfg.FillFrom, History: trainer.HistoryOf(rounds, last, m.t.Cfg.HistoryRounds, trainer.Since(r), func(r storage.Round) float64 { return r.Accuracy }),
		AccWindow: params.AccWindow, AccPrior: params.AccPrior,
		Confusions: history.Confusions(recent, c.ConfusionMin), Tired: m.t.Tired(rounds),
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
