package app

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"typetrain/internal/config"
	"typetrain/internal/storage"
)

// The whole program over HTTP, one guest per test unless a test asks for two.

func newApp(t *testing.T) http.Handler {
	t.Helper()
	h, _, err := New(storage.NewMemoryStore(), true)
	if err != nil {
		t.Fatal(err)
	}
	return h
}

func callAs(t *testing.T, h http.Handler, guest, method, path, body string) (int, map[string]any) {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.AddCookie(&http.Cookie{Name: "tt_guest", Value: guest})
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	out := map[string]any{}
	json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out
}

func call(t *testing.T, h http.Handler, method, path, body string) (int, map[string]any) {
	t.Helper()
	return callAs(t, h, "guest-1", method, path, body)
}

func get(m map[string]any, path ...string) any {
	var v any = m
	for _, k := range path {
		v = v.(map[string]any)[k]
	}
	return v
}

// presses is n clean presses of each letter, 200 ms apart.
func presses(letters string, n int) string {
	var keys []string
	for range n {
		for _, c := range letters {
			keys = append(keys, fmt.Sprintf(`{"char":%q,"errors":0,"ms":200}`, string(c)))
		}
	}
	return "[" + strings.Join(keys, ",") + "]"
}

func result(keys string, extra string) string {
	return `{"keys":` + keys + `,"wpm":30,"accuracy":100,"length":"words-30","perSecond":[5,5,5,5,5,5]` + extra + `}`
}

// onePractice is a file with one Practice round and nothing else.
var onePractice = `{"progress":{"letters":{},"unlocked":6},"rounds":[{"id":"p-1","mode":"practice","level":1,"length":"time-30",` +
	`"wpm":60,"accuracy":99,"chars":3,"consistency":85,"finishedAt":"2026-01-02T03:04:05Z","keys":` + presses("the", 1) + `}]}`

func importOnePractice(t *testing.T, h http.Handler) {
	t.Helper()
	if code, out := call(t, h, "POST", "/api/import", onePractice); code != 200 || out["rounds"] != 1.0 {
		t.Fatalf("a file with one Practice round imports: %d %v", code, out)
	}
}

func TestLearnRound(t *testing.T) {
	h := newApp(t)
	code, out := call(t, h, "POST", "/api/learn/portion", `{"start":true}`)
	portions := out["words"].([]any)
	if code != 200 || len(portions) != 4 {
		t.Fatalf("a round starts with the portion and three waiting (three lines of text): %d %v", code, out)
	}
	for _, p := range portions {
		words := p.([]any)
		if len(words) != 6 {
			t.Fatalf("a portion has 6 words: %v", words)
		}
		for _, w := range words {
			if strings.Trim(w.(string), "saldfe") != "" {
				t.Fatalf("%q has a locked letter", w)
			}
		}
	}
	body := result(presses("saldfe", 30), `,"id":"r1"`)
	if code, out := call(t, h, "POST", "/api/learn/results", body); code != 200 || out["newLetter"] != "" {
		t.Fatalf("a usual round opens no letter: %d %v", code, out)
	}
	body = result(presses("saldfe", 1), `,"id":"r2","kind":"check"`)
	if code, out := call(t, h, "POST", "/api/learn/results", body); code != 200 || out["newLetter"] != "t" {
		t.Fatalf("every letter is mastered, so the check opens the next one: %d %v", code, out)
	}
	if _, out := call(t, h, "POST", "/api/learn/results", body); out["newLetter"] != "" || out["unlocked"] != 7.0 {
		t.Fatalf("the same round sent again opens nothing more: %v", out)
	}
	_, st := call(t, h, "GET", "/api/learn/stats", "")
	if get(st, "history", "count") != 2.0 || st["unlocked"] != 7.0 || len(st["letters"].([]any)) != 26 {
		t.Fatalf("a round sent twice is kept and learned once: %v", st["history"])
	}
	if letter := st["letters"].([]any)[0].(map[string]any); letter["char"] != "s" || letter["count"] != 31.0 || letter["open"] != true {
		t.Fatalf("the first letter: %v", letter)
	}
	_, next := call(t, h, "POST", "/api/learn/portion", `{"start":true}`)
	if next["focus"] != "t" || st["focus"] != "t" {
		t.Fatalf("the stats name the letter the next round leans on: stats %v, round %v, want t", st["focus"], next["focus"])
	}
}

func TestLearnCheckin(t *testing.T) {
	h := newApp(t)
	if code, out := call(t, h, "POST", "/api/learn/checkin", `{"answer":"yes"}`); code != 200 || out["unlocked"] != 10.0 {
		t.Fatalf("yes opens ten letters: %d %v", code, out)
	}
	if code, _ := call(t, h, "POST", "/api/learn/checkin", `{"answer":"maybe"}`); code != 400 {
		t.Fatal("an unknown answer")
	}
	other := newApp(t)
	call(t, other, "POST", "/api/learn/results", result(presses("s", 1), ""))
	if _, out := call(t, other, "POST", "/api/learn/checkin", `{"answer":"yes"}`); out["unlocked"] != 6.0 {
		t.Fatalf("after a round the answer changes nothing: %v", out)
	}
}

// A letter's accuracy starts at 0 %, a right press adds 5 and a miss takes 10; the check comes when every open one has
// been at 100 %.
func TestLearnAccuracy(t *testing.T) {
	h := newApp(t)
	first := func() (level, done any) {
		_, st := call(t, h, "GET", "/api/learn/stats", "")
		if st["gain"] != 5.0 || st["loss"] != 10.0 {
			t.Fatalf("what a press changes: +%v, -%v", st["gain"], st["loss"])
		}
		l := st["letters"].([]any)[0].(map[string]any)
		return l["level"], l["done"]
	}
	round := func(keys string) any {
		_, out := call(t, h, "POST", "/api/learn/results", result(keys, ""))
		return out["newLetter"]
	}
	ready := func() any {
		_, st := call(t, h, "GET", "/api/learn/stats", "")
		return get(st, "check", "ready")
	}
	if level, done := first(); level != 0.0 || done != false {
		t.Fatalf("before the first press: %v, %v", level, done)
	}
	for range 19 { // short rounds, before the usual time is known
		round(presses("saldfe", 1))
	}
	if level, done := first(); level != 95.0 || done != false || ready() != false {
		t.Fatalf("after 19 right presses: %v, %v", level, done)
	}
	round(strings.Replace(presses("s", 1), `"errors":0`, `"errors":1`, 1))
	if level, _ := first(); level != 85.0 {
		t.Fatalf("after a miss: %v", level)
	}
	if round(presses("aldfe", 1)); ready() != false {
		t.Fatal("the check is ready, and s is not at 100 yet")
	}
	if opened := round(presses("s", 3)); opened != "" || ready() != true {
		t.Fatalf("every open letter has been at 100, so the check is next: %q opened", opened)
	}
}

// The check opens the next letter. One that is lost opens none and makes the next one easier: a slower caret, one more
// life. Before every letter is mastered a check opens nothing.
func TestLearnCheck(t *testing.T) {
	h := newApp(t)
	send := func(keys, more string) any {
		code, out := call(t, h, "POST", "/api/learn/results", result(keys, more))
		if code != 200 {
			t.Fatalf("%d %v", code, out)
		}
		return out["newLetter"]
	}
	check := func() (ready, wpm, lives any) {
		_, st := call(t, h, "GET", "/api/learn/stats", "")
		return get(st, "check", "ready"), get(st, "check", "wpm"), get(st, "check", "lives")
	}
	const passed, lost = `,"kind":"check"`, `,"kind":"check","struck":true`
	if _, wpm, _ := check(); wpm != 0.0 {
		t.Fatalf("no round yet, so no speed to race: %v", wpm)
	}
	if opened := send(presses("s", 2), passed); opened != "" {
		t.Fatalf("a check before its time opened %v", opened)
	}
	send(presses("saldfe", 30), "")
	if ready, wpm, lives := check(); ready != true || wpm != 30.0 || lives != 3.0 {
		t.Fatalf("the first check: %v, %v wpm, %v lives", ready, wpm, lives)
	}
	if opened := send(presses("saldfe", 1), lost); opened != "" {
		t.Fatalf("a check that was lost opened %v", opened)
	}
	if ready, wpm, lives := check(); ready != true || wpm != 27.9 || lives != 4.0 {
		t.Fatalf("after one lost: %v, %v wpm, %v lives", ready, wpm, lives)
	}
	if opened := send(presses("saldfe", 1), passed); opened != "t" {
		t.Fatalf("a check that was passed opened %q", opened)
	}
	if ready, wpm, lives := check(); ready != false || wpm != 30.0 || lives != 3.0 {
		t.Fatalf("a new letter starts the checks over: %v, %v wpm, %v lives", ready, wpm, lives)
	}
	_, out := call(t, h, "POST", "/api/learn/portion", `{"start":true,"kind":"check"}`)
	if out["focus"] != "t" {
		t.Errorf("a check has the newest letter in it: %v", out["focus"])
	}
	for _, path := range []string{"portion", "results"} {
		if code, _ := call(t, h, "POST", "/api/practice/"+path, result(presses("s", 1), `,"level":1,"kind":"check"`)); code != 400 {
			t.Errorf("Reinforce took a check at %s: %d", path, code)
		}
	}
}

