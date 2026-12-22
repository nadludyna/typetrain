package storage

import (
	"fmt"
	"slices"
	"testing"
	"time"

	"typetrain/internal/engine"
)

// The tests every Store passes: run on memory here and on PostgreSQL in
// postgres_test.go.
var storeTests = map[string]func(*testing.T, Store){
	"NewTypist":      testNewTypist,
	"Progress":       testProgress,
	"RoundsOnce":     testRoundsOnce,
	"RoundsByMode":   testRoundsByMode,
	"Reset":          testReset,
	"ResetLearn":     testResetLearn,
	"Import":         testImport,
	"ImportKeepsOld": testImportKeepsOld,
	"TypistsApart":   testTypistsApart,
	"RoundKeepsKeys": testRoundKeepsKeys,
	"LearnChars":     testLearnChars,
	"Heads":          testHeads,
}

func runStoreTests(t *testing.T, fresh func(*testing.T) Store) {
	for name, test := range storeTests {
		t.Run(name, func(t *testing.T) { test(t, fresh(t)) })
	}
}

func TestMemoryStore(t *testing.T) {
	runStoreTests(t, func(*testing.T) Store { return NewMemoryStore() })
}

func (m *MemoryStore) deletedRounds(_ *testing.T, user string) int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.of(user).deleted)
}

const u = "g1"

var at = time.Date(2026, 11, 28, 12, 0, 0, 0, time.UTC)

func round(mode string, wpm float64) Round {
	return Round{Mode: mode, Length: "words-30", WPM: wpm, Accuracy: 97, Chars: 150, FinishedAt: at}
}

func wpms(rounds []Round) string {
	out := ""
	for _, r := range rounds {
		out += fmt.Sprintf("%v ", r.WPM)
	}
	return out
}

func testNewTypist(t *testing.T, s Store) {
	p, err := s.Progress(u)
	if err != nil || p.Unlocked != 0 || p.Lap != 0 || p.Letters == nil || len(p.Letters) != 0 {
		t.Fatalf("a new typist: %+v %v", p, err)
	}
	if rs, err := s.Rounds(u, "", 0); err != nil || len(rs) != 0 {
		t.Fatalf("a new typist has rounds: %v %v", rs, err)
	}
}

func testProgress(t *testing.T, s Store) {
	want := Progress{Letters: map[string]engine.KeyStat{"a": {Count: 3, ErrEMA: 0.1, Hits: "101", Held: true}}, Unlocked: 7, Lap: 2}
	if err := s.Save(u, &want, nil); err != nil {
		t.Fatal(err)
	}
	got, _ := s.Progress(u)
	if got.Unlocked != 7 || got.Lap != 2 || got.Letters["a"] != want.Letters["a"] {
		t.Fatalf("progress: %+v", got)
	}
	got.Letters["b"] = engine.KeyStat{Count: 1}
	if again, _ := s.Progress(u); len(again.Letters) != 1 {
		t.Fatal("a change to a read progress reached the store")
	}
	r := round(ModeLearn, 30)
	s.Save(u, nil, &r)
	if again, _ := s.Progress(u); again.Unlocked != 7 {
		t.Fatalf("a round alone changed the progress: %+v", again)
	}
}

func testRoundsOnce(t *testing.T, s Store) {
	r := round(ModeLearn, 30)
	r.ID = "r-1"
	s.Save(u, nil, &r)
	r.WPM = 99
	s.Save(u, nil, &r)
	rs, _ := s.Rounds(u, "", 0)
	if len(rs) != 1 || rs[0].WPM != 30 {
		t.Fatalf("a round sent twice: %v", wpms(rs))
	}
	if ok, _ := s.HasRound(u, "r-1"); !ok {
		t.Fatal("HasRound misses a kept round")
	}
	if ok, _ := s.HasRound(u, ""); ok {
		t.Fatal("no id is no round")
	}
	plain := round(ModeLearn, 40)
	s.Save(u, nil, &plain)
	s.Save(u, nil, &plain)
	if rs, _ := s.Rounds(u, "", 0); len(rs) != 3 {
		t.Fatalf("rounds without an id are each kept: %d", len(rs))
	}
}

