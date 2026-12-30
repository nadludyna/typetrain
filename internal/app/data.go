// A typist's whole data: export to a file, import from one, reset.

package app

import (
	"math"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"typetrain/internal/storage"
	"typetrain/internal/trainer"
)

// File is everything kept of a typist, as Export writes it.
type File struct {
	Progress storage.Progress `json:"progress"`
	Rounds   []storage.Round  `json:"rounds"` // oldest first
}

// Imported is how many rounds an import kept.
type Imported struct {
	Rounds int `json:"rounds"`
}

func registerData(mux *http.ServeMux, t *trainer.Trainer) {
	// an export holds a whole history in memory, as an import does: a few at a time, however many ask. With ?last=n it
	// holds only the n newest rounds
	exports := trainer.OneAtATime(t.Cfg.Limits.ExportsAtOnce, t.Cfg.Limits.ImportWait, func(w http.ResponseWriter, r *http.Request, user string) {
		p, err := t.Store.Progress(user)
		if err != nil {
			trainer.Fail(w, err)
			return
		}
		last, _ := strconv.Atoi(r.URL.Query().Get("last"))
		rounds, err := t.Store.Rounds(user, "", last)
		if err != nil {
			trainer.Fail(w, err)
			return
		}
		slices.Reverse(rounds)
		trainer.JSON(w, File{Progress: p, Rounds: rounds})
	})
	mux.HandleFunc("GET /api/export", t.Route(exports))
	imports := trainer.OneAtATime(t.Cfg.Limits.ImportsAtOnce, t.Cfg.Limits.ImportWait, func(w http.ResponseWriter, r *http.Request, user string) {
		// an export always holds a progress; a file without one is no backup, and taken it would
		// replace everything with nothing
		var in struct {
			Progress *storage.Progress `json:"progress"`
			Rounds   []storage.Round   `json:"rounds"`
		}
		if !trainer.Read(w, r, t.Cfg.MaxImportBytes, &in) {
			return
		}
		if in.Progress == nil {
			trainer.Bad(w, "not a typetrain backup: no progress")
			return
		}
		f := File{Progress: *in.Progress, Rounds: in.Rounds}
		if msg := check(t, f); msg != "" {
			trainer.Bad(w, msg)
			return
		}
		t.Write.Lock()
		defer t.Write.Unlock()
		// a round in the file twice is kept once, as the stores keep it: the answer counts what was kept
		f.Rounds = distinct(f.Rounds)
		if err := t.Store.Import(user, f.Progress, f.Rounds); err != nil {
			trainer.Fail(w, err)
			return
		}
		trainer.JSON(w, Imported{Rounds: len(f.Rounds)})
	})
	mux.HandleFunc("POST /api/import", t.Route(trainer.Limited(t.Cfg.Limits.Imports, imports)))
	mux.HandleFunc("POST /api/reset", t.Route(func(w http.ResponseWriter, r *http.Request, user string) {
		t.Write.Lock()
		defer t.Write.Unlock()
		if err := t.Store.Reset(user); err != nil {
			trainer.Fail(w, err)
			return
		}
		trainer.Done(w)
	}))
}

// check is what is wrong with an imported file, "" when nothing is: nothing
// impossible or foreign reaches the statistics.
func check(t *trainer.Trainer, f File) string {
	letters, laps, levels := len(t.Words.Gen.Order()), t.LastLap(), len(t.Words.Levels)
	p := f.Progress
	if p.Unlocked < 0 || p.Unlocked > letters || p.Lap < 0 || p.Lap > laps {
		return "progress: unlocked or lap out of range"
	}
	// counts, kept as the database's INTEGER: no one opens every letter or starts over two billion times
	if p.Finished < 0 || p.Finished > math.MaxInt32 || p.Restarts < 0 || p.Restarts > math.MaxInt32 {
		return "progress: finished or restarts out of range"
	}
	for c, k := range p.Letters {
		if utf8.RuneCountInString(c) != 1 || (c != " " && !strings.Contains(t.Cfg.Alphabet, c)) {
			return "progress: " + c + " is not a letter"
		}
		if k.Count < 0 || k.TimedCount < 0 || k.TimedCount > k.Count || k.Before < 0 || k.Before > k.Count ||
			k.StartCount < 0 || k.StartCount > k.Count-k.TimedCount || (k.StartCount > 0 && k.StartEMA == 0) || k.StartEMA < 0 || k.StartEMA > t.Cfg.MaxKeyMs ||
			k.ErrEMA < 0 || k.ErrEMA > 1 || k.TimeEMA < 0 || k.TimeEMA > t.Cfg.MaxKeyMs {
			return "progress: impossible numbers for " + c
		}
		// the recent presses the accuracy reads: 1, 2 and 3 right, 0 wrong, no more of them than it looks at
		if len(k.Hits) > t.ParamsOf(p).AccWindow || strings.Trim(k.Hits, "0123") != "" || k.From < 0 || k.From > 100 {
			return "progress: impossible recent presses for " + c
		}
	}
	if len(f.Rounds) > t.Cfg.MaxImportRounds {
		return "rounds: too many"
	}
	future := time.Now().Add(t.Cfg.ImportFutureTolerance)
	for _, r := range f.Rounds {
		switch {
		case r.Mode != storage.ModeLearn && r.Mode != storage.ModePractice:
			return "rounds: unknown mode " + r.Mode
		case r.Mode == storage.ModePractice && (r.Level < 1 || r.Level > levels), r.Mode != storage.ModePractice && r.Level != 0:
			return "rounds: a Practice round has a word level, no other one"
		case r.Fill < 0 || r.Fill > 100 || r.Mode != storage.ModePractice && r.Fill != 0:
			return "rounds: a word level fills from 0 to 100"
		case !t.Cfg.HasDifficulty(r.Difficulty) || (r.Struck && r.Difficulty == "" && r.Kind != storage.KindCheck):
			return "rounds: unknown difficulty, or a round struck with none"
		case r.WPM < 0 || r.WPM > 400 || r.Accuracy < 0 || r.Accuracy > 100 || r.Chars < 0 || r.Chars > t.Cfg.MaxRoundChars:
			return "rounds: wpm, accuracy or chars out of range"
		case r.Consistency != nil && (*r.Consistency < 0 || *r.Consistency > 100):
			return "rounds: consistency out of range"
		case r.Unlocked < 0 || r.Unlocked > letters || r.Lap < 0 || r.Lap > laps:
			return "rounds: unlocked or lap out of range"
		case !storage.ValidKind(r.Kind) || !trainer.ValidID(r.ID):
			return "rounds: unknown kind or a bad id"
		case !t.Cfg.ValidLength(r.Kind, r.Length):
			return "rounds: unknown length " + r.Length
		case r.FinishedAt.After(future):
			return "rounds: finished in the future"
		}
		if msg := t.CheckSamples(r.Keys); msg != "" {
			return "rounds: keys: " + msg
		}
	}
	return ""
}

// distinct is rounds with each id once, the first of them; a round without an id is its own.
func distinct(rounds []storage.Round) []storage.Round {
	seen := make(map[string]bool, len(rounds))
	return slices.DeleteFunc(rounds, func(r storage.Round) bool {
		if r.ID == "" {
			return false
		}
		dup := seen[r.ID]
		seen[r.ID] = true
		return dup
	})
}