// The stats bring the last round back word by word, a word left in the middle or cut off by the end whole.
func TestStatsBringTheLastRoundsWords(t *testing.T) {
	keys := `[{"char":"a","errors":0,"ms":0},{"char":" ","errors":0,"ms":200,"skipped":"s"},{"char":"i","errors":1,"ms":200,"typed":"o"},{"char":"t","errors":0,"ms":200,"skipped":"s"}]`
	for mode, more := range map[string]string{"learn": "", "practice": `,"level":1`} {
		h := newApp(t)
		if _, st := call(t, h, "GET", "/api/"+mode+"/stats", ""); get(st, "history", "last") != nil {
			t.Errorf("%s: a last round before the first one: %v", mode, get(st, "history", "last"))
		}
		if code, out := call(t, h, "POST", "/api/"+mode+"/results", result(keys, more)); code != 200 {
			t.Fatalf("%s: %d %v", mode, code, out)
		}
		_, st := call(t, h, "GET", "/api/"+mode+"/stats", "")
		if got := fmt.Sprint(get(st, "history", "last", "words")); got != "[map[accuracy:67 word:as wpm:60] map[accuracy:50 word:its wpm:60]]" {
			t.Errorf("%s: the words %s", mode, got)
		}
	}
}

func TestLearnRejects(t *testing.T) {
	h := newApp(t)
	for _, body := range []string{
		result(`[{"char":"ж","errors":0,"ms":1}]`, ""),
		result(`[{"char":"s","errors":0,"ms":1,"skipped":"ad"},{"char":"s","errors":0,"ms":1}]`, ""),
		result(presses("s", 1), `,"kind":"weak"`),
		result(presses("s", 1), `,"level":2`),
		strings.Replace(result(presses("s", 1), ""), "words-30", "words-31", 1),
		result(presses("s", 1), `,"id":"no spaces"`),
		`{"keys":[`,
	} {
		if code, _ := call(t, h, "POST", "/api/learn/results", body); code != 400 {
			t.Errorf("%.60s: %d, want 400", body, code)
		}
	}
}

func TestPractice(t *testing.T) {
	h := newApp(t)
	if code, _ := call(t, h, "POST", "/api/practice/portion", `{"start":true}`); code != 400 {
		t.Fatal("Practice needs a word level")
	}
	if code, _ := call(t, h, "POST", "/api/practice/portion", `{"start":true,"level":1,"kind":"weak"}`); code != 400 {
		t.Fatal("a round kind Practice does not make")
	}
	if code, _ := call(t, h, "POST", "/api/practice/portion", `{"start":true,"level":1,"kind":"sprint"}`); code != 400 {
		t.Fatal("a sprint: only the rounds typed before are kept")
	}
	code, out := call(t, h, "POST", "/api/practice/portion", `{"start":true,"level":1}`)
	if code != 200 || len(out["words"].([]any)) != 4 {
		t.Fatalf("portions: %d %v", code, out)
	}
	if code, _ := call(t, h, "POST", "/api/practice/portion", `{"start":true,"level":1,"kind":"chase"}`); code != 200 {
		t.Fatal("a chase")
	}
	pass := result(presses("the", 3), `,"level":1,"wpm":45,"accuracy":99`)
	for i := range 3 {
		if code, out := call(t, h, "POST", "/api/practice/results", pass); code != 200 {
			t.Fatalf("round %d: %d %v", i, code, out)
		}
	}
	_, st := call(t, h, "GET", "/api/practice/stats", "")
	// the words the page names when it shows the new level: the most common ones over the first 200
	if words, _ := st["newWords"].([]any); len(words) != 8 || words[0] == "the" {
		t.Fatalf("new words: %v", st["newWords"])
	}
	// and, the typist's first three, set the goal where they are: 40, the step under 45 wpm
	if get(st, "standing", "level") != 2.0 || get(st, "standing", "moved") != 1.0 || st["goal"] != 40.0 {
		t.Fatalf("three rounds over the goal move the level up: %v, goal %v", st["standing"], st["goal"])
	}
	if _, learn := call(t, h, "GET", "/api/learn/stats", ""); get(learn, "history", "count") != 0.0 {
		t.Fatal("Practice's rounds are not Learn's")
	}
}

// A round of 15 or 60 words is a usual round: it is saved and moves the word level.
func TestPracticeTakesEveryLengthInWords(t *testing.T) {
	for _, length := range []string{"words-15", "words-60"} {
		h := newApp(t)
		round := strings.Replace(result(presses("the", 3), `,"level":1,"wpm":45,"accuracy":99`), "words-30", length, 1)
		for i := range 3 {
			if code, out := call(t, h, "POST", "/api/practice/results", round); code != 200 {
				t.Fatalf("%s, round %d: %d %v", length, i, code, out)
			}
		}
		if _, st := call(t, h, "GET", "/api/practice/stats", ""); get(st, "standing", "level") != 2.0 {
			t.Fatalf("three rounds of %s over the goal move the level up: %v", length, st["standing"])
		}
	}
}

// slowPair is n times the word, its second letter slow after the first: these two are the one slow pair.
func slowPair(word string, n int) string {
	var keys []string
	for range n {
		for i, c := range word {
			ms := 200
			if i == 1 {
				ms = 600
			}
			keys = append(keys, fmt.Sprintf(`{"char":%q,"errors":0,"ms":%d}`, string(c), ms))
		}
	}
	return "[" + strings.Join(keys, ",") + "]"
}

// pairsOf is the pairs an answer names, each as JSON.
func pairsOf(answer map[string]any) string {
	out, _ := json.Marshal(answer["pairs"])
	return string(out)
}

func TestPracticeRoundNamesTheSlowPairsItBringsMoreOf(t *testing.T) {
	h := newApp(t)
	next := func(kind string) string {
		t.Helper()
		code, out := call(t, h, "POST", "/api/practice/portion", fmt.Sprintf(`{"start":true,"level":1,"kind":%q}`, kind))
		if code != 200 {
			t.Fatalf("a round: %d %v", code, out)
		}
		return pairsOf(out)
	}
	finish := func(more string) string {
		t.Helper()
		code, out := call(t, h, "POST", "/api/practice/results", result(slowPair("the", 20), `,"level":1`+more))
		if code != 200 {
			t.Fatalf("results: %d %v", code, out)
		}
		return pairsOf(out)
	}
	if got := next(""); got != "[]" {
		t.Errorf("nothing is known yet: %s", got)
	}
	if got := finish(""); got != "[]" {
		t.Errorf("the round had no slow pairs to bring more of: %s", got)
	}
	if got := next(""); got != `[{"cost":600,"pair":"th"}]` {
		t.Errorf("the next round brings more of th: %s", got)
	}
	if got := finish(""); got != `[{"now":600,"pair":"th","was":600}]` {
		t.Errorf("what the round did with th: %s", got)
	}
	if got := next("chase"); got != `[{"cost":600,"pair":"th"}]` {
		t.Errorf("a chase has the words of a usual round: %s", got)
	}
}

// A pair typed as fast as any other and often mistyped is a slow one by its mistakes: they are what the page is told, not a
// time that nobody has typed.
func TestPracticeRoundSaysThePairsMistakes(t *testing.T) {
	h := newApp(t)
	round := func(missed int) string {
		t.Helper()
		var keys []string
		for i := range 20 {
			for _, c := range "the" {
				wrong := ""
				if c == 'h' && i < missed {
					wrong = `,"typed":"g"`
				}
				keys = append(keys, fmt.Sprintf(`{"char":%q,"errors":%d,"ms":200%s}`, string(c), min(1, len(wrong)), wrong))
			}
		}
		code, out := call(t, h, "POST", "/api/practice/results", result("["+strings.Join(keys, ",")+"]", `,"level":1`))
		if code != 200 {
			t.Fatalf("results: %d %v", code, out)
		}
		return pairsOf(out)
	}
	round(5)
	_, out := call(t, h, "POST", "/api/practice/portion", `{"start":true,"level":1}`)
	if got := pairsOf(out); got != `[{"cost":5,"misses":true,"pair":"th"}]` {
		t.Errorf("the next round brings more of th for its mistakes: %s", got)
	}
	if got := round(2); got != `[{"misses":true,"now":2,"pair":"th","was":5}]` {
		t.Errorf("what the round did with th: %s", got)
	}
}

