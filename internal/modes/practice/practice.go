// Package practice is the Practice mode: it trains speed. Real words of a
// word level (the 200 to the 25 000 most common), weighted to the slow
// letters and pairs; the speed goal grows in steps, and the word level moves
// by itself with the rounds.
package practice

import (
	"net/http"
	"slices"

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
	NewGoal     float64       `json:"newGoal"` // the speed goal of the step the round reached, 0 for none
	ToLearn     bool          `json:"toLearn"` // the first rounds came hard: Learn may suit the typist better (config.ToLearn)
	Consistency *float64      `json:"consistency"`
	Pairs       []levels.Move `json:"pairs"` // the weak pairs the round typed: what each cost before, and in the round
	Next        []string      `json:"next"`  // the weak pairs the next round leans on, this one counted
}

func (m mode) results(w http.ResponseWriter, r *http.Request, user string) {
	var res trainer.Result
	if !trainer.Read(w, r, m.t.Cfg.MaxBodyBytes, &res) {
		return
	}
	if msg := m.t.Check(&res); msg != "" {
		trainer.Bad(w, msg)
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
	// the pairs that were weak as the round's words were picked, from the rounds the portions read them from: read
	// before the round is saved
	before, err := m.t.Rounds(user, trainer.Learning, m.t.Cfg.Levels.WeakRounds)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	pairs := levels.Moves(m.t.Pairs(before), res.Keys, m.t.Cfg.Levels)
	speed := res.WPM
	if res.Struck {
		speed = 0
	}
	done, err := m.t.Learn(user, learnt, speed, true)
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
	next, err := m.t.NextPairs(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	trainer.JSON(w, Result{NewGoal: done.NewGoal, ToLearn: toLearn, Consistency: round.Consistency, Pairs: pairs, Next: next})
}

// Stats is Practice's stats and what the settings of a round show.
type Stats struct {
	Letters      []trainer.Letter    `json:"letters"`   // every letter, at the current goal
	Goal         float64             `json:"goal"`      // the speed goal, wpm
	Calibrate    int                 `json:"calibrate"` // the first rounds that set the goal where the typist is (config.Calibrate)
	Step         int                 `json:"step"`
	LastStep     int                 `json:"lastStep"`
	Goals        []float64           `json:"goals"`        // the goal at each step, 0 to LastStep: the picker's choices
	WordLevels   []int               `json:"wordLevels"`   // each level's words: the n most common
	Standing     trainer.Standing    `json:"standing"`     // where the rounds leave the word level
	Pairs        []levels.Pair       `json:"pairs"`        // the pairs that slow the last rounds down
	Owned        []int               `json:"owned"`        // the words owned in each level
	Difficulties []config.Difficulty `json:"difficulties"` // above the normal one: each ends a round at its mistakes
	Sprints      []int               `json:"sprints"`      // how many seconds a sprint may be
	History      trainer.History     `json:"history"`
	Profile      profile.Profile     `json:"profile"`
	Tired        bool                `json:"tired"`
}

func (m mode) stats(w http.ResponseWriter, r *http.Request, user string) {
	p, err := m.t.Store.Progress(user)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	// every round's head for the history and the level, and the presses of the rounds the pairs read only
	rounds, err := m.t.Store.Heads(user, storage.ModePractice)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	recent, err := m.t.Store.Rounds(user, storage.ModePractice, m.t.Cfg.Levels.WeakRounds)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	learning, err := m.t.Rounds(user, trainer.Learning, m.t.Cfg.Profile.Rounds)
	if err != nil {
		trainer.Fail(w, err)
		return
	}
	v, _, err := m.t.Vocabulary(user, true)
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
	trainer.JSON(w, Stats{
		Letters: m.t.Letters(p, len(m.t.Words.Gen.Order())), Goal: m.t.Params(lap).TargetWPM, Calibrate: m.t.Cfg.Calibrate, Step: lap, LastStep: m.t.LastLap(), Goals: goals,
		WordLevels: sizes, Standing: m.standing(rounds), Pairs: m.t.Pairs(recent),
		Owned: m.t.OwnedPerList(v, sizes), Difficulties: m.t.Cfg.Difficulties, Sprints: m.t.Cfg.SprintSeconds,
		History: trainer.HistoryOf(rounds, recent, trainer.Since(r), func(r storage.Round) float64 { return r.WPM }), Profile: m.t.Profile(learning), Tired: m.t.Tired(trainer.Whole(rounds)),
	})
}

// standing judges each whole round at the speed goal of its own step: it
// passes at the goal with high accuracy, fails far under it (levels.Judge).
// A round the mistake limit ended is not judged, but the typist was warm
// after it.
func (m mode) standing(rounds []storage.Round) trainer.Standing {
	return m.t.StandingOf(rounds, len(m.t.Words.Levels), func(r storage.Round) (int, levels.Round) {
		if r.Struck {
			return 0, levels.Round{}
		}
		return r.Level, levels.Round{Accuracy: r.Accuracy, WPM: r.WPM, Goal: m.t.Params(r.Lap).TargetWPM}
	}, levels.Judge)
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
	middle := median(speeds)
	toLearn = middle < m.t.Cfg.ToLearn.WPM || median(accuracies) < m.t.Cfg.ToLearn.Accuracy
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

// median is the middle of vs, which it sorts; of an even count, the mean of the two middle ones.
func median(vs []float64) float64 {
	slices.Sort(vs)
	mid := vs[len(vs)/2]
	if len(vs)%2 == 0 {
		mid = (vs[len(vs)/2-1] + mid) / 2
	}
	return mid
}
