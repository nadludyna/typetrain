// Package config holds every tunable number.
package config

import (
	"slices"
	"strconv"
	"strings"
	"time"

	"typetrain/internal/engine"
	"typetrain/internal/levels"
	"typetrain/internal/profile"
	"typetrain/internal/storage"
)

type Config struct {
	Addr      string
	Server    Server
	MaxEvents int
	// MaxKeyMs: the longest a key's time may be, an hour; anything past it is no typing, and enough
	// of them add up to infinity, which JSON cannot carry
	MaxKeyMs float64

	MaxBodyBytes      int
	MaxSmallBodyBytes int
	MaxRoundChars     int

	MaxImportBytes  int
	MaxImportRounds int

	ImportFutureTolerance time.Duration

	Limits Limits

	Alphabet string   // the letters of the language
	Lengths  []string // the round lengths a round may have; the words are those of ROUNDS in web/src/core/state.svelte.ts

	ConsistencyMinSeconds int
	ConfusionMin          int  // so many times one key typed instead of another is a habit, and shown
	ConfusionRounds       int  // the last rounds, of any mode, that those are counted over
	HistoryRounds         int  // so many of a mode's last rounds are sent to the page after every round, not all of them
	Guests                bool // a guest cookie per browser; off on GitHub Pages, where one guest is all
	GuestDays             int  // how long a guest cookie lasts
	Engine                engine.Params
	Laps                  engine.LapParams
	Calibrate             int   // Practice's first rounds: after this many the speed goal starts where the typist is
	WordLevels            []int // Practice's word levels: each takes the n most common words
	Levels                levels.Params
	Owned                 profile.WordParams // the words a typist owns
	Time                  profile.TimeParams // warm-up, tiredness
	Checkin               Checkin
	Check                 Check
	Skilled               Skilled
	ToLearn               ToLearn
	Difficulties          []Difficulty // Practice's difficulties above the normal one, the mildest first. The page no longer offers them: they are for its older rounds
	SprintSeconds         []int        // how long a sprint may be, the first by default; each is a "time-n" of Lengths
	NewWords              int          // how many of the words that a new word level brings the page names
}

// ValidLength is whether a round of the kind may have the length: one of
// Lengths, and for a chase any whole seconds up to an hour.
func (c Config) ValidLength(kind, length string) bool {
	if kind != storage.KindChase {
		return slices.Contains(c.Lengths, length)
	}
	digits, ok := strings.CutPrefix(length, "time-")
	n, err := strconv.Atoi(digits)
	return ok && err == nil && n >= 0 && n <= 3600 && strconv.Itoa(n) == digits
}

// Difficulty ends a round of Practice at a number of mistakes; the normal
// one, which has no name here, ends none.
type Difficulty struct {
	Name     string `json:"name"`
	Mistakes int    `json:"mistakes"`
}

// HasDifficulty: "" is the normal one.
func (c Config) HasDifficulty(name string) bool {
	for _, d := range c.Difficulties {
		if d.Name == name {
			return true
		}
	}
	return name == ""
}

// Limits is how often one guest may send what costs the server most, and how
// many imports it reads at once from everyone: a new guest is only a cookie
// away, so the last one bounds the memory however many guests there are.
// A Rate with Every 0 is no limit. GitHub Pages has none (internal/app).
type Limits struct {
	Results       Rate          // a finished round, in any mode
	Imports       Rate          // a backup file read in
	ImportsAtOnce int           // imports read at the same time, from every guest
	ImportWait    time.Duration // how long an import waits for its turn before the server says it is busy
	ExportsAtOnce int           // exports written at the same time, from every guest: each holds a whole history
}

// Rate lets Burst requests through at once, then one every Every.
type Rate struct {
	Every time.Duration
	Burst int
}

// Checkin is Learn's first visit: one question sets the first letters.
type Checkin struct {
	SomeLetters int // Learn's start for "a little" and "yes"; SOME in web/src/modes/Checkin.svelte
}

// Check is Learn's round that opens the next letter (learn.Check). Its caret
// goes at Share of the mean speed of the last Rounds whole rounds. It has Spare
// lives over the misses usual in those rounds, and at least Lives. Each check
// lost since the last letter takes ShareStep from the speed, down to
// LeastShare, and adds a life, up to MostLives.
type Check struct {
	Words                        int // one of Lengths
	Presses                      int // in a word, with its space
	Rounds                       int
	Share, ShareStep, LeastShare float64
	Lives, Spare, MostLives      int
}