// A round goes by the last rounds of both modes, so after enough rounds of Learn its slow pairs are Learn's.
func TestPracticeRoundReadsTheRoundsOfBothModes(t *testing.T) {
	h := newApp(t)
	for range 3 {
		call(t, h, "POST", "/api/practice/results", result(slowPair("the", 20), `,"level":1`))
	}
	for range config.Default().Engine.Rounds {
		call(t, h, "POST", "/api/learn/results", result(slowPair("sad", 20), ""))
	}
	_, out := call(t, h, "POST", "/api/practice/portion", `{"start":true,"level":5}`)
	if got := pairsOf(out); got != `[{"cost":600,"pair":"sa"}]` {
		t.Fatalf("%s, want sa alone", got)
	}
}

func TestPracticeGoalWaitsForTheRounds(t *testing.T) {
	h := newApp(t)
	mastered := presses("abcdefghijklmnopqrstuvwxyz", 40)
	round := func(wpm int) float64 {
		t.Helper()
		code, out := call(t, h, "POST", "/api/practice/results", result(mastered, fmt.Sprintf(`,"level":1,"wpm":%d,"accuracy":100`, wpm)))
		if code != 200 {
			t.Fatalf("round: %d %v", code, out)
		}
		return out["newGoal"].(float64)
	}
	if got := round(20); got != 0 {
		t.Fatalf("every letter is mastered, but a 20 wpm round must not step the goal up to %v", got)
	}
	// the next goal is 40 wpm, and three rounds in a row must reach it: near it is not at it
	for i, wpm := range []int{36, 36, 36, 40, 40} {
		if got := round(wpm); got != 0 {
			t.Fatalf("round %d at %d wpm: the goal stepped to %v", i+2, wpm, got)
		}
	}
	if got := round(40); got != 40 {
		t.Fatalf("three rounds at the next goal step it up to 40 wpm, got %v", got)
	}
}

// The goal stays at the typist's own speed: over it, half of their rounds would fail and the word level would fall. Good
// rounds, up to three in a row, come close to the next goal by chance.
func TestPracticeGoalDoesNotRunAway(t *testing.T) {
	h := newApp(t)
	mastered := presses("abcdefghijklmnopqrstuvwxyz", 40)
	for i, wpm := range []int{71, 72, 70, 75, 73, 76, 69, 74, 72, 78, 73, 75, 80, 72, 77, 81, 74} {
		code, out := call(t, h, "POST", "/api/practice/results", result(mastered, fmt.Sprintf(`,"level":1,"wpm":%d,"accuracy":100`, wpm)))
		if code != 200 {
			t.Fatalf("round: %d %v", code, out)
		}
		if goal := out["newGoal"].(float64); goal > 70 {
			t.Fatalf("round %d at %d wpm: a typist of about 74 wpm has the goal %v", i+1, wpm, goal)
		}
	}
	_, st := call(t, h, "GET", "/api/practice/stats", "")
	if st["goal"] != 70.0 {
		t.Errorf("the goal is %v, want 70", st["goal"])
	}
}

// A goal out of reach (picked by hand on an older page, or reached before a long break) comes down to where the typist is
// after three rounds in a row too slow for it. One round near it, or a chase between, changes nothing.
func TestPracticeGoalComesDown(t *testing.T) {
	few := presses("sad", 3) // too few presses for any letter to be mastered: the laps' own step up stays out
	for _, c := range []struct {
		name  string
		wpms  []int
		chase bool // one between the rounds
		want  string
	}{
		{"far under the goal", []int{52, 55, 61, 52, 55, 61}, false, "[0 0 0 0 0 50]"},
		{"a little too slow for it", []int{89, 88, 89, 89, 88, 89}, false, "[0 0 0 0 0 80]"},
		{"under the first goal", []int{20, 21, 22, 20, 21, 22}, false, "[0 0 0 0 0 30]"},
		{"one round near it", []int{52, 55, 91, 61, 52, 55, 61}, false, "[0 0 0 0 0 0 0]"},
		{"a chase does not count", []int{52, 55, 61, 52, 55, 61}, true, "[0 0 0 0 0 50]"},
	} {
		h := newApp(t)
		past := `{"mode":"practice","level":1,"lap":7,"length":"words-30","wpm":100,"accuracy":100,"chars":3,"finishedAt":"2026-01-0%dT10:00:00Z","keys":` + few + `}`
		file := fmt.Sprintf(`{"progress":{"letters":{},"unlocked":6,"lap":7},"rounds":[`+past+","+past+","+past+`]}`, 1, 2, 3)
		if code, out := call(t, h, "POST", "/api/import", file); code != 200 {
			t.Fatalf("import: %d %v", code, out)
		}
		var goals []any
		round := func(wpm int, more string) any {
			t.Helper()
			code, out := call(t, h, "POST", "/api/practice/results", result(few, fmt.Sprintf(`,"level":1,"wpm":%d,"accuracy":100%s`, wpm, more)))
			if code != 200 {
				t.Fatalf("round: %d %v", code, out)
			}
			return out["newGoal"]
		}
		for _, wpm := range c.wpms {
			if c.chase {
				if got := round(40, `,"kind":"chase","length":"time-20"`); got != 0.0 {
					t.Errorf("%s: a chase set the goal to %v", c.name, got)
				}
			}
			goals = append(goals, round(wpm, ""))
		}
		if got := fmt.Sprint(goals); got != c.want {
			t.Errorf("%s: goals after each round %s, want %s", c.name, got, c.want)
		}
	}
}

// The letters reach the goal one after another, not all at once, whether or not Learn has every letter open.
func TestPracticeGoalStepsUpAlikeAtEveryStageOfLearn(t *testing.T) {
	missed := strings.ReplaceAll(presses("abcdefghijklm", 10), `"errors":0`, `"errors":1`)
	for _, open := range []int{6, 26} {
		h := newApp(t)
		if code, out := call(t, h, "POST", "/api/import", fmt.Sprintf(`{"progress":{"letters":{},"unlocked":%d},"rounds":[]}`, open)); code != 200 {
			t.Fatalf("import: %d %v", code, out)
		}
		var goals []any
		for _, keys := range []string{presses("abcdefghijklm", 40), presses("nopqrstuvwxyz", 40), missed} {
			code, out := call(t, h, "POST", "/api/practice/results", result(keys, `,"level":1,"wpm":40,"accuracy":100`))
			if code != 200 {
				t.Fatalf("round: %d %v", code, out)
			}
			goals = append(goals, out["newGoal"])
		}
		if got := fmt.Sprint(goals); got != "[0 0 40]" {
			t.Errorf("%d letters open in Learn: goals after each round %s, want [0 0 40]", open, got)
		}
	}
}

// The goal steps up on the words of every level: the common ones have some letters nowhere (q, x, z) or only where a word
// begins (just), and a letter is timed in neither, so the goal does not wait for it.
func TestPracticeGoalStepsUpAtEveryWordLevel(t *testing.T) {
	for level := 1; level <= 4; level++ {
		h, _, err := New(storage.NewMemoryStore(), false) // with no limits: a hundred rounds at once
		if err != nil {
			t.Fatal(err)
		}
		// a round of the level's own words, 100 ms a press; the first three, at 60 wpm, set the goal
		round := func(wpm int) float64 {
			t.Helper()
			var keys []string
			_, out := call(t, h, "POST", "/api/practice/portion", fmt.Sprintf(`{"start":true,"level":%d}`, level))
			for _, portion := range out["words"].([]any) {
				for _, word := range portion.([]any) {
					for _, c := range word.(string) + " " {
						keys = append(keys, fmt.Sprintf(`{"char":%q,"errors":0,"ms":100}`, string(c)))
					}
				}
			}
			code, out := call(t, h, "POST", "/api/practice/results",
				result("["+strings.Join(keys, ",")+"]", fmt.Sprintf(`,"level":%d,"wpm":%d,"accuracy":100`, level, wpm)))
			if code != 200 {
				t.Fatalf("round: %d %v", code, out)
			}
			return out["newGoal"].(float64)
		}
		for range 3 {
			round(60)
		}
		rounds, goal := 0, 0.0
		for ; goal == 0 && rounds < 150; rounds++ {
			goal = round(100)
		}
		if goal != 70 {
			t.Errorf("level %d: the goal of 60 wpm is %v after %d rounds at 100 wpm, want 70", level, goal, rounds)
		} else {
			t.Logf("level %d: 70 wpm after %d rounds", level, rounds)
		}
	}
}

