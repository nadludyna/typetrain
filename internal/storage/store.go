// Package storage keeps each typist's progress and rounds behind Store: in
// memory (tests, GitHub Pages) or in PostgreSQL. Both pass store_test.go.
package storage

import (
	"strconv"
	"strings"
	"time"

	"typetrain/internal/engine"
)

// Progress is what Learn and Practice have learned about a typist.
type Progress struct {
	Letters  map[string]engine.KeyStat `json:"letters"`
	Unlocked int                       `json:"unlocked"` // Learn's open letters
	Lap      int                       `json:"lap"`      // Practice's speed goal step
	Mastery  int                       `json:"mastery"`  // the mark a typist once picked, in %; kept, no longer read: the mark is one for all
	Finished int                       `json:"finished"` // how many times every letter of Learn was opened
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
	Mode        string          `json:"mode"`         // ModeLearn, ModePractice or FreetypeMode(n)
	Kind        string          `json:"kind,omitempty"`
	Difficulty  string          `json:"difficulty,omitempty"` // Practice: "" for the normal one, else a name of config.Difficulties
	Struck      bool            `json:"struck,omitempty"`     // ended at its difficulty's mistake limit, before its length
	Level       int             `json:"level,omitempty"`      // Practice's word level, 1..
	Lap         int             `json:"lap,omitempty"`        // the speed goal step it was typed at
	Length      string          `json:"length"`               // "words-30" or "time-60"
	WPM         float64         `json:"wpm"`
	Accuracy    float64         `json:"accuracy"`
	Chars       int             `json:"chars"`
	Consistency *float64        `json:"consistency,omitempty"`
	Unlocked    int             `json:"unlocked,omitempty"` // Learn's open letters after it
	FinishedAt  time.Time       `json:"finishedAt"`
	Keys        []engine.Sample `json:"keys,omitempty"`
}

const (
	ModeLearn    = "learn"
	ModePractice = "practice"
	// FreetypePrefix starts the mode of every Freetype round: "freetype-1000".
	FreetypePrefix = "freetype-"
)

func FreetypeMode(list int) string { return FreetypePrefix + strconv.Itoa(list) }

// FreetypeList is the word list of a Freetype round's mode.
func FreetypeList(mode string) (int, bool) {
	num, ok := strings.CutPrefix(mode, FreetypePrefix)
	n, err := strconv.Atoi(num)
	if !ok || err != nil || n <= 0 || strconv.Itoa(n) != num {
		return 0, false
	}
	return n, true
}

// The kinds of round besides the usual one. A round of a kind is kept and
// shown but moves no word level or list.
const (
	KindWeak   = "weak"   // built from the typist's weak spots: no new ones, but a backup may hold them
	KindClean  = "clean"  // ended at a mistake limit: rounds typed before the difficulty was a choice of its own
	KindSprint = "sprint" // a few seconds of the words the typist owns
)

func ValidKind(k string) bool {
	return k == "" || k == KindWeak || k == KindClean || k == KindSprint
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
	// Rounds is the typist's rounds whose mode starts with prefix ("": every
	// mode), newest first, at most limit (0: all of them).
	Rounds(user, prefix string, limit int) ([]Round, error)
	// Heads is every round of the typist whose mode starts with prefix,
	// newest first, without their presses: what the history and the levels
	// read, without loading every press ever typed.
	Heads(user, prefix string) ([]Round, error)
	// LearnChars is the chars of the typist's Learn rounds that ended with
	// at least unlocked letters open, summed without reading the rounds.
	LearnChars(user string, unlocked int) (int, error)
	// Reset deletes everything of the typist; ResetLearn deletes Learn's
	// rounds (those an import marked deleted too) and starts its progress
	// over (Progress.StartOver). The other modes' rounds stay.
	Reset(user string) error
	ResetLearn(user string) error
	// Import replaces everything of the typist, all or nothing. rounds are
	// oldest first. The rounds it replaces stay in the store marked deleted,
	// so an import by mistake loses nothing for good; no read returns them.
	Import(user string, p Progress, rounds []Round) error
}
