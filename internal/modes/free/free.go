// Package free is the free typing mode: the typist picks the word level and
// the length of a round, in words or in seconds, and types everyday text. It
// adapts to nothing: the words come by how common they are, there is no goal,
// and its rounds move no letter, word level or goal of the other modes.
package free

import (
	"net/http"

	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

type mode struct{ t *trainer.Trainer }

func Register(mux *http.ServeMux, t *trainer.Trainer) {
	m := mode{t}
	mux.HandleFunc("POST /api/free/portion", t.Route(m.portion))
	mux.HandleFunc("POST /api/free/results", t.Route(trainer.Limited(t.Cfg.Limits.Results, m.results)))
	mux.HandleFunc("GET /api/free/stats", t.Route(m.stats))
}

// wrong is what is wrong with a round's kind and level, "" when nothing is.
func (m mode) wrong(kind string, level int) string {
	switch {
	case kind != "" && kind != storage.KindSprint:
		return "kind: free typing has rounds of words and sprints"
	case level < 1 || level > len(m.t.Words.Levels):
		return "level: a word level, 1 to the number of levels"
	}
	return ""
}

func (m mode) portion(w http.ResponseWriter, r *http.Request, user string) {
	var req trainer.PortionRequest
	if !trainer.Read(w, r, m.t.Cfg.MaxBodyBytes, &req) {
		return
	}
	msg := m.t.CheckPortion(req)
	if msg == "" {
		msg = m.wrong(req.Kind, req.Level)
	}
	if msg != "" {
		trainer.Bad(w, msg)
		return
	}
	trainer.JSON(w, m.t.PlainPortions(req))
}

func (m mode) results(w http.ResponseWriter, r *http.Request, user string) {
	var res trainer.Result
	if !trainer.Read(w, r, m.t.Cfg.MaxBodyBytes, &res) {
		return
	}
	msg := m.t.Check(res)
	if msg == "" {
		msg = m.wrong(res.Kind, res.Level)
	}
	if msg != "" {
		trainer.Bad(w, msg)
		return
	}
	round := m.t.Round(res, storage.ModeFree)
	round.Level = res.Level
	m.t.Write.Lock()
	defer m.t.Write.Unlock()
	if err := m.t.Store.Save(user, nil, &round); err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.Done(w)
}

// Stats is free typing's stats.
type Stats struct {
	WordLevels []int           `json:"wordLevels"` // each level's words: the n most common
	History    trainer.History `json:"history"`
	Tired      bool            `json:"tired"`
}

func (m mode) stats(w http.ResponseWriter, r *http.Request, user string) {
	rounds, err := m.t.Store.Heads(user, storage.ModeFree)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	last, err := m.t.Store.Rounds(user, storage.ModeFree, 1)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, Stats{
		WordLevels: m.t.Cfg.WordLevels[:len(m.t.Words.Levels)],
		History:    trainer.HistoryOf(rounds, last, m.t.Cfg.HistoryRounds, trainer.Since(r), func(r storage.Round) float64 { return r.WPM }),
		Tired:      m.t.Tired(trainer.Whole(rounds)),
	})
}
