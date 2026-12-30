// Package practice is the Practice mode: it trains speed. Real words of a
// word level (the 200 to the 25 000 most common): families of words that share
// a slow move, and the letters behind the goal in turn. The speed goal grows in
// steps, and the word level moves by itself with the rounds.
package practice

import (
	"net/http"
	"slices"
	"time"

	"typetrain/internal/config"
	"typetrain/internal/engine"
	"typetrain/internal/levels"
	"typetrain/internal/profile"
	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

type mode struct{ t *trainer.Trainer }

func Register(mux *http.ServeMux, t *trainer.Trainer) {
	m := mode{t}
	mux.HandleFunc("POST /api/practice/portion", t.Route(m.portion))
	mux.HandleFunc("POST /api/practice/results", t.Route(trainer.Limited(t.Cfg.Limits.Results, m.results)))
	mux.HandleFunc("GET /api/practice/stats", t.Route(m.stats))
	mux.HandleFunc("POST /api/practice/step", t.Route(m.step))
}

func (m mode) validLevel(level int) bool { return level >= 1 && level <= len(m.t.Words.Levels) }

func (m mode) portion(w http.ResponseWriter, r *http.Request, user string) {
	var req trainer.PortionRequest
	if !trainer.Read(w, r, m.t.Cfg.MaxBodyBytes, &req) {
		return
	}
	if msg := m.t.CheckPortion(req); msg != "" {
		trainer.Bad(w, msg)
		return
	}
	if req.Kind == storage.KindCheck {
		trainer.Bad(w, "kind: only Learn has checks")
		return
	}
	if !m.validLevel(req.Level) {
		trainer.Bad(w, "level: a word level, 1 to the number of levels")
		return
	}
	out, err := m.t.LetterPortions(user, req, true)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, out)
}

// Result is what a finished round changed.
type Result struct {
	NewGoal     float64        `json:"newGoal"` // the speed goal of the step the round reached, 0 for none
	ToLearn     bool           `json:"toLearn"` // the first rounds came hard: Learn may suit the typist better (config.ToLearn)
	Consistency *float64       `json:"consistency"`
	Pairs       []trainer.Move `json:"pairs"` // the slow pairs the round brought more of: what each cost before, and in the round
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
	if res.Kind == storage.KindCheck {
		trainer.Bad(w, "kind: only Learn has checks")
		return
	}
	if !m.validLevel(res.Level) {
		trainer.Bad(w, "level: a word level, 1 to the number of levels")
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
	known, err := m.t.Known(user, true, false) // before the round is saved
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	speed := res.WPM
	if res.Struck {
		speed = 0
	}
	done, err := m.t.Learn(user, learnt, speed, res.Level, false)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	toLearn := false
	if !again && !res.Struck {
		if toLearn, err = m.calibrate(user, &done, res); err != nil {
			trainer.Fail(w, err)
			return
		}
	}
	round := m.t.Round(res, storage.ModePractice)
	round.Level, round.Lap, round.Unlocked = res.Level, done.Lap, done.Progress.Unlocked
	if err := m.t.Store.Save(user, &done.Progress, &round); err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, Result{NewGoal: done.NewGoal, ToLearn: toLearn, Consistency: round.Consistency, Pairs: m.t.Moves(res, known)})
}

// Stats is Practice's stats and what the settings of a round show.
type Stats struct {
	Letters      []trainer.Letter    `json:"letters"`   // every letter, at the current goal
	Goal         float64             `json:"goal"`      // the speed goal, wpm
	Calibrate    int                 `json:"calibrate"` // the first rounds that set the goal where the typist is (config.Calibrate)
	Step         int                 `json:"step"`
	Goals        []float64           `json:"goals"`        // the goal at each step: the picker's choices
	WordLevels   []int               `json:"wordLevels"`   // each level's words: the n most common
	Absent       []string            `json:"absent"`       // the letters that none of a level's words has
	Standing     Standing            `json:"standing"`     // where the rounds leave the word level
	NewWords     []string            `json:"newWords"`     // the first of the words that level has over the one below it
	Owned        []int               `json:"owned"`        // the words owned in each level
	Difficulties []config.Difficulty `json:"difficulties"` // above the normal one: each ends a round at its mistakes
	Sprints      []int               `json:"sprints"`      // how many seconds a sprint may be
	History      trainer.History     `json:"history"`
	Tired        bool                `json:"tired"`
}

