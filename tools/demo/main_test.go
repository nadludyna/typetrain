package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"typetrain/internal/app"
	"typetrain/internal/storage"
)

// The demo file is one the server takes, with every mode in it.
func TestDemoImports(t *testing.T) {
	f, err := build(time.Now(), 1, false)
	if err != nil {
		t.Fatal(err)
	}
	h, _, err := app.New(storage.NewMemoryStore(), false)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := json.Marshal(f)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/import", bytes.NewReader(body)))
	if rec.Code != http.StatusOK {
		t.Fatalf("import: %d %s", rec.Code, rec.Body)
	}
	for _, path := range []string{"/api/learn/stats", "/api/practice/stats"} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		var st struct {
			History struct{ Count int } `json:"history"`
		}
		json.Unmarshal(rec.Body.Bytes(), &st)
		if rec.Code != http.StatusOK || st.History.Count == 0 {
			t.Errorf("%s: %d, %d rounds", path, rec.Code, st.History.Count)
		}
	}
	// the old Freetype rounds are kept: the export holds them
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/export", nil))
	var back app.File
	if err := json.Unmarshal(rec.Body.Bytes(), &back); err != nil {
		t.Fatal(err)
	}
	n := 0
	for _, r := range back.Rounds {
		if r.Mode == storage.FreetypeMode(freetypeList) {
			n++
		}
	}
	if n != freetypeRounds {
		t.Errorf("the export holds %d Freetype rounds, want %d", n, freetypeRounds)
	}
}

// -clean ends Practice on a round without a miss, and changes nothing before it.
func TestDemoClean(t *testing.T) {
	now := time.Now()
	plain, err := build(now, 1, false)
	if err != nil {
		t.Fatal(err)
	}
	clean, err := build(now, 1, true)
	if err != nil {
		t.Fatal(err)
	}
	last := learnRounds + practiceRounds - 1
	if r := clean.Rounds[last]; r.Mode != storage.ModePractice || r.Accuracy != 100 {
		t.Errorf("the last Practice round: %s at %v%%, want practice at 100%%", r.Mode, r.Accuracy)
	}
	if plain.Rounds[last].Accuracy == 100 {
		t.Error("the plain demo ends Practice on a clean round too")
	}
	for i := range last {
		if plain.Rounds[i].Accuracy != clean.Rounds[i].Accuracy {
			t.Errorf("round %d: %v%% plain, %v%% with -clean", i, plain.Rounds[i].Accuracy, clean.Rounds[i].Accuracy)
		}
	}
}