// A typist's first Practice rounds set the speed goal where they are: the
// highest step at or under the middle of their speeds, never under the
// first; it is not set again, and a slow typist's stays the first.
func TestPracticeGoalStartsWhereTheTypistIs(t *testing.T) {
	few := presses("sad", 3) // too few presses for any letter to be mastered: the laps' own step up stays out
	round := func(h http.Handler, wpm int) float64 {
		t.Helper()
		code, out := call(t, h, "POST", "/api/practice/results", result(few, fmt.Sprintf(`,"level":1,"wpm":%d,"accuracy":100`, wpm)))
		if code != 200 {
			t.Fatalf("round: %d %v", code, out)
		}
		goal, _ := out["newGoal"].(float64)
		return goal
	}
	goal := func(h http.Handler) float64 {
		_, st := call(t, h, "GET", "/api/practice/stats", "")
		return st["goal"].(float64)
	}
	fast := newApp(t)
	if _, st := call(t, fast, "GET", "/api/practice/stats", ""); st["calibrate"] != float64(3) {
		t.Fatalf("the stats say how many first rounds set the goal, for the result to say it measures: %v", st["calibrate"])
	}
	for i, wpm := range []int{80, 92, 85} {
		got := round(fast, wpm)
		if last := i == 2; last && got != 80 || !last && got != 0 {
			t.Fatalf("round %d at %d wpm: the goal is set after the third round, to the step under their middle speed, 80; got %v", i+1, wpm, got)
		}
	}
	if got := goal(fast); got != 80 {
		t.Fatalf("the goal the first rounds set stays: %v", got)
	}
	if got := round(fast, 150); got != 0 || goal(fast) != 80 {
		t.Fatalf("a fourth round does not set the goal again: new %v, goal %v", got, goal(fast))
	}
	slow := newApp(t)
	for _, wpm := range []int{18, 22, 25} {
		if got := round(slow, wpm); got != 0 {
			t.Fatalf("a typist under the first goal keeps it: got %v", got)
		}
	}
	if got := goal(slow); got != 30 {
		t.Fatalf("the first goal: %v", got)
	}
}

// A round that its mistake limit ended may be two letters long, and two letters at once are hundreds of words a minute.
// It counts as typed, and its presses teach the letters, but no record, average, goal or word level is read from it.
func TestRoundEndedByItsLimitIsNoMeasure(t *testing.T) {
	few := presses("sad", 3) // too few presses for any letter to be mastered: the laps' own step up stays out
	round := func(t *testing.T, h http.Handler, keys string, wpm, accuracy int, struck bool) float64 {
		t.Helper()
		code, out := call(t, h, "POST", "/api/practice/results",
			result(keys, fmt.Sprintf(`,"level":1,"wpm":%d,"accuracy":%d,"difficulty":"master","struck":%v`, wpm, accuracy, struck)))
		if code != 200 {
			t.Fatalf("round: %d %v", code, out)
		}
		if out["toLearn"] == true {
			t.Fatal("Learn is offered to a typist whose rounds are fine, after a round the limit ended")
		}
		return out["newGoal"].(float64)
	}
	stats := func(t *testing.T, h http.Handler) map[string]any {
		t.Helper()
		_, st := call(t, h, "GET", fmt.Sprintf("/api/practice/stats?since=%d", time.Now().Add(-time.Hour).UnixMilli()), "")
		return st
	}

	t.Run("the first goal, the record and the rounds shown", func(t *testing.T) {
		h := newApp(t)
		for range 3 {
			if goal := round(t, h, few, 293, 50, true); goal != 0 {
				t.Fatalf("rounds cut off by the limit set the goal to %v", goal)
			}
		}
		if st := stats(t, h); len(get(st, "history", "rounds").([]any)) != 0 || get(st, "history", "best") != 0.0 {
			t.Errorf("they are shown as rounds %v, best %v", get(st, "history", "rounds"), get(st, "history", "best"))
		}
		round(t, h, few, 52, 100, false)
		round(t, h, few, 45, 100, false)
		if goal := round(t, h, few, 293, 50, true); goal != 0 {
			t.Errorf("a round cut off by the limit is taken for the third: goal %v", goal)
		}
		if goal := round(t, h, few, 48, 100, false); goal != 40 {
			t.Errorf("the third whole round sets the goal to the step under their middle speed, 40; got %v", goal)
		}
		st := stats(t, h)
		if sent := len(get(st, "history", "rounds").([]any)); sent != 3 || get(st, "history", "best") != 52.0 {
			t.Errorf("%d rounds shown, best %v, want the 3 whole ones and 52", sent, get(st, "history", "best"))
		}
		if get(st, "history", "count") != 7.0 || get(st, "history", "today") != 7.0 {
			t.Errorf("%v rounds, %v today: every round counts, 7", get(st, "history", "count"), get(st, "history", "today"))
		}
	})

	t.Run("the next goal", func(t *testing.T) {
		h := newApp(t)
		mastered := presses("abcdefghijklmnopqrstuvwxyz", 40)
		// the next goal is 40 wpm; three rounds at it step it up
		for i := range 4 {
			if goal := round(t, h, mastered, 300, 99, true); goal != 0 {
				t.Fatalf("round %d cut off by the limit stepped the goal up to %v", i+1, goal)
			}
		}
		for i, r := range []struct {
			wpm    int
			struck bool
			want   float64
		}{{36, false, 0}, {36, false, 0}, {36, false, 0}, {40, false, 0}, {40, false, 0}, {300, true, 0}, {5, true, 0}, {40, false, 40}} {
			if goal := round(t, h, mastered, r.wpm, 100, r.struck); goal != r.want {
				t.Fatalf("round %d at %d wpm, cut off: %v: goal %v, want %v", i+1, r.wpm, r.struck, goal, r.want)
			}
		}
	})

	t.Run("the word level", func(t *testing.T) {
		h := newApp(t)
		place := func() string {
			p := stats(t, h)["standing"].(map[string]any)
			return fmt.Sprint(p["level"], p["passes"], p["fails"])
		}
		round(t, h, few, 35, 100, false)
		round(t, h, few, 35, 100, false)
		if got := place(); got != "1 2 0" {
			t.Fatalf("two rounds at the goal: level, passes, fails %s, want 1 2 0", got)
		}
		for _, r := range [][2]int{{300, 99}, {5, 50}, {5, 50}} { // it would pass, and these two would fail
			round(t, h, few, r[0], r[1], true)
			if got := place(); got != "1 2 0" {
				t.Errorf("after a round of %d wpm cut off by the limit: %s, want 1 2 0", r[0], got)
			}
		}
		round(t, h, few, 35, 100, false)
		if got := place(); got != "2 0 0" {
			t.Errorf("the third whole round at the goal: %s, want the next level, 2 0 0", got)
		}
	})

	t.Run("a tired typist", func(t *testing.T) {
		for _, struck := range []bool{false, true} { // accuracy falls round after round
			h := newApp(t)
			for _, accuracy := range []int{100, 98, 96, 94} {
				round(t, h, few, 35, accuracy, struck)
			}
			if got := stats(t, h)["tired"]; got == struck {
				t.Errorf("cut off by the limit: %v, tired: %v", struck, got)
			}
		}
	})

	// The first round after a break is a warm-up, and a slow one is forgiven. Rounds cut off by the limit warm up too.
	t.Run("the warm-up after a break", func(t *testing.T) {
		now := time.Now().UTC()
		round := func(ago time.Duration, wpm int, struck bool) string {
			return fmt.Sprintf(`{"mode":"practice","level":2,"length":"words-30","wpm":%d,"accuracy":100,"chars":3,"difficulty":"master","struck":%v,"finishedAt":%q,"keys":%s}`,
				wpm, struck, now.Add(-ago).Format(time.RFC3339Nano), few)
		}
		slow := round(10*time.Hour, 5, false)
		for name, c := range map[string]struct {
			rounds []string
			want   string // level and fails
		}{
			"the slow round is the first": {[]string{slow, round(time.Minute, 5, false)}, "2 0"},
			"it comes after cut-off ones": {[]string{slow, round(20*time.Minute, 5, true), round(10*time.Minute, 5, true), round(time.Minute, 5, false)}, "2 2"},
		} {
			h := newApp(t)
			first := round(11*time.Hour, 5, false) // the first round ever is a warm-up of its own
			if code, out := call(t, h, "POST", "/api/import", `{"progress":{},"rounds":[`+first+","+strings.Join(c.rounds, ",")+`]}`); code != 200 {
				t.Fatalf("import: %d %v", code, out)
			}
			at := stats(t, h)["standing"].(map[string]any)
			if got := fmt.Sprint(at["level"], at["fails"]); got != c.want {
				t.Errorf("%s: level and fails %s, want %s", name, got, c.want)
			}
		}
	})
}

