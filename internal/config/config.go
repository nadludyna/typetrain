// Package config holds every tunable number.
package config

import (
	"time"

	"typetrain/internal/engine"
	"typetrain/internal/levels"
	"typetrain/internal/profile"
)

type Config struct {
	Addr      string
	Server    Server
	MaxEvents int
	// MaxKeyMs: the longest a key's time may be, an hour; anything past it is no typing, and enough
	// of them add up to infinity, which JSON cannot carry
	MaxKeyMs float64

	PortionCacheTTL    time.Duration
	PortionCacheRounds int

	MaxBodyBytes      int
	MaxSmallBodyBytes int
	MaxRoundChars     int

	MaxImportBytes  int
	MaxImportRounds int

	ImportFutureTolerance time.Duration

	Limits Limits

	Alphabet string   // the letters of the language
	Lengths  []string // the round lengths a round may have

	ConsistencyMinSeconds int
	ConfusionMin          int
	ConfusionShown        int
	ConfusionRounds       int  // the last Learn rounds the keys typed instead of others are counted over
	Guests                bool // a guest cookie per browser; off on GitHub Pages, where one guest is all
	GuestDays             int  // how long a guest cookie lasts
	Engine                engine.Params
	Laps                  engine.LapParams
	Calibrate             int // Practice's first rounds: after this many the speed goal starts where the typist is
	Words                 engine.WordParams
	WordLevels            []int // Practice's word levels: each takes the n most common words. At most ten, a key each
	Levels                levels.Params
	WeakBoost             float64 // in a sprint an owned word weighs 1 + this
	Profile               profile.Params
	Owned                 profile.WordParams // the words a typist owns
	Time                  profile.TimeParams // forgetting, warm-up, tiredness
	Checkin               Checkin
	Ring                  Ring
	Skilled               Skilled
	ToLearn               ToLearn
	Difficulties          []Difficulty // Practice's difficulties above the normal one, the mildest first. At most two, a key each
	SprintSeconds         []int        // how long a sprint may be, the first by default; each is a "time-n" of Lengths. At most three, a key each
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

// Ring is how Learn's keys show accuracy: from From % to the mastery mark a key
// fills faster than below it, so a round on this short way visibly moves it.
type Ring struct {
	From int
}

// Checkin is Learn's first visit: one question sets the first letters.
type Checkin struct {
	SomeLetters int // Learn's start for "a little" and "yes"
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
	Rounds   int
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

		PortionCacheTTL:    10 * time.Minute,
		PortionCacheRounds: 256,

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
		Lengths:  []string{"words-10", "words-15", "words-20", "words-30", "words-50", "words-100", "time-15", "time-30", "time-60"},

		ConsistencyMinSeconds: 5,
		ConfusionMin:          3,
		Laps:                  engine.LapParams{StepWPM: 10, MaxWPM: 200, Rounds: 3},
		Calibrate:             3,
		Difficulties:          []Difficulty{{Name: "expert", Mistakes: 3}, {Name: "master", Mistakes: 1}},
		SprintSeconds:         []int{15, 30, 60},
		Checkin:               Checkin{SomeLetters: 10},
		Ring:                  Ring{From: 80},
		Skilled:               Skilled{Rounds: 3, WPM: 45, Accuracy: 95},
		ToLearn:               ToLearn{WPM: 20, Accuracy: 90},
		ConfusionShown:        6,
		ConfusionRounds:       20,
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

			Temperature: 0.1,

			MasteryMinSamples: 40,
			MasteryLevel:      80,
			UnmasteredBonus:   0.2,

			StartLetters:   6,
			MinWords:       40,
			RepeatPenalty:  0.3,
			MinWordLetters: 2,
			MaxRepeats:     2,

			PortionWords:  6,
			AheadPortions: 3,
			RecentWords:   24,
			RetryWords:    2,
			RoundPortions: 5,

			RankStart:   200,
			RankStep:    200,
			RankPenalty: 0.5,

			PairBoost:   8,
			FingerShare: 0.3, FingerBoost: 2, OwnedPenalty: 0.3,

			AccWindow: 100,
			AccPrior:  1,
			AccMaster: 0.95,
			AccSlip:   0.90,
		},
		Words: engine.WordParams{
			FloorWords:  10,
			RampLetters: 10000,
		},
		Profile: profile.Params{
			Rounds: 20, MinPresses: 50, WeakRatio: 1.5, WeakMargin: 0.02, Prior: 3,
		},
		Owned: profile.WordParams{Rounds: 60, OwnHits: 3, Slack: 1.1},
		Time: profile.TimeParams{
			Forget: 5 * 24 * time.Hour, Returning: 2,
			Sitting: 30 * time.Minute, TiredRuns: 3, TiredDrop: 3,
			ColdAfter: 6 * time.Hour,
		},
		WeakBoost:  50,
		WordLevels: []int{200, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 25000},
		Levels: levels.Params{
			LevelStart:   1,
			PassAccuracy: 96,
			FailAccuracy: 92,
			FailSpeed:    0.9,
			PassesUp:     3,
			FailsDown:    2,

			WeakRounds:     20,
			WeakMinSamples: 15,
			WeakMissMs:     1000,
			WeakPairs:      3,
		},
	}
}
