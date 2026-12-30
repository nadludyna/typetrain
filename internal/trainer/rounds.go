// A finished round as the page sends it, its checks, and the rounds a mode
// reads back.

package trainer

import (
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"typetrain/internal/engine"
	"typetrain/internal/profile"
	"typetrain/internal/storage"
)

// Result is the end of a round, sent by every mode.
type Result struct {
	ID         string          `json:"id"`   // the browser's round id, the same in every try
	Keys       []engine.Sample `json:"keys"` // every press of the round: kept raw, learned from once
	WPM        float64         `json:"wpm"`
	Accuracy   float64         `json:"accuracy"`
	PerSecond  []int           `json:"perSecond"` // keypresses in each full second, for the consistency
	Length     string          `json:"length"`
	Kind       string          `json:"kind"`
	Difficulty string          `json:"difficulty"` // Practice's, "" for the normal one
	Struck     bool            `json:"struck"`     // the difficulty's mistake limit ended the round, or it is a check that was lost
	Level      int             `json:"level"`      // Practice's word level
}

// Check is what is wrong with the result, "" when nothing is.
func (t *Trainer) Check(res Result) string {
	c := t.Cfg
	switch {
	case len(res.Keys) == 0:
		return "keys: none"
	case res.WPM < 0 || res.WPM > 400 || res.Accuracy < 0 || res.Accuracy > 100:
		return "wpm or accuracy: out of range"
	case len(res.PerSecond) > c.MaxEvents || slices.ContainsFunc(res.PerSecond, func(n int) bool { return n < 0 || n > c.MaxEvents }):
		return "perSecond: out of range"
	case !storage.ValidKind(res.Kind):
		return "kind: unknown kind of round"
	case !c.HasDifficulty(res.Difficulty) || (res.Struck && res.Difficulty == "" && res.Kind != storage.KindCheck):
		return "difficulty: unknown, or a round struck with none"
	case !slices.Contains(c.Lengths, res.Length):
		return "length: unknown round length"
	case !ValidID(res.ID):
		return "id: at most 64 letters, digits and -"
	}
	if msg := t.CheckSamples(res.Keys); msg != "" {
		return "keys: " + msg
	}
	return ""
}

const maxSkipped = 64 // letters: longer than any word

// CheckSamples: each sample is one letter of the alphabet or a space.
func (t *Trainer) CheckSamples(samples []engine.Sample) string {
	if len(samples) > t.Cfg.MaxEvents {
		return "samples: too many"
	}
	for i, s := range samples {
		if utf8.RuneCountInString(s.Char) != 1 || s.Ms < 0 || s.Ms > t.Cfg.MaxKeyMs || s.Errors < 0 {
			return "samples: each needs exactly one char, errors >= 0 and ms from 0 to an hour"
		}
		if s.Typed != "" && (utf8.RuneCountInString(s.Typed) != 1 || s.Errors == 0 || !unicode.IsPrint([]rune(s.Typed)[0])) {
			return "samples: typed is one printable char, and only with errors"
		}
		if s.Char != " " && !strings.Contains(t.Cfg.Alphabet, s.Char) {
			return "samples: " + s.Char + " is not a letter"
		}
		if s.Skipped != "" && (s.Char != " " && i < len(samples)-1 || len(s.Skipped) > maxSkipped || strings.Trim(s.Skipped, t.Cfg.Alphabet) != "") {
			return "samples: skipped is the letters left out of one word, and only on a space or the last press"
		}
	}
	return ""
}

func ValidID(id string) bool {
	return len(id) <= 64 && strings.Trim(id, "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-") == ""
}

// Round is the round to keep for the result, typed in mode.
func (t *Trainer) Round(res Result, mode string) storage.Round {
	r := storage.Round{ID: res.ID, Mode: mode, Kind: res.Kind, Difficulty: res.Difficulty, Struck: res.Struck, Length: res.Length, WPM: res.WPM, Accuracy: res.Accuracy,
		Chars: len(res.Keys), Keys: res.Keys, FinishedAt: time.Now().UTC()}
	if v, ok := engine.Consistency(res.PerSecond, t.Cfg.ConsistencyMinSeconds); ok {
		r.Consistency = &v
	}
	return r
}

// Whole is the rounds that ran to their end. A round its difficulty's mistake limit ended may be two letters long, so
// its speed and accuracy say nothing of the typist: no record, average, goal or word level is read from it. It still
// counts as typed, and its presses teach the letters.
func Whole(rounds []storage.Round) []storage.Round {
	return slices.DeleteFunc(slices.Clone(rounds), func(r storage.Round) bool { return r.Struck })
}

// LastRound is the newest round, word by word.
type LastRound struct {
	storage.Round
	Words []profile.Word `json:"words"`
}

// History is what each mode's stats show of its rounds: the newest, the last ones one by one, and what is counted over
// every one.
type History struct {
	Last   *LastRound      `json:"last,omitempty"` // also one its mistake limit ended; none before the first
	Rounds []storage.Round `json:"rounds"`         // the whole ones (Whole), newest first, without their presses
	Count  int             `json:"count"`
	Best   float64         `json:"best"`  // the highest of the mode's main measure in a whole round, 0 with none
	Today  int             `json:"today"` // the rounds finished since Since
	Since  int64           `json:"since"` // when the typist's day began, in ms, as the page asked (Since)
}

// HistoryOf is the history of these rounds, newest first; recent is the newest of them with their presses. It lists `most`
// of them at most. since is when the typist's day began; main is the mode's main measure: Learn's accuracy, Practice's
// speed.
func HistoryOf(rounds, recent []storage.Round, most int, since int64, main func(storage.Round) float64) History {
	h := History{Rounds: []storage.Round{}, Count: len(rounds), Since: since}
	if len(recent) > 0 {
		h.Last = &LastRound{Round: recent[0].Summary(), Words: profile.Words(recent[0].Keys)}
	}
	for _, r := range rounds {
		if since > 0 && r.FinishedAt.UnixMilli() >= since {
			h.Today++
		}
	}
	for i, r := range Whole(rounds) {
		if i < most {
			h.Rounds = append(h.Rounds, r.Summary())
		}
		h.Best = max(h.Best, main(r))
	}
	return h
}

// Since is when the typist's day began, in ms, as a request for stats says it (?since=): only their browser knows when
// midnight was. 0 when it says none.
func Since(r *http.Request) int64 {
	ms, _ := strconv.ParseInt(r.URL.Query().Get("since"), 10, 64)
	return ms
}

// Keys is the presses of these rounds, one slice per round.
func Keys(rounds []storage.Round) [][]engine.Sample {
	out := make([][]engine.Sample, len(rounds))
	for i, r := range rounds {
		out[i] = r.Keys
	}
	return out
}