func TestPracticeOffersLearnToWhomItsFirstRoundsAreHard(t *testing.T) {
	few := presses("sad", 3)
	offers := func(rounds [][2]int) []bool {
		t.Helper()
		h := newApp(t)
		var got []bool
		for _, r := range rounds {
			code, out := call(t, h, "POST", "/api/practice/results", result(few, fmt.Sprintf(`,"level":1,"wpm":%d,"accuracy":%d`, r[0], r[1])))
			if code != 200 {
				t.Fatalf("round: %d %v", code, out)
			}
			b, _ := out["toLearn"].(bool)
			got = append(got, b)
		}
		return got
	}
	for _, c := range []struct {
		name   string
		rounds [][2]int
		want   []bool
	}{
		{"slow: their middle speed under 20 wpm", [][2]int{{15, 97}, {18, 95}, {40, 98}, {12, 96}}, []bool{false, false, true, false}},
		{"inaccurate: their middle accuracy under 90 %", [][2]int{{45, 85}, {50, 88}, {48, 96}}, []bool{false, false, true}},
		{"at ease: neither", [][2]int{{19, 99}, {25, 89}, {30, 92}}, []bool{false, false, false}},
	} {
		if got := offers(c.rounds); !slices.Equal(got, c.want) {
			t.Errorf("%s: Learn offered after the rounds %v, want %v (once, on the third round)", c.name, got, c.want)
		}
	}
}

func TestExportImport(t *testing.T) {
	h := newApp(t)
	importOnePractice(t, h)
	call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 30), `,"id":"a"`))
	_, file := call(t, h, "GET", "/api/export", "")
	body, _ := json.Marshal(file)
	if !strings.Contains(string(body), `"hits":"`) {
		t.Fatal("the export holds each letter's recent presses")
	}
	if rounds := file["rounds"].([]any); len(rounds) != 2 || rounds[0].(map[string]any)["mode"] != "practice" ||
		rounds[1].(map[string]any)["mode"] != "learn" {
		t.Fatalf("export, oldest first: %v", rounds)
	}
	_, last := call(t, h, "GET", "/api/export?last=1", "")
	if rounds := last["rounds"].([]any); len(rounds) != 1 || rounds[0].(map[string]any)["id"] != "a" ||
		fmt.Sprint(last["progress"]) != fmt.Sprint(file["progress"]) {
		t.Fatalf("export of the last round, with the whole progress: %v", last)
	}
	other := newApp(t)
	if code, out := call(t, other, "POST", "/api/import", string(body)); code != 200 || out["rounds"] != 2.0 {
		t.Fatalf("import: %d %v", code, out)
	}
	if _, again := call(t, other, "GET", "/api/export", ""); fmt.Sprint(again) != fmt.Sprint(file) {
		t.Fatal("an export of the import is the same file")
	}
	for _, bad := range []string{
		strings.Replace(string(body), `"mode":"learn"`, `"mode":"climb"`, 1),
		strings.Replace(string(body), `"unlocked":6`, `"unlocked":60`, 1),
		strings.Replace(string(body), `"length":"words-30"`, `"length":"words-7"`, 1),
		// a letter's recent presses: only 1 and 2 (right) and 0 (wrong), never more than the accuracy looks at
		strings.Replace(string(body), `"hits":"`, `"hits":"4`, 1),
		strings.Replace(string(body), `"hits":"`, `"hits":"`+strings.Repeat("1", 5000), 1),
	} {
		if code, _ := call(t, other, "POST", "/api/import", bad); code != 400 {
			t.Errorf("a bad file was taken: %.120s", bad)
		}
	}
	if _, st := call(t, other, "GET", "/api/learn/stats", ""); st["unlocked"] != 6.0 {
		t.Fatal("a rejected import changed the data")
	}
}

func TestResets(t *testing.T) {
	h := newApp(t)
	importOnePractice(t, h)
	call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 30), ""))
	rounds := func() []any {
		_, f := call(t, h, "GET", "/api/export", "")
		return f["rounds"].([]any)
	}
	call(t, h, "POST", "/api/learn/reset", "")
	_, learn := call(t, h, "GET", "/api/learn/stats", "")
	if rs := rounds(); learn["unlocked"] != 6.0 || get(learn, "history", "count") != 0.0 || len(rs) != 1 {
		t.Fatalf("Learn starts over, the Practice round stays: %v %v", learn["unlocked"], rs)
	}
	call(t, h, "POST", "/api/reset", "")
	if rs := rounds(); len(rs) != 0 {
		t.Fatalf("a reset deletes everything: %v", rs)
	}
}

// Learn and Practice share what is known of a letter: starting Learn over
// must show in no number of Practice, and Learn must open its letters anew.
func TestRestartLearnKeepsPractice(t *testing.T) {
	h := newApp(t)
	practice := func() map[string]any {
		t.Helper()
		_, st := call(t, h, "GET", "/api/practice/stats", "")
		return st
	}
	all := "etaoinshrdlucmfwypvbgkjqxz"
	for range 3 {
		call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 30), ""))
	}
	for range 4 {
		if code, out := call(t, h, "POST", "/api/practice/results", result(presses(all, 12), `,"level":1,"wpm":55`)); code != 200 {
			t.Fatalf("a Practice round: %d %v", code, out)
		}
	}
	before := practice()
	if before["goal"] != 50.0 {
		t.Fatalf("the goal is %v: Practice has one of its own to keep", before["goal"])
	}
	if code, _ := call(t, h, "POST", "/api/learn/reset", ""); code != 200 {
		t.Fatalf("restart: %d", code)
	}
	after := practice()
	for _, k := range []string{"letters", "goal", "step", "standing", "history"} {
		if !reflect.DeepEqual(before[k], after[k]) {
			t.Errorf("Practice's %s changed: %v, was %v", k, after[k], before[k])
		}
	}
	_, learn := call(t, h, "GET", "/api/learn/stats", "")
	if learn["unlocked"] != 6.0 || get(learn, "history", "count") != 0.0 {
		t.Errorf("Learn starts over: %v letters open, %v rounds", learn["unlocked"], get(learn, "history", "count"))
	}
	for _, l := range learn["letters"].([]any) {
		if l := l.(map[string]any); l["count"] != 0.0 || l["level"] != 0.0 {
			t.Errorf("a letter of Learn is not new: %v", l)
		}
	}
	// a round of few presses must not open a letter by those of before
	if _, out := call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 2), "")); out["newLetter"] != "" {
		t.Errorf("two presses of each letter opened %v", out["newLetter"])
	}
}

