package layout

import (
	"maps"
	"sort"
	"strings"
	"testing"

	"typetrain/data"
)

// The keys under the resting fingers of the built-in QWERTY: the home row.
func TestRestingKeys(t *testing.T) {
	l, err := Parse(data.Layout)
	if err != nil {
		t.Fatal(err)
	}
	got := l.RestingKeys()
	sort.Strings(got)
	if strings.Join(got, "") != ";adfjkls" {
		t.Errorf("resting keys: %v", got)
	}
}

func TestRestingKeys_NoBumps(t *testing.T) {
	l := &Layout{Rows: [][]Key{{{Char: "a", Finger: "lp"}}}}
	if got := l.RestingKeys(); len(got) != 0 {
		t.Errorf("got %v, want none", got)
	}
}

func TestFingerOf(t *testing.T) {
	l, err := Parse([]byte(`{"fingers":{"lp":{},"lr":{},"ri":{},"th":{}},"rows":[
		[{"char":"q","finger":"lp"},{"char":"w","finger":"lr"}],
		[{"char":"a","finger":"lp"},{"char":"j","finger":"ri"}],
		[{"char":" ","finger":"th"}]]}`))
	if err != nil {
		t.Fatal(err)
	}
	if got, want := l.FingerOf(), map[string]string{"q": "lp", "w": "lr", "a": "lp", "j": "ri"}; !maps.Equal(got, want) {
		t.Fatalf("fingers %v, want %v (no space bar)", got, want)
	}
}
