package config

import (
	"testing"

	"typetrain/internal/storage"
)

func TestValidLength(t *testing.T) {
	c := Default()
	for _, x := range []struct {
		kind, length string
		ok           bool
	}{
		{"", "words-30", true},
		{"", "time-47", false},
		{storage.KindSprint, "time-15", true},
		{storage.KindChase, "time-47", true},
		{storage.KindChase, "time-0", true},
		{storage.KindChase, "time-3601", false},
		{storage.KindChase, "time-+5", false},
		{storage.KindChase, "time-05", false},
		{storage.KindChase, "time-", false},
		{storage.KindChase, "words-30", false},
	} {
		if c.ValidLength(x.kind, x.length) != x.ok {
			t.Errorf("%q round of %q: want %v", x.kind, x.length, x.ok)
		}
	}
}
