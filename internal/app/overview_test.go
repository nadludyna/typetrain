package app

import (
	"testing"
)

func TestOverview(t *testing.T) {
	h := newApp(t)
	if code, out := call(t, h, "GET", "/api/overview", ""); code != 200 || len(out["learn"].([]any)) != 0 || len(out["practice"].([]any)) != 0 {
		t.Fatalf("a new typist: %d %v", code, out)
	}
	if code, out := call(t, h, "POST", "/api/practice/results", result(slowPair("the", 20), `,"level":1`)); code != 200 {
		t.Fatalf("results: %d %v", code, out)
	}
	code, out := call(t, h, "GET", "/api/overview?offset=-300", "")
	if days := out["practice"].([]any); code != 200 || len(out["learn"].([]any)) != 0 || len(days) != 1 || days[0].(map[string]any)["minutes"].(float64) <= 0 {
		t.Errorf("one round is typed: %d %v", code, out)
	}
	for _, bad := range []string{"x", "841", "-9999"} {
		if code, _ := call(t, h, "GET", "/api/overview?offset="+bad, ""); code != 400 {
			t.Errorf("offset %s: %d", bad, code)
		}
	}
}