func testRoundsByMode(t *testing.T, s Store) {
	for i, mode := range []string{ModeLearn, ModePractice, FreetypeMode(200), FreetypeMode(1000), ModeLearn} {
		r := round(mode, float64(10*(i+1)))
		s.Save(u, nil, &r)
	}
	for prefix, want := range map[string]string{"": "50 40 30 20 10 ", ModeLearn: "50 10 ", ModePractice: "20 ", FreetypePrefix: "40 30 ", FreetypeMode(200): "30 "} {
		if rs, _ := s.Rounds(u, prefix, 0); wpms(rs) != want {
			t.Errorf("%q: %v, want %v", prefix, wpms(rs), want)
		}
	}
	if rs, _ := s.Rounds(u, "", 2); wpms(rs) != "50 40 " {
		t.Errorf("the last two: %v", wpms(rs))
	}
}

func testReset(t *testing.T, s Store) {
	s.Save(u, &Progress{Unlocked: 9}, &Round{Mode: ModeLearn, Length: "words-30", FinishedAt: at})
	if err := s.Reset(u); err != nil {
		t.Fatal(err)
	}
	p, _ := s.Progress(u)
	rs, _ := s.Rounds(u, "", 0)
	if p.Unlocked != 0 || len(rs) != 0 {
		t.Fatalf("after a reset: %+v, %d rounds", p, len(rs))
	}
}

func testResetLearn(t *testing.T, s Store) {
	for _, mode := range []string{ModeLearn, ModePractice, FreetypeMode(200)} {
		r := round(mode, 30)
		letters := map[string]engine.KeyStat{"a": {Count: 40, ErrEMA: 0.1, TimeEMA: 210, TimedCount: 30, Held: true, Hits: "101", Slipped: true}}
		s.Save(u, &Progress{Letters: letters, Unlocked: 9, Lap: 3, Finished: 2, Restarts: 4}, &r)
	}
	if err := s.ResetLearn(u); err != nil {
		t.Fatal(err)
	}
	p, _ := s.Progress(u)
	var left []string
	rs, _ := s.Rounds(u, "", 0)
	for _, r := range rs {
		left = append(left, r.Mode)
	}
	slices.Sort(left)
	if p.Unlocked != 0 || !slices.Equal(left, []string{FreetypeMode(200), ModePractice}) {
		t.Fatalf("Learn starts over, Practice's and Freetype's rounds stay: %+v, %v", p, left)
	}
	if want := (engine.KeyStat{Count: 40, ErrEMA: 0.1, TimeEMA: 210, TimedCount: 30, Held: true, Before: 40}); p.Lap != 3 || p.Letters["a"] != want {
		t.Fatalf("Practice keeps its goal and what it knows of a letter: %+v, want %+v", p, want)
	}
	if p.Finished != 2 || p.Restarts != 5 {
		t.Fatalf("starting over keeps the finishes and counts itself: %+v", p)
	}
	s.ResetLearn("someone new")
	if p, _ := s.Progress("someone new"); p.Restarts != 1 {
		t.Fatalf("a typist with no progress yet starts over once: %+v", p)
	}
}

func testImport(t *testing.T, s Store) {
	old := round(ModeLearn, 1)
	s.Save(u, &Progress{Unlocked: 3}, &old)
	in := []Round{round(ModeLearn, 10), round(FreetypeMode(200), 20)}
	in[0].ID, in[1].ID = "a", "a" // the second is the first sent again
	if err := s.Import(u, Progress{Unlocked: 12, Letters: map[string]engine.KeyStat{"e": {Count: 5}}}, in); err != nil {
		t.Fatal(err)
	}
	p, _ := s.Progress(u)
	rs, _ := s.Rounds(u, "", 0)
	if p.Unlocked != 12 || p.Letters["e"].Count != 5 || wpms(rs) != "10 " {
		t.Fatalf("import replaces all: %+v, %v", p, wpms(rs))
	}
}

