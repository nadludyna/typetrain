package app

import (
	"encoding/json"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"testing"

	"typetrain/data"
)

// Free typing saves its round beside the others, and moves nothing in them.
func TestFreeTypingLeavesTheOtherModesAsTheyAre(t *testing.T) {
	h := newApp(t)
	importOnePractice(t, h)
	at := func(path string) map[string]any {
		t.Helper()
		code, out := call(t, h, "GET", path, "")
		if code != 200 {
			t.Fatalf("%s: %d %v", path, code, out)
		}
		return out
	}
	learn, practice := at("/api/learn/stats"), at("/api/practice/stats")
	for i := range 5 {
		more := fmt.Sprintf(`,"level":9,"kind":"sprint","id":"f-%d"`, i)
		if code, out := call(t, h, "POST", "/api/free/results", strings.Replace(result(presses("the", 5), more), "words-30", "time-60", 1)); code != 200 {
			t.Fatalf("a round of free typing: %d %v", code, out)
		}
	}
	if free := at("/api/free/stats"); get(free, "history", "count") != 5.0 || get(free, "history", "best") != 30.0 {
		t.Errorf("free typing's own rounds: %v", free["history"])
	}
	if !reflect.DeepEqual(learn, at("/api/learn/stats")) || !reflect.DeepEqual(practice, at("/api/practice/stats")) {
		t.Error("its rounds changed the stats of Learn or Practice")
	}
	file, err := json.Marshal(at("/api/export"))
	if err != nil {
		t.Fatal(err)
	}
	if code, out := call(t, h, "POST", "/api/import", string(file)); code != 200 || out["rounds"] != 6.0 {
		t.Errorf("an export with its rounds imports: %d %v", code, out)
	}
}

func TestFreeTypingGivesWordsOfTheLevelPicked(t *testing.T) {
	h := newApp(t)
	common := strings.Fields(string(data.Words))[:200]
	code, out := call(t, h, "POST", "/api/free/portion", `{"start":true,"level":1}`)
	if code != 200 {
		t.Fatalf("portion: %d %v", code, out)
	}
	for _, portion := range out["words"].([]any) {
		for _, w := range portion.([]any) {
			if !slices.Contains(common, w.(string)) {
				t.Errorf("%v is not one of the 200 most common words", w)
			}
		}
	}
	if pairs := out["pairs"].([]any); len(pairs) != 0 {
		t.Errorf("it leans on slow pairs: %v", pairs)
	}
	for name, body := range map[string]string{
		"no level": `{"start":true}`, "a level above the last": `{"level":11}`, "a chase": `{"level":1,"kind":"chase"}`, "a check": `{"level":1,"kind":"check"}`,
	} {
		if code, _ := call(t, h, "POST", "/api/free/portion", body); code != 400 {
			t.Errorf("%s: %d, want 400", name, code)
		}
	}
}
