// Package learn teaches each letter with hints, from memory and in a check on a fresh set of words.
package learn

import (
	"net/http"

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
	if req.Kind != "" || req.Level != 0 || req.With != "" {
		trainer.Bad(w, "kind, level, with: Learn makes only the usual round")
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
	if res.Kind == storage.KindSprint || res.Kind == storage.KindChase || res.Level != 0 { // a check of an older page may still come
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
	round.Unlocked, round.Lap, round.Learnt = done.Progress.Unlocked, done.Lap, done.Learnt
	if err := m.t.Store.Save(user, &done.Progress, &round); err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, Result{Unlocked: done.Progress.Unlocked, NewLetter: done.NewLetter, Finished: done.Finished})
}

// Stats is Learn's stats and what the keys show of it.
type Stats struct {
	Letters  []trainer.Letter `json:"letters"` // in the order they open
	Unlocked int              `json:"unlocked"`
	Focus    string           `json:"focus"` // the letter the next round leans on
	Gain     int              `json:"gain"`  // what a word typed right adds to that letter, in %
	Half     int              `json:"half"`  // the end of its first half, in %: from there on the page's keyboard does not show it
	Check    int              `json:"check"`
	Words    int              `json:"words"` // the words of a round
	Need     int              `json:"need"`  // how many of them a check takes right the first time
	History  trainer.History  `json:"history"`
}

func (m mode) stats(w http.ResponseWriter, r *http.Request, user string) {
	p, err := m.t.Store.Progress(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	rounds, err := m.t.Store.Heads(user, storage.ModeLearn)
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
		Letters: letters, Unlocked: open,
		Focus: gen.RoundFocus(p.Letters, open, params),
		Check: params.LearnCheck, Gain: params.LearnGain, Half: params.LearnHalf, Words: params.LearnWords,
		Need:    params.LearnRequired,
		History: trainer.HistoryOf(rounds, m.t.Cfg.HistoryRounds),
	})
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