// keepsDeleted is a Store that can count the rounds an import marked deleted;
// each store's test file gives it the method.
type keepsDeleted interface {
	deletedRounds(t *testing.T, user string) int
}

// An import by mistake must not lose the history for good: the rounds it
// replaces stay in the store, marked deleted, and no read returns them.
func testImportKeepsOld(t *testing.T, s Store) {
	old, gone := round(ModeLearn, 1), round(ModeLearn, 2)
	old.ID, gone.ID = "a", "gone"
	s.Save(u, nil, &old)
	s.Save(u, nil, &gone)
	file := []Round{round(ModeLearn, 10), round(ModePractice, 20)}
	file[0].ID = "a" // the id of a round the import replaces
	// The same file twice: each import marks the live rounds deleted.
	for i, deleted := range []int{2, 4} {
		if err := s.Import(u, Progress{Unlocked: 12}, file); err != nil {
			t.Fatalf("import %d: %v", i+1, err)
		}
		if rs, _ := s.Rounds(u, "", 0); wpms(rs) != "20 10 " {
			t.Fatalf("import %d: rounds %v", i+1, wpms(rs))
		}
		if ok, _ := s.HasRound(u, "a"); !ok {
			t.Fatalf("import %d: the imported round a is missing", i+1)
		}
		if ok, _ := s.HasRound(u, "gone"); ok {
			t.Fatalf("import %d: a deleted round still counts as kept", i+1)
		}
		if n := s.(keepsDeleted).deletedRounds(t, u); n != deleted {
			t.Fatalf("import %d: %d rounds kept as deleted, want %d", i+1, n, deleted)
		}
	}
	again := round(ModeLearn, 30)
	again.ID = "gone"
	s.Save(u, nil, &again)
	if rs, _ := s.Rounds(u, "", 0); wpms(rs) != "30 20 10 " {
		t.Fatalf("a round with a deleted round's id is not saved: %v", wpms(rs))
	}
	if err := s.Reset(u); err != nil {
		t.Fatal(err)
	}
	if n := s.(keepsDeleted).deletedRounds(t, u); n != 0 {
		t.Fatalf("a reset the typist asked for keeps %d deleted rounds", n)
	}
}

func testTypistsApart(t *testing.T, s Store) {
	r := round(ModeLearn, 30)
	s.Save(u, &Progress{Unlocked: 8}, &r)
	if p, _ := s.Progress("g2"); p.Unlocked != 0 {
		t.Fatal("another typist sees the progress")
	}
	if rs, _ := s.Rounds("g2", "", 0); len(rs) != 0 {
		t.Fatal("another typist sees the rounds")
	}
	s.Reset("g2")
	if rs, _ := s.Rounds(u, "", 0); len(rs) != 1 {
		t.Fatal("another typist's reset deleted the rounds")
	}
}

func testRoundKeepsKeys(t *testing.T, s Store) {
	cons := 87.5
	r := Round{ID: "k", Mode: ModePractice, Kind: KindWeak, Difficulty: "master", Struck: true, Level: 3, Lap: 2, Length: "words-30", WPM: 55.5,
		Accuracy: 96, Chars: 3, Consistency: &cons, Unlocked: 26, FinishedAt: at,
		Keys: []engine.Sample{{Char: "a", Ms: 120}, {Char: "b", Errors: 1, Ms: 300, Typed: "v"}}}
	s.Save(u, nil, &r)
	rs, _ := s.Rounds(u, "", 0)
	got := rs[0]
	if got.ID != "k" || got.Kind != KindWeak || got.Difficulty != "master" || !got.Struck || got.Level != 3 || got.Lap != 2 || got.WPM != 55.5 || *got.Consistency != 87.5 ||
		got.Unlocked != 26 || !got.FinishedAt.Equal(at) || !slices.Equal(got.Keys, r.Keys) {
		t.Fatalf("round read back: %+v", got)
	}
}

