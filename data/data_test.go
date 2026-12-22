package data

import (
	"strings"
	"testing"
)

// The program takes the list as it is, so each word must be one the trainer
// can ask for, of a to z, and in the list once.
func TestWords(t *testing.T) {
	seen := map[string]bool{}
	for _, w := range strings.Fields(string(Words)) {
		if strings.Trim(w, "abcdefghijklmnopqrstuvwxyz") != "" {
			t.Errorf("%q is not of the letters a to z", w)
		}
		if seen[w] {
			t.Errorf("%q is in the list twice", w)
		}
		seen[w] = true
	}
	if len(seen) == 0 {
		t.Error("the list is empty")
	}
}
