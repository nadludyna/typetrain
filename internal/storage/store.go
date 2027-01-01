// Package storage keeps each typist's progress and rounds behind Store: in
// memory (tests, GitHub Pages) or in PostgreSQL. Both pass store_test.go.
package storage

import (
	"time"

	"typetrain/internal/engine"
)

// Progress is what Learn and Practice have learned about a typist.
type Progress struct {
	Letters  map[string]engine.KeyStat `json:"letters"`
	Unlocked int                       `json:"unlocked"` // Learn's open letters
	Lap      int                       `json:"lap"`      // Practice's speed goal step
	Finished int                       `json:"finished"` // how many times every letter of Learn was mastered
	Restarts int                       `json:"restarts"` // how many times Learn was started over
}

// StartOver is the progress once Learn is started over: its first letters are
// open and none is learned. Practice's part stays, and so do Learn's counts,
// one restart more.
func (p Progress) StartOver() Progress {
	p.Letters, p.Unlocked, p.Restarts = engine.StartOver(p.Letters), 0, p.Restarts+1
	return p
}

// Round is one finished round of any mode, with every press it was typed with.
type Round struct {
	ID          string          `json:"id,omitempty"` // the browser's id: a round sent twice is kept once
	Mode        string          `json:"mode"`         // ModeLearn or ModePractice
	Kind        string          `json:"kind,omitempty"`
	Difficulty  string          `json:"difficulty,omitempty"` // Practice: "" for the normal one, else a name of config.Difficulties
	Struck      bool            `json:"struck,omitempty"`     // ended at its difficulty's mistake limit, before its length
	Level       int             `json:"level,omitempty"`      // Practice's word level, 1..
	Fill        int             `json:"fill,omitempty"`       // that level's fill after it, in %
	Lap         int             `json:"lap,omitempty"`        // the speed goal step it was typed at
	Length      string          `json:"length"`               // "words-30" or "time-60"
	WPM         float64         `json:"wpm"`
	Accuracy    float64         `json:"accuracy"`
	Chars       int             `json:"chars"`
	Consistency *float64        `json:"consistency,omitempty"`
	Unlocked    int             `json:"unlocked,omitempty"` // Learn's open letters after it
	FinishedAt  time.Time       `json:"finishedAt"`
	Learnt      string          `json:"learnt,omitempty"` // the letter that this round of Learn finished. Older rounds do not say it
	Keys        []engine.Sample `json:"keys,omitempty"`
}

const (
	ModeLearn    = "learn"
	ModePractice = "practice"
)

// KindSprint is a round of Practice of a few seconds. The page no longer makes
// them; those typed before are kept and shown, and move no word level.
const KindSprint = "sprint"

// KindCheck is a round of Learn that opened the next letter in older versions.
// The page no longer makes them; those typed before are kept, and one that was
// lost is Struck.
const KindCheck = "check"

// KindChase is a round of Practice that another caret ended by catching the
// typist. Its length is how many seconds that took ("time-47"). The page no
// longer makes them; those typed before are kept, as the sprints are.
const KindChase = "chase"

func ValidKind(k string) bool {
	return k == "" || k == KindSprint || k == KindCheck || k == KindChase
}

// Summary is the round without its presses, for the stats.
func (r Round) Summary() Round {
	r.Keys = nil
	return r
}

// LocalUser is the one typist of a store without guest cookies (GitHub
// Pages); a guest's id is GuestPrefix + the hash of its cookie.
const (
	LocalUser   = "local"
	GuestPrefix = "g"
)

type Store interface {
	// Progress is the typist's progress; a new typist has none yet.
	Progress(user string) (Progress, error)
	// Save writes the progress and the round, either of them nil to leave
	// it, all or nothing. A round whose ID is already kept is not saved again.
	Save(user string, p *Progress, r *Round) error
	HasRound(user, id string) (bool, error)
	// Rounds is the typist's rounds of the mode ("": of every mode), newest
	// first, at most limit (0: all of them).
	Rounds(user, mode string, limit int) ([]Round, error)
	// Heads is every round of the typist in the mode ("": in every mode),
	// newest first, without their presses: what the history and the levels
	// read, without loading every press ever typed.
	Heads(user, mode string) ([]Round, error)
	// Reset deletes everything of the typist; ResetLearn deletes Learn's
	// rounds (those an import marked deleted too) and starts its progress
	// over (Progress.StartOver), and Practice's rounds stay; ResetPractice
	// deletes Practice's rounds, and with them its level, and Learn stays.
	Reset(user string) error
	ResetLearn(user string) error
	ResetPractice(user string) error
	// Import replaces everything of the typist, all or nothing. rounds are
	// oldest first, each id once. The rounds it replaces stay in the database
	// marked deleted, so an import by mistake loses nothing for good; no read
	// returns them.
	Import(user string, p Progress, rounds []Round) error
}