// ToLearn is a typist Practice comes too early for: the middle of their
// first Calibrate Practice rounds under WPM or under Accuracy %. The page
// offers them Learn, once; Skilled the other way.
type ToLearn struct {
	WPM      float64
	Accuracy float64
}

// Skilled is a typist Learn has nothing to teach: their last Rounds Learn
// rounds each at WPM or faster and Accuracy % or more. The page offers them
// Practice.
type Skilled struct {
	Rounds   int // LAST in web/src/modes/Skilled.svelte
	WPM      float64
	Accuracy float64
}

type Server struct {
	ReadHeader time.Duration
	Read       time.Duration
	Write      time.Duration
	Idle       time.Duration
	Shutdown   time.Duration
}

func Default() Config {
	return Config{
		Addr: "localhost:3000",
		Server: Server{
			ReadHeader: 10 * time.Second,
			Read:       2 * time.Minute,
			Write:      2 * time.Minute,
			Idle:       2 * time.Minute,
			Shutdown:   20 * time.Second,
		},
		MaxEvents: 5000,
		MaxKeyMs:  3_600_000,

		MaxBodyBytes:      1 << 20,
		MaxSmallBodyBytes: 1024,
		MaxRoundChars:     1 << 20,

		MaxImportBytes:  64 << 20,
		MaxImportRounds: 50000,

		ImportFutureTolerance: 5 * time.Minute,

		// a round takes seconds to type, a backup is rare: far above what a person does
		Limits: Limits{
			Results:       Rate{Every: time.Second, Burst: 30},
			Imports:       Rate{Every: time.Minute, Burst: 10},
			ImportsAtOnce: 2,
			ImportWait:    20 * time.Second,
			ExportsAtOnce: 2,
		},

		Alphabet: "abcdefghijklmnopqrstuvwxyz",
		Lengths:  []string{"words-15", "words-30", "words-60", "time-15", "time-30", "time-60"},

		ConsistencyMinSeconds: 5,
		ConfusionMin:          3,
		Laps:                  engine.LapParams{StepWPM: 10, MaxWPM: 200, Rounds: 3},
		Calibrate:             3,
		Difficulties:          []Difficulty{{Name: "expert", Mistakes: 3}, {Name: "master", Mistakes: 1}},
		SprintSeconds:         []int{15, 30, 60},
		Checkin:               Checkin{SomeLetters: 10},
		Check:                 Check{Words: 15, Presses: 5, Rounds: 5, Share: 0.85, ShareStep: 0.07, LeastShare: 0.5, Lives: 3, Spare: 2, MostLives: 10},
		NewWords:              8,
		Skilled:               Skilled{Rounds: 3, WPM: 45, Accuracy: 95},
		ToLearn:               ToLearn{WPM: 20, Accuracy: 90},
		ConfusionRounds:       20,
		HistoryRounds:         1000,
		GuestDays:             365,
		Engine: engine.Params{
			Alpha:         0.1,
			ErrAlpha:      0.05,
			MaxIntervalMs: 2000,

			TargetWPM:    30,
			SlowMs:       1000,
			MaxErrorRate: 0.25,
			ErrorWeight:  0.6,
			SpeedWeight:  0.4,

			PriorDifficulty: 0.7,
			PriorStrength:   5,

			MasteryMinSamples: 40,
			MasteryLevel:      80,

			StartLetters:   6,
			CommonWords:    5000,
			MinWords:       40,
			MinWordLetters: 2,

			RoundPortions: 5, // × the words of a portion (engine/round.go) = a usual round of Practice
			AheadPortions: 3,

			Rounds:       20,
			MissMs:       1000,
			SlowFrom:     0.15,
			Returns:      []int{1, 3, 9},
			ShortLetters: 4,

			AccWindow: 100,
			AccGain:   5,
			AccLoss:   10,
			AccStreak: 15,
			AccSlip:   80,
		},
		Owned: profile.WordParams{Rounds: 60, OwnHits: 3, Slack: 1.1},
		Time: profile.TimeParams{
			Sitting: 30 * time.Minute, TiredRuns: 3, TiredDrop: 3,
			ColdAfter: 6 * time.Hour,
		},
		WordLevels: []int{200, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 25000},
		Levels: levels.Params{
			LevelStart:   1,
			PassAccuracy: 96,
			FailAccuracy: 92,
			FailSpeed:    0.9,
			PassesUp:     3,
			FailsDown:    2,
		},
	}
}