func (m mode) stats(w http.ResponseWriter, r *http.Request, user string) {
	p, err := m.t.Store.Progress(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	// every round's head for the history and the level, and the presses of the last one only
	rounds, err := m.t.Store.Heads(user, storage.ModePractice)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	last, err := m.t.Store.Rounds(user, storage.ModePractice, 1)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	known, err := m.t.ReadKnown(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	lap := min(max(p.Lap, 0), m.t.LastLap())
	goals := make([]float64, m.t.LastLap()+1)
	for i := range goals {
		goals[i] = m.t.Params(i).TargetWPM
	}
	sizes := m.t.Cfg.WordLevels[:len(m.t.Words.Levels)]
	standing := m.standing(rounds)
	trainer.JSON(w, Stats{
		Letters: m.t.Letters(p, len(m.t.Words.Gen.Order()), m.t.ParamsOf(p).Practice()), Goal: m.t.Params(lap).TargetWPM, Calibrate: m.t.Cfg.Calibrate, Step: lap, Goals: goals,
		WordLevels: sizes, Absent: m.t.Absent(sizes), Standing: standing, NewWords: m.newWords(standing.Level),
		Owned: m.t.OwnedPerList(known.Owned, sizes), Difficulties: m.t.Cfg.Difficulties, Sprints: m.t.Cfg.SprintSeconds,
		History: trainer.HistoryOf(rounds, last, m.t.Cfg.HistoryRounds, trainer.Since(r), func(r storage.Round) float64 { return r.WPM }), Tired: m.t.Tired(trainer.Whole(rounds)),
	})
}

// newWords is the most common words of a level that the level below it does
// not have; none for the first level.
func (m mode) newWords(level int) []string {
	if level < 2 {
		return []string{}
	}
	sizes, common := m.t.Cfg.WordLevels, m.t.Words.Common
	from := min(sizes[level-2], len(common))
	return common[from:min(from+m.t.Cfg.NewWords, sizes[level-1], len(common))]
}

// Standing is where the rounds leave the word level, and how many passes move
// it up.
type Standing struct {
	levels.Place
	PassAccuracy float64 `json:"passAccuracy"` // a round under it does not pass, however fast
	PassesUp     int     `json:"passesUp"`
}

// standing judges each usual, whole round (newest first) at the speed goal of
// its own step. A sprint and a round the mistake limit ended are not judged,
// but the typist was warm after them.
func (m mode) standing(rounds []storage.Round) Standing {
	oldest := slices.Clone(rounds)
	slices.Reverse(oldest)
	ends := make([]time.Time, len(oldest))
	for i, r := range oldest {
		ends[i] = r.FinishedAt
	}
	cold := profile.Cold(ends, m.t.Cfg.Time)
	var judged []levels.Round
	for i, r := range oldest {
		if r.Kind == "" && !r.Struck {
			judged = append(judged, levels.Round{Level: r.Level, Accuracy: r.Accuracy, WPM: r.WPM, Goal: m.t.Params(r.Lap).TargetWPM, Cold: cold[i]})
		}
	}
	p := m.t.Cfg.Levels
	return Standing{Place: levels.Standing(judged, len(m.t.Words.Levels), p), PassAccuracy: p.PassAccuracy, PassesUp: p.PassesUp}
}

// Step is the speed goal step picked and its goal, wpm.
type Step struct {
	Step int     `json:"step"`
	Goal float64 `json:"goal"`
}

// step picks the speed goal step by hand, up or down. Mastery starts over at
// the new goal, as after a step reached by typing.
func (m mode) step(w http.ResponseWriter, r *http.Request, user string) {
	var req struct {
		Step int `json:"step"`
	}
	if !trainer.Read(w, r, m.t.Cfg.MaxSmallBodyBytes, &req) {
		return
	}
	if req.Step < 0 || req.Step > m.t.LastLap() {
		trainer.Bad(w, "step: 0 to the last step")
		return
	}
	m.t.Write.Lock()
	defer m.t.Write.Unlock()
	p, err := m.t.Store.Progress(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	if req.Step != p.Lap {
		p.Letters, p.Lap = engine.StartLap(p.Letters), req.Step
		if err := m.t.Store.Save(user, &p, nil); err != nil {
			trainer.Fail(w, err)
			return
		}
	}
	trainer.JSON(w, Step{Step: req.Step, Goal: m.t.Params(req.Step).TargetWPM})
}

// calibrate sets the speed goal where the typist is, once: on their
// Calibrate-th whole Practice round, res, to the highest step at or under the
// middle of those rounds' speeds. It only ever raises the goal, so a goal
// Learn's laps already reached stays; a typist under the first goal keeps it.
// It says, on that round alone, whether those rounds came too hard for
// Practice (config.ToLearn).
func (m mode) calibrate(user string, done *trainer.Learned, res trainer.Result) (toLearn bool, err error) {
	n := m.t.Cfg.Calibrate
	if n <= 0 {
		return false, nil
	}
	rounds, err := m.t.Store.Heads(user, storage.ModePractice)
	if err != nil {
		return false, err
	}
	before := trainer.Whole(rounds)
	if len(before) != n-1 {
		return false, nil
	}
	speeds, accuracies := []float64{res.WPM}, []float64{res.Accuracy}
	for _, r := range before {
		speeds, accuracies = append(speeds, r.WPM), append(accuracies, r.Accuracy)
	}
	middle := profile.Median(speeds)
	toLearn = middle < m.t.Cfg.ToLearn.WPM || profile.Median(accuracies) < m.t.Cfg.ToLearn.Accuracy
	step := 0
	for step < m.t.LastLap() && m.t.Params(step+1).TargetWPM <= middle {
		step++
	}
	if step <= done.Progress.Lap {
		return toLearn, nil
	}
	// the round itself was typed at the step before (done.Lap): the rounds at the new step count from the next
	done.Progress.Letters, done.Progress.Lap = engine.StartLap(done.Progress.Letters), step
	done.NewGoal = m.t.Params(step).TargetWPM
	return toLearn, nil
}