// LearnChars sums in the store what summing Rounds by hand gives: the chars
// of the live Learn rounds that ended with at least that many letters open.
func testLearnChars(t *testing.T, s Store) {
	typed := func(mode string, unlocked, chars int) Round {
		r := round(mode, 30)
		r.Unlocked, r.Chars = unlocked, chars
		return r
	}
	if n, err := s.LearnChars(u, 26); err != nil || n != 0 {
		t.Fatalf("a new typist: %d %v", n, err)
	}
	replaced := typed(ModeLearn, 26, 1000)
	s.Save(u, nil, &replaced)
	s.Import(u, Progress{}, []Round{typed(ModeLearn, 26, 10), typed(ModeLearn, 25, 20), typed(ModeLearn, 27, 40), typed(ModePractice, 30, 80)})
	other := typed(ModeLearn, 26, 160)
	s.Save("g2", nil, &other)
	want := 0
	rs, _ := s.Rounds(u, ModeLearn, 0)
	for _, r := range rs {
		if r.Unlocked >= 26 {
			want += r.Chars
		}
	}
	if n, err := s.LearnChars(u, 26); err != nil || n != want || n != 50 {
		t.Fatalf("LearnChars = %d %v, the rounds sum to %d, want 50", n, err, want)
	}
}

func TestFreetypeList(t *testing.T) {
	if n, ok := FreetypeList(FreetypeMode(1000)); !ok || n != 1000 {
		t.Errorf("FreetypeList = %d, %v", n, ok)
	}
	for _, bad := range []string{"", ModeLearn, "freetype-", "freetype-0", "freetype-01", "freetype-1000-long"} {
		if _, ok := FreetypeList(bad); ok {
			t.Errorf("%q is no Freetype list", bad)
		}
	}
}

// An import holds the store for everyone: the largest backup the server takes
// (config.MaxImportRounds, 50 000 rounds) must go in at once, not in a time
// that grows with the square of its rounds.
func TestMemoryStore_LargestImportIsQuick(t *testing.T) {
	rounds := make([]Round, 50000)
	for i := range rounds {
		rounds[i] = round(ModeLearn, 30)
		rounds[i].ID = fmt.Sprintf("r%d", i)
	}
	rounds[1].ID = rounds[0].ID // a round sent twice is still kept once
	s := NewMemoryStore()
	start := time.Now()
	if err := s.Import(u, Progress{}, rounds); err != nil {
		t.Fatal(err)
	}
	if took := time.Since(start); took > time.Second {
		t.Fatalf("50 000 rounds took %v to import", took)
	}
	if rs, _ := s.Rounds(u, "", 0); len(rs) != len(rounds)-1 {
		t.Fatalf("%d rounds kept, want %d", len(rs), len(rounds)-1)
	}
}

// Heads are the rounds Rounds gives, without their presses, and never a round an import replaced.
func testHeads(t *testing.T, s Store) {
	keys := []engine.Sample{{Char: "a", Ms: 120}}
	old := Round{ID: "old", Mode: ModeLearn, Length: "words-30", WPM: 20, FinishedAt: at, Keys: keys}
	s.Save(u, nil, &old)
	s.Import(u, Progress{}, []Round{{ID: "a", Mode: ModeLearn, Length: "words-30", WPM: 30, FinishedAt: at, Keys: keys}})
	for _, r := range []Round{
		{ID: "b", Mode: ModePractice, Level: 1, Length: "words-30", WPM: 40, FinishedAt: at, Keys: keys},
		{ID: "c", Mode: ModeLearn, Length: "words-30", WPM: 50, FinishedAt: at, Keys: keys},
	} {
		s.Save(u, nil, &r)
	}
	heads, _ := s.Heads(u, ModeLearn)
	full, _ := s.Rounds(u, ModeLearn, 0)
	if wpms(heads) != "50 30 " || wpms(heads) != wpms(full) {
		t.Fatalf("heads %q, rounds %q: the same rounds, newest first, the replaced one left out", wpms(heads), wpms(full))
	}
	for _, h := range heads {
		if h.Keys != nil {
			t.Fatalf("a head with its presses: %+v", h)
		}
	}
	if full[0].Keys == nil {
		t.Fatal("Heads took the presses off the rounds themselves")
	}
}
