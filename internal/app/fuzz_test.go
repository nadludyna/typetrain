package app

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"typetrain/internal/config"
	"typetrain/internal/storage"
)

// routes is every route that reads a body.
var routes = []string{
	"/api/learn/portion", "/api/learn/results", "/api/learn/checkin", "/api/learn/mastery", "/api/learn/reset",
	"/api/reinforce/portion", "/api/reinforce/results", "/api/reinforce/step",
	"/api/import", "/api/reset",
}

// FuzzBodies sends any body to any route: the server answers every one, and
// never with a failure of its own (5xx) or a panic. go test runs the seeds;
// go test -fuzz FuzzBodies ./internal/app looks further.
func FuzzBodies(f *testing.F) {
	keys := `[{"char":"t","errors":0,"ms":200},{"char":"h","errors":1,"ms":300,"typed":"<"},{"char":" ","errors":0,"ms":100}]`
	seeds := []string{
		`{"round":"r1","start":true}`,
		`{"round":"r1","start":true,"level":1,"kind":"sprint"}`,
		`{"round":"r1","start":true,"focus":"k"}`,
		`{"keys":` + keys + `,"wpm":30,"accuracy":90,"length":"words-30","perSecond":[5,5,5,5,5,5]}`,
		`{"keys":` + keys + `,"wpm":30,"accuracy":90,"length":"words-30","level":1}`,
		`{"keys":` + keys + `,"wpm":30,"accuracy":90,"length":"time-15","kind":"sprint","perSecond":[5,0,9]}`,
		`{"answer":"yes"}`, `{"mastery":95}`, `{"step":2}`, `{"step":-1}`,
		`{"progress":{"unlocked":6,"letters":{"a":{"count":3}}},"rounds":[{"mode":"learn","length":"words-30","keys":` + keys + `}]}`,
		`{"progress":{},"rounds":[{"mode":"freetype-200","length":"time-15","consistency":-1}]}`,
		``, `null`, `[]`, `{}`, `{"keys":null}`, `{"keys":[{"char":"ab"}]}`, `{"round":"` + strings.Repeat("x", 100) + `"}`,
		`{"wpm":1e309}`, `{"index":-1,"ack":99999999}`, `{"recent":[` + strings.Repeat(`"a",`, 10) + `"a"]}`,
	}
	for i := range routes {
		for j, body := range seeds {
			if (i+j)%3 == 0 { // every seed reaches a few routes, every route a few seeds
				f.Add(uint8(i), []byte(body))
			}
		}
		f.Add(uint8(i), []byte(seeds[i%len(seeds)]))
	}
	// the limits would turn most requests away before they reach the code fuzzed
	cfg := config.Default()
	cfg.Limits = config.Limits{}
	h, _, err := newWith(cfg, storage.NewMemoryStore(), true)
	if err != nil {
		f.Fatal(err)
	}
	n := 0
	f.Fuzz(func(t *testing.T, route uint8, body []byte) {
		path := routes[int(route)%len(routes)]
		n++ // a few guests, so each gathers rounds as a typist would
		req := httptest.NewRequest("POST", path, strings.NewReader(string(body)))
		req.AddCookie(&http.Cookie{Name: "tt_guest", Value: fmt.Sprintf("fuzz-%d", n%64)})
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code >= 500 || rec.Code == 0 {
			t.Fatalf("%s %q: %d %s", path, body, rec.Code, rec.Body)
		}
	})
}
