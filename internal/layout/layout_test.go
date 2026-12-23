package layout

import (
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