func TestGuestsApart(t *testing.T) {
	h := newApp(t)
	callAs(t, h, "one", "POST", "/api/learn/results", result(presses("saldfe", 30), ""))
	if _, st := callAs(t, h, "two", "GET", "/api/learn/stats", ""); get(st, "history", "count") != 0.0 {
		t.Fatal("one guest sees another's rounds")
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	if c := rec.Result().Cookies(); len(c) != 1 || c[0].Name != "tt_guest" || !c[0].HttpOnly || len(c[0].Value) != 64 {
		t.Fatalf("a new browser gets a guest cookie: %v", c)
	}
}

// A browser that sends the cookie empty is a new guest too, never the one
// typist of a site without guests, whom every such browser would share.
func TestEmptyCookieNotShared(t *testing.T) {
	h := newApp(t)
	empty := func(method, url, body string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(method, url, strings.NewReader(body))
		req.Header.Set("Cookie", "tt_guest=")
		h.ServeHTTP(rec, req)
		return rec
	}
	if rec := empty("POST", "/api/learn/results", result(presses("saldfe", 30), "")); rec.Code != 200 {
		t.Fatalf("results: %d %s", rec.Code, rec.Body)
	}
	var st map[string]any
	if err := json.Unmarshal(empty("GET", "/api/learn/stats", "").Body.Bytes(), &st); err != nil {
		t.Fatal(err)
	}
	if get(st, "history", "count") != 0.0 {
		t.Fatal("two browsers with an empty cookie share one typist's rounds")
	}
}

// A request without the cookie (it expired, or was cleared mid-round) is a new
// guest; the answer says so, so the page can tell the typist and reload.
func TestNewGuestSaid(t *testing.T) {
	h := newApp(t)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/api/learn/stats", nil))
	if got := rec.Header().Get("X-New-Guest"); got != "1" {
		t.Fatalf("an answer to a request without the cookie: X-New-Guest %q, want 1", got)
	}
	if code, _ := call(t, h, "GET", "/api/learn/stats", ""); code != 200 {
		t.Fatal(code)
	}
	rec = httptest.NewRecorder()
	req := httptest.NewRequest("GET", "/api/learn/stats", nil)
	req.AddCookie(&http.Cookie{Name: "tt_guest", Value: "guest-1"})
	h.ServeHTTP(rec, req)
	if got := rec.Header().Get("X-New-Guest"); got != "" {
		t.Fatalf("a known guest: X-New-Guest %q, want none", got)
	}
}

// No answer holds null where the page's types promise a list or an object:
// a new typist's, and after a round of each mode. Only a consistency may be null.
func TestNoNulls(t *testing.T) {
	h := newApp(t)
	paths := []string{"/api/learn/stats", "/api/practice/stats", "/api/export"}
	check := func(when string) {
		for _, p := range paths {
			code, out := call(t, h, "GET", p, "")
			if code != 200 {
				t.Fatalf("%s %s: %d", when, p, code)
			}
			if where := nullIn(out, ""); where != "" {
				t.Errorf("%s %s: null at %s", when, p, where)
			}
		}
		for _, req := range [][2]string{
			{"/api/learn/portion", `{"start":true}`},
			{"/api/practice/portion", `{"start":true,"level":1}`},
		} {
			_, out := call(t, h, "POST", req[0], req[1])
			if where := nullIn(out, ""); where != "" {
				t.Errorf("%s %s: null at %s", when, req[0], where)
			}
		}
	}
	check("new")
	importOnePractice(t, h)
	call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 3), ""))
	call(t, h, "POST", "/api/practice/results", result(presses("the", 3), `,"level":1`))
	check("after rounds")
}

func nullIn(v any, at string) string {
	switch x := v.(type) {
	case nil:
		if strings.HasSuffix(at, ".consistency") {
			return ""
		}
		return at
	case map[string]any:
		for k, e := range x {
			if w := nullIn(e, at+"."+k); w != "" {
				return w
			}
		}
	case []any:
		for i, e := range x {
			if w := nullIn(e, fmt.Sprintf("%s[%d]", at, i)); w != "" {
				return w
			}
		}
	}
	return ""
}

func TestLearnCountsFinishesAndRestarts(t *testing.T) {
	h, _, err := New(storage.NewMemoryStore(), false) // no limit on how often rounds come
	if err != nil {
		t.Fatal(err)
	}
	stats := func() map[string]any {
		_, st := call(t, h, "GET", "/api/learn/stats", "")
		return st
	}
	// clean rounds of every open letter until all of them are open. That is not the end: the last one is at 0 %
	for range 100 {
		st := stats()
		if st["unlocked"] == 26.0 {
			break
		}
		var open strings.Builder
		for _, l := range st["letters"].([]any) {
			if l := l.(map[string]any); l["open"] == true {
				open.WriteString(l["char"].(string))
			}
		}
		call(t, h, "POST", "/api/learn/results", result(presses(open.String(), 30), ""))
		call(t, h, "POST", "/api/learn/results", result(presses(open.String(), 1), `,"kind":"check"`))
	}
	st := stats()
	if st["unlocked"] != 26.0 || st["finished"] != 0.0 || st["restarts"] != 0.0 {
		t.Fatalf("the last letter is open and new, so Learn is not finished: %v %v %v", st["unlocked"], st["finished"], st["restarts"])
	}
	last := st["letters"].([]any)[25].(map[string]any)["char"].(string)
	// Reinforce trains it too, but the end is Learn's to say: it waits for a right press there
	call(t, h, "POST", "/api/practice/results", result(presses(last, 30), `,"level":1`))
	if st := stats(); st["finished"] != 0.0 || st["letters"].([]any)[25].(map[string]any)["level"] != 100.0 {
		t.Fatalf("a round of Reinforce does not finish Learn: %v, %v", st["finished"], st["letters"].([]any)[25])
	}
	if _, out := call(t, h, "POST", "/api/learn/results", result(presses(last, 1), "")); out["finished"] != true {
		t.Fatalf("mastering the last letter finishes Learn: %v", out)
	}
	misses := strings.ReplaceAll(presses("s", 9), `"errors":0`, `"errors":1`)
	if _, out := call(t, h, "POST", "/api/learn/results", result(misses, "")); out["finished"] != false {
		t.Fatalf("Learn finishes once: %v", out)
	}
	if done := stats()["letters"].([]any)[0].(map[string]any)["done"]; done != true {
		t.Fatal("once Learn is finished a miss takes no letter back")
	}
	call(t, h, "POST", "/api/learn/reset", "")
	if st := stats(); st["unlocked"] != 6.0 || st["finished"] != 1.0 || st["restarts"] != 1.0 {
		t.Fatalf("a round after the finish counts nothing; starting over keeps the finish and counts itself: %v %v %v", st["unlocked"], st["finished"], st["restarts"])
	}
	call(t, h, "POST", "/api/reset", "")
	if st := stats(); st["finished"] != 0.0 || st["restarts"] != 0.0 {
		t.Fatalf("a reset deletes the counts too: %v %v", st["finished"], st["restarts"])
	}
}

func TestAnswersAreNotStored(t *testing.T) {
	h := newApp(t)
	for _, path := range []string{"/api/learn/stats", "/api/export"} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest("GET", path, nil))
		if got := rec.Header().Get("Cache-Control"); got != "no-store" {
			t.Errorf("%s: Cache-Control %q, want no-store: it is one guest's own data", path, got)
		}
	}
}

