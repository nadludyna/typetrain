package overview

import (
	"reflect"
	"testing"
	"time"

	"typetrain/internal/storage"
)

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestDays(t *testing.T) {
	learn := func(when string, open int, learnt string) storage.Round {
		return storage.Round{Mode: storage.ModeLearn, FinishedAt: at(when), WPM: 20, Accuracy: 90, Chars: 100, Unlocked: open, Learnt: learnt}
	}
	practice := func(when string, level int, wpm float64) storage.Round {
		return storage.Round{Mode: storage.ModePractice, FinishedAt: at(when), WPM: wpm, Accuracy: 96, Chars: 200, Level: level}
	}
	order := []string{"s", "a", "l", "d"}
	got := days([]storage.Round{
		learn("2026-12-30T10:00:00Z", 3, "s"),
		learn("2026-12-30T10:05:00Z", 3, ""),
		learn("2026-12-30T10:10:00Z", 4, ""), // as it was kept before rounds said what they finished
		learn("2026-12-31T10:00:00Z", 4, ""),
	}, order, time.UTC)
	want := []Day{
		{Date: "2026-12-30", Minutes: 3, WPM: 20, Accuracy: 90, Letters: []string{"s", "l"}},
		{Date: "2026-12-31", Minutes: 1, WPM: 20, Accuracy: 90, Letters: []string{}},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("Learn: got  %+v\nwant %+v", got, want)
	}
	rounds := []storage.Round{
		practice("2026-12-30T23:30:00Z", 1, 40),
		practice("2026-12-31T10:10:00Z", 1, 40),
		practice("2026-12-31T10:20:00Z", 2, 50),
		{Mode: storage.ModePractice, FinishedAt: at("2026-12-31T10:30:00Z"), WPM: 200, Struck: true, Level: 2, Chars: 10},
	}
	got = days(rounds, order, time.UTC)
	want = []Day{
		{Date: "2026-12-30", Minutes: 1, WPM: 40, Accuracy: 96, Letters: []string{}},
		{Date: "2026-12-31", Minutes: 1.8, WPM: 45, Accuracy: 96, Letters: []string{}, Level: 2},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("Practice: got  %+v\nwant %+v", got, want)
	}
	// in Kyiv the round of 23:30 belongs to the next day
	if got = days(rounds, order, time.FixedZone("", 2*60*60)); len(got) != 1 || got[0].WPM != 43.3 {
		t.Errorf("two hours east: %+v", got)
	}
	if none := days(nil, order, time.UTC); none == nil || len(none) != 0 {
		t.Errorf("no rounds: %v", none)
	}
}
