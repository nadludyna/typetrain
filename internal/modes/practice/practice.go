// Package practice is the Practice mode: it trains speed. Real words of a
// word level (the 200 to the 25 000 most common): families of words that share
// a slow move, and the letters behind the goal in turn. The speed goal grows in
// steps and goes down when the rounds stay too slow for it, and the word level
// moves with the rounds too: the typist sets neither.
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
	if req.Kind != "" && req.Kind != storage.KindChase {
		trainer.Bad(w, "kind: Practice makes the usual round and the chase")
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
	NewGoal     float64        `json:"newGoal"` // the speed goal the round changed to, up or down, 0 for none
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
		if err = m.lower(user, &done, res); err != nil {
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

// Stats is Practice's stats.
type Stats struct {
	Letters      []trainer.Letter    `json:"letters"`   // every letter, at the current goal
	Goal         float64             `json:"goal"`      // the speed goal, wpm
	Calibrate    int                 `json:"calibrate"` // the first rounds that set the goal where the typist is (config.Calibrate)
	Step         int                 `json:"step"`
	WordLevels   []int               `json:"wordLevels"`   // each level's words: the n most common
	Absent       []string            `json:"absent"`       // the letters that none of a level's words has
	Standing     Standing            `json:"standing"`     // where the rounds leave the word level
	NewWords     []string            `json:"newWords"`     // the first of the words that level has over the one below it
	Difficulties []config.Difficulty `json:"difficulties"` // above the normal one: each ends a round at its mistakes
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
	lap := min(max(p.Lap, 0), m.t.LastLap())
	sizes := m.t.Cfg.WordLevels[:len(m.t.Words.Levels)]
	standing := m.standing(rounds)
	trainer.JSON(w, Stats{
		Letters: m.t.Letters(p, len(m.t.Words.Gen.Order()), m.t.ParamsOf(p).Practice()), Goal: m.t.Params(lap).TargetWPM, Calibrate: m.t.Cfg.Calibrate, Step: lap,
		WordLevels: sizes, Absent: m.t.Absent(sizes), Standing: standing, NewWords: m.newWords(standing.Level),
		Difficulties: m.t.Cfg.Difficulties,
		History:      trainer.HistoryOf(rounds, last, m.t.Cfg.HistoryRounds, trainer.Since(r), func(r storage.Round) float64 { return r.WPM }), Tired: m.t.Tired(trainer.Whole(rounds)),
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

// calibrate sets the speed goal where the typist is, once: on their
// Calibrate-th whole Practice round, res, to the highest step at or under the
// middle of those rounds' speeds. It only ever raises the goal (lower takes it
// down); a typist under the first goal keeps it.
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
	if step := m.stepAt(middle); step > done.Progress.Lap {
		m.setGoal(done, step)
	}
	return toLearn, nil
}

// lower takes the speed goal down to where the typist is when their last
// usual rounds at it, res among them, were each too slow for it
// (Levels.FailSpeed), twice as many as take the word level down: easier words
// come first, and only if they do not help an easier goal. Without it a goal out of reach would stay for good and
// fail every round: one picked by hand, as older versions of the page let the
// typist do, or one reached before a long break.
func (m mode) lower(user string, done *trainer.Learned, res trainer.Result) error {
	if res.Kind != "" || done.Lap == 0 || done.Progress.Lap != done.Lap {
		return nil
	}
	rounds, err := m.t.Store.Heads(user, storage.ModePractice)
	if err != nil {
		return err
	}
	speeds := []float64{res.WPM}
	for _, r := range trainer.Whole(rounds) {
		if r.Kind != "" {
			continue
		}
		if r.Lap != done.Lap {
			break
		}
		speeds = append(speeds, r.WPM)
	}
	n := 2 * m.t.Cfg.Levels.FailsDown
	if engine.RoundsBelow(speeds, m.t.Cfg.Levels.FailSpeed*m.t.Params(done.Lap).TargetWPM, n) {
		m.setGoal(done, m.stepAt(profile.Median(speeds[:n])))
	}
	return nil
}

// stepAt is the highest speed goal step at or under wpm; the first one for a
// typist under it.
func (m mode) stepAt(wpm float64) int {
	step := 0
	for step < m.t.LastLap() && m.t.Params(step+1).TargetWPM <= wpm {
		step++
	}
	return step
}

// setGoal changes the step after a round. The round itself was typed at the
// step before (done.Lap): the rounds at the new step count from the next.
func (m mode) setGoal(done *trainer.Learned, step int) {
	done.Progress.Letters, done.Progress.Lap = engine.StartLap(done.Progress.Letters), step
	done.NewGoal = m.t.Params(step).TargetWPM
}