func TestSecurityHeaders(t *testing.T) {
	h := newApp(t)
	for _, path := range []string{"/", "/api/learn/stats", "/no-such-page"} {
		req := httptest.NewRequest("GET", path, nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		got := rec.Header()
		csp := got.Get("Content-Security-Policy")
		for _, want := range []string{"default-src 'self'", "script-src 'self'", "style-src 'self'", "frame-ancestors 'none'", "object-src 'none'"} {
			if !strings.Contains(csp, want) {
				t.Errorf("%s: the policy %q has no %q", path, csp, want)
			}
		}
		if strings.Contains(csp, "unsafe-eval") || strings.Contains(csp, "script-src 'self' 'unsafe-inline'") {
			t.Errorf("%s: the policy lets scripts run from strings or inline: %q", path, csp)
		}
		if got.Get("X-Content-Type-Options") != "nosniff" || got.Get("Referrer-Policy") != "no-referrer" || got.Get("X-Frame-Options") != "DENY" {
			t.Errorf("%s: headers %v", path, got)
		}
		if got.Get("Cross-Origin-Opener-Policy") != "same-origin" || got.Get("Cross-Origin-Resource-Policy") != "same-origin" ||
			got.Get("Cross-Origin-Embedder-Policy") != "require-corp" || !strings.Contains(got.Get("Permissions-Policy"), "camera=()") {
			t.Errorf("%s: cross-origin and permissions headers %v", path, got)
		}
	}
}

func TestLimits(t *testing.T) {
	h := newApp(t)
	lim := config.Default().Limits
	round := result(presses("the", 1), "")
	for i := range lim.Results.Burst {
		if code, out := call(t, h, "POST", "/api/learn/results", round); code != 200 {
			t.Fatalf("result %d of the burst: %d %v", i+1, code, out)
		}
	}
	if code, _ := call(t, h, "POST", "/api/learn/results", round); code != http.StatusTooManyRequests {
		t.Fatalf("one result past the burst: %d, want 429", code)
	}
	if code, _ := callAs(t, h, "guest-2", "POST", "/api/learn/results", round); code != 200 {
		t.Fatalf("another guest is not held back: %d", code)
	}
	backup := `{"progress":{},"rounds":[]}`
	for i := range lim.Imports.Burst {
		if code, out := call(t, h, "POST", "/api/import", backup); code != 200 {
			t.Fatalf("import %d of the burst: %d %v", i+1, code, out)
		}
	}
	if code, _ := call(t, h, "POST", "/api/import", backup); code != http.StatusTooManyRequests {
		t.Fatalf("one import past the burst: %d, want 429", code)
	}
}

// On GitHub Pages the program runs in the typist's own browser, and a tab takes in what another one kept through an
// import before it answers: two tabs used in turn import at every change, so nothing is held back there.
func TestPagesHasNoRequestLimits(t *testing.T) {
	h, _, err := New(storage.NewMemoryStore(), false)
	if err != nil {
		t.Fatal(err)
	}
	lim := config.Default().Limits
	for i := range lim.Imports.Burst + 1 {
		if code, out := call(t, h, "POST", "/api/import", `{"progress":{},"rounds":[]}`); code != 200 {
			t.Fatalf("import %d in a row: %d %v", i+1, code, out)
		}
	}
	for i := range lim.Results.Burst + 1 {
		if code, out := call(t, h, "POST", "/api/learn/results", result(presses("the", 1), "")); code != 200 {
			t.Fatalf("result %d in a row: %d %v", i+1, code, out)
		}
	}
}

// The browser keeps the program's own export and imports it on the next visit: one too large to go back in would lock
// the typist's data up.
func TestPagesTakesInItsOwnExportOfAnySize(t *testing.T) {
	cfg := config.Default()
	cfg.MaxImportBytes, cfg.MaxImportRounds = 100, 1
	for _, guests := range []bool{true, false} {
		h, _, err := newWith(cfg, storage.NewMemoryStore(), guests)
		if err != nil {
			t.Fatal(err)
		}
		for range 2 {
			if code, out := call(t, h, "POST", "/api/learn/results", result(presses("the", 1), "")); code != 200 {
				t.Fatalf("guests %v: a result: %d %v", guests, code, out)
			}
		}
		req := httptest.NewRequest("GET", "/api/export", nil)
		req.AddCookie(&http.Cookie{Name: "tt_guest", Value: "guest-1"})
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		want := 200
		if guests {
			want = 400 // a server keeps its limits
		}
		if code, out := call(t, h, "POST", "/api/import", rec.Body.String()); code != want {
			t.Errorf("guests %v: the export imports with %d %v, want %d", guests, code, out, want)
		}
	}
}

// A wrong key is a key a person can press: never a control character, which
// PostgreSQL's JSON cannot even hold (a zero byte), so it would fail the save.
func TestWrongKeyPrintable(t *testing.T) {
	h := newApp(t)
	for _, typed := range []string{`\u0000`, `\u001b`} {
		keys := `[{"char":"s","errors":1,"ms":200,"typed":"` + typed + `"}]`
		if code, _ := call(t, h, "POST", "/api/learn/results", result(keys, "")); code != 400 {
			t.Errorf("typed %s: %d, want 400", typed, code)
		}
	}
	if code, _ := call(t, h, "POST", "/api/learn/results", result(`[{"char":"s","errors":1,"ms":200,"typed":"ś"}]`, "")); code != 200 {
		t.Errorf("a printable wrong key: %d, want 200", code)
	}
}

// wholeReads counts the reads of every round of a mode with all their presses.
type wholeReads struct {
	storage.Store
	reads []string
}

func (s *wholeReads) Rounds(user, mode string, limit int) ([]storage.Round, error) {
	if limit <= 0 {
		s.reads = append(s.reads, mode)
	}
	return s.Store.Rounds(user, mode, limit)
}

// The stats send the rounds one by one, months of them, for the chart: it says how many rounds there are, so it cannot
// show the last few. The best round, today's rounds and Learn's days are counted over every round there is.
func TestStatsCountOverEveryRound(t *testing.T) {
	h := newApp(t)
	now := time.Now()
	day := now.Add(-time.Hour)
	var rounds []string
	round := func(mode string, at time.Time, wpm, accuracy float64) {
		level := map[string]int{"practice": 1}[mode]
		rounds = append(rounds, fmt.Sprintf(`{"mode":%q,"level":%d,"length":"words-30","wpm":%v,"accuracy":%v,"chars":3,"finishedAt":%q,"keys":%s}`,
			mode, level, wpm, accuracy, at.UTC().Format(time.RFC3339Nano), presses("the", 1)))
	}
	for _, mode := range []string{"learn", "practice"} {
		round(mode, now.Add(-9*24*time.Hour-time.Hour), 90, 99)
		for i := range 60 {
			round(mode, day.Add(time.Duration(i)*time.Second), 50, 95)
		}
	}
	if code, out := call(t, h, "POST", "/api/import", `{"progress":{},"rounds":[`+strings.Join(rounds, ",")+`]}`); code != 200 {
		t.Fatalf("import: %d %v", code, out)
	}
	for mode, best := range map[string]float64{"learn": 99, "practice": 90} {
		_, st := call(t, h, "GET", fmt.Sprintf("/api/%s/stats?since=%d", mode, day.UnixMilli()), "")
		if sent := len(get(st, "history", "rounds").([]any)); sent != 61 || get(st, "history", "count") != 61.0 {
			t.Errorf("%s: %d rounds sent of %v, want all 61", mode, sent, get(st, "history", "count"))
		}
		if got := get(st, "history", "best"); got != best {
			t.Errorf("%s: the best round is %v, want %v", mode, got, best)
		}
		if today, since := get(st, "history", "today"), get(st, "history", "since"); today != 60.0 || since != float64(day.UnixMilli()) {
			t.Errorf("%s: %v rounds since %v, want 60 since %d", mode, today, since, day.UnixMilli())
		}
	}
	if _, st := call(t, h, "GET", "/api/learn/stats", ""); st["days"] != 10.0 || get(st, "history", "today") != 0.0 {
		t.Errorf("Learn took %v days, want 10; without a day to count from, %v rounds of today, want 0", st["days"], get(st, "history", "today"))
	}
}

// The stats are read after every round: they read each round's head, and
// the presses of the last rounds only, never every press ever typed.
func TestStatsReadNoWholeHistory(t *testing.T) {
	store := &wholeReads{Store: storage.NewMemoryStore()}
	h, _, err := New(store, true)
	if err != nil {
		t.Fatal(err)
	}
	callAs(t, h, "one", "POST", "/api/learn/results", result(presses("saldfe", 30), ""))
	callAs(t, h, "one", "POST", "/api/practice/results", result(presses("the", 30), `,"level":1`))
	store.reads = nil
	for _, path := range []string{"/api/learn/stats", "/api/practice/stats"} {
		if code, _ := callAs(t, h, "one", "GET", path, ""); code != 200 {
			t.Fatalf("%s: %d", path, code)
		}
	}
	if len(store.reads) > 0 {
		t.Fatalf("the stats read every round with its presses: %q", store.reads)
	}
}

// The keys typed instead of others are counted over the last rounds of every mode, as a letter's accuracy is: what the
// typist slips on now, not what they stopped slipping on long ago.
func TestConfusions_LastRoundsOfEveryMode(t *testing.T) {
	h := newApp(t)
	slips := func(char, typed string, n int) string {
		slip := fmt.Sprintf(`{"char":%q,"errors":1,"ms":200,"typed":%q},`, char, typed)
		return "[" + strings.Repeat(slip, n) + strings.TrimPrefix(presses("saldfe", 30), "[")
	}
	shown := func() string {
		_, st := call(t, h, "GET", "/api/learn/stats", "")
		var out []string
		for _, c := range st["confusions"].([]any) {
			c := c.(map[string]any)
			out = append(out, fmt.Sprint(c["want"], c["typed"], c["n"]))
		}
		return strings.Join(out, " ")
	}
	call(t, h, "POST", "/api/learn/results", result(slips("s", "d", 2), ""))
	if got := shown(); got != "" {
		t.Fatalf("two slips are no habit: %s", got)
	}
	call(t, h, "POST", "/api/practice/results", result(slips("s", "d", 1), `,"level":1`))
	if got := shown(); got != "sd3" {
		t.Fatalf("a slip twice in Learn and once in Practice: got %q, want sd3", got)
	}
	for _, c := range "abcfhi" {
		call(t, h, "POST", "/api/practice/results", result(slips(string(c), "e", 4), `,"level":1`))
	}
	if got := shown(); !strings.HasSuffix(got, " sd3") {
		t.Fatalf("six others are more frequent, and the page shows them letter by letter: got %q, want sd3 too", got)
	}
	_, st := call(t, h, "GET", "/api/learn/stats", "")
	if mode := st["history"].(map[string]any)["last"].(map[string]any)["mode"]; mode != "learn" {
		t.Errorf("Learn's last round is one of %v", mode)
	}
	for range config.Default().ConfusionRounds {
		call(t, h, "POST", "/api/practice/results", result(presses("saldfe", 30), `,"level":1`))
	}
	if got := shown(); got != "" {
		t.Fatalf("slips of long ago are still shown: %s", got)
	}

	call(t, h, "POST", "/api/practice/results", result(slips("s", "d", 3), `,"level":1`))
	call(t, h, "POST", "/api/learn/reset", "")
	if got := shown(); got != "" {
		t.Fatalf("Learn started over has 0 presses of s, and slips among them: %s", got)
	}
	call(t, h, "POST", "/api/practice/results", result(slips("s", "a", 3), `,"level":1`))
	if got := shown(); got != "sa3" {
		t.Fatalf("slips made since Learn was started over: got %q, want sa3", got)
	}
}

// Presses that begin a word and took no time at all are refused: the stats divided by that time and answered nothing.
func TestImport_WordStartsWithNoTime(t *testing.T) {
	h := newApp(t)
	file := `{"progress":{"unlocked":6,"letters":{"j":{"count":5,"startCount":5,"startEma":%s},"t":{"count":5,"timedCount":5,"timeEma":200}}},"rounds":[]}`
	for ema, want := range map[string]int{"0": 400, "260": 200} {
		if code, out := call(t, h, "POST", "/api/import", fmt.Sprintf(file, ema)); code != want {
			t.Errorf("startEma %s: %d %v, want %d", ema, code, out, want)
		}
		if code, out := call(t, h, "GET", "/api/practice/stats", ""); code != 200 {
			t.Errorf("startEma %s, then the stats: %d %v", ema, code, out)
		}
	}
}

// A key's time past any typing (1e308 ms) is refused: four of them add up to
// +Inf, which JSON cannot carry, and the stats came back empty until 20 newer
// rounds pushed the round out.
func TestKeyTimeBeyondTypingRefused(t *testing.T) {
	h := newApp(t)
	huge := `[{"char":"a","errors":0,"ms":1e308},{"char":"a","errors":0,"ms":1e308},{"char":"a","errors":0,"ms":1e308},{"char":"a","errors":0,"ms":1e308}]`
	if code, _ := call(t, h, "POST", "/api/learn/results", result(huge, "")); code != 400 {
		t.Fatalf("a round of 1e308 ms keys: %d, want 400", code)
	}
	for _, path := range []string{"/api/learn/stats", "/api/practice/stats"} {
		if code, out := call(t, h, "GET", path, ""); code != 200 || len(out) == 0 {
			t.Fatalf("%s after it: %d %v, want 200 with the stats", path, code, out)
		}
	}
}

// A file that is no backup (another app's JSON, null, an empty object) is
// refused: taken, it replaced the progress and every round with nothing.
func TestImportRefusesAForeignFile(t *testing.T) {
	h := newApp(t)
	call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 30), ""))
	for _, foreign := range []string{`{"name":"my-app","version":"1.0.0"}`, `null`, `{}`, `{"rounds":[]}`, `{"progress":null,"rounds":[]}`} {
		if code, _ := call(t, h, "POST", "/api/import", foreign); code != 400 {
			t.Errorf("%s: %d, want 400", foreign, code)
		}
	}
	if _, st := call(t, h, "GET", "/api/learn/stats", ""); get(st, "history", "count") != 1.0 {
		t.Fatalf("the round typed is gone: %v", get(st, "history"))
	}
	// a new typist's export, with no rounds yet, is still a backup
	_, file := call(t, newApp(t), "GET", "/api/export", "")
	body, _ := json.Marshal(file)
	if code, out := call(t, newApp(t), "POST", "/api/import", string(body)); code != 200 {
		t.Fatalf("an empty backup %s: %d %v", body, code, out)
	}
}

// A page of another origin may not write: every localhost port is one "site"
// to a SameSite=Lax cookie, so a page on localhost:8080 could post a form to
// /api/reset and wipe the typist's data. The page's own requests still write.
func TestCrossOriginWritesRefused(t *testing.T) {
	h := newApp(t)
	call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 30), ""))
	send := func(path, site, origin string) int {
		req := httptest.NewRequest("POST", path, strings.NewReader("{}"))
		req.Header.Set("Content-Type", "text/plain")
		req.Header.Set("Sec-Fetch-Site", site)
		req.Header.Set("Origin", origin)
		req.AddCookie(&http.Cookie{Name: "tt_guest", Value: "guest-1"})
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec.Code
	}
	for _, path := range []string{"/api/reset", "/api/learn/reset", "/api/import"} {
		if code := send(path, "same-site", "http://localhost:8080"); code != 403 {
			t.Errorf("%s from another port: %d, want 403", path, code)
		}
	}
	if _, st := call(t, h, "GET", "/api/learn/stats", ""); get(st, "history", "count") != 1.0 {
		t.Fatal("a write from another origin took the round")
	}
	if code := send("/api/reset", "same-origin", "http://example.com"); code != 200 {
		t.Fatalf("the page's own reset: %d, want 200", code)
	}
}

// Every field of an imported file is checked as a typed round's is: what the
// in-memory store took, PostgreSQL refused with a 500 (a NUL in text, a
// number past its INTEGER), and nothing typed ever holds it.
func TestImportChecksEveryField(t *testing.T) {
	h := newApp(t)
	call(t, h, "POST", "/api/learn/results", result(presses("saldfe", 30), `,"id":"a"`))
	_, file := call(t, h, "GET", "/api/export", "")
	raw, _ := json.Marshal(file)
	body := string(raw)
	round := func(field string) string { return strings.Replace(body, `"finishedAt":`, field+`,"finishedAt":`, 1) }
	for _, bad := range []string{
		round(`"level":-7`),
		round(`"level":2`),
		round(`"difficulty":"\u0000bogus"`),
		round(`"struck":true`),
		round(`"chars":3000000000`),
		strings.Replace(body, `"finished":0`, `"finished":-5`, 1),
		strings.Replace(body, `"restarts":0`, `"restarts":4000000000`, 1),
	} {
		if bad == body {
			t.Fatalf("the change did not apply to %.200s", body)
		}
		if code, _ := call(t, newApp(t), "POST", "/api/import", bad); code != 400 {
			t.Errorf("taken: %.80s…", bad[strings.Index(bad, `"finishedAt"`)-40:])
		}
	}
	// a round twice is kept once, and the answer counts it once
	var f map[string]any
	json.Unmarshal(raw, &f)
	f["rounds"] = append(f["rounds"].([]any), f["rounds"].([]any)[0])
	twice, _ := json.Marshal(f)
	if code, out := call(t, newApp(t), "POST", "/api/import", string(twice)); code != 200 || out["rounds"] != 1.0 {
		t.Fatalf("a round twice: %d %v, want 1 round", code, out)
	}
}

func TestLearnSaysWhenTheTypistAlreadyTypes(t *testing.T) {
	h := newApp(t)
	round := func(wpm, accuracy int) bool {
		t.Helper()
		extra := fmt.Sprintf(`,"wpm":%d,"accuracy":%d`, wpm, accuracy)
		code, out := call(t, h, "POST", "/api/learn/results", result(presses("asdf", 5), extra))
		if code != 200 {
			t.Fatalf("a round: %d %v", code, out)
		}
		return out["skilled"] == true
	}
	// rounds sends the rounds in turn and says, for each, whether its answer called the typist skilled
	rounds := func(rs ...[2]int) []bool {
		t.Helper()
		out := make([]bool, len(rs))
		for i, r := range rs {
			out[i] = round(r[0], r[1])
		}
		return out
	}
	fast, slow, careless := [2]int{70, 99}, [2]int{25, 99}, [2]int{70, 85}
	// fast and right, but not yet for long enough to tell; the third tells
	if got := rounds(fast, fast, fast); fmt.Sprint(got) != "[false false true]" {
		t.Fatalf("three fast, right rounds: %v, want skilled at the third", got)
	}
	// one slow round, or one with mistakes, among the last three: not yet
	if got := rounds(slow, fast, fast); fmt.Sprint(got) != "[false false false]" {
		t.Fatalf("a slow round among the last: %v", got)
	}
	if got := rounds(careless, fast, fast, fast); fmt.Sprint(got) != "[false false false true]" {
		t.Fatalf("a careless round among the last: %v, want skilled once it is three behind", got)
	}
}
