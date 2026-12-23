package main

import (
	"encoding/xml"
	"io"
	"strings"
	"testing"

	"typetrain/internal/config"
	"typetrain/tools/sim/sim"
)

func TestPicture_IsValidSVGWithBothTypists(t *testing.T) {
	ps, err := sim.Picture(config.Default(), sim.Default())
	if err != nil {
		t.Fatal(err)
	}
	var b strings.Builder
	if err := picture(&b, ps); err != nil {
		t.Fatal(err)
	}
	d := xml.NewDecoder(strings.NewReader(b.String()))
	for {
		if _, err := d.Token(); err == io.EOF {
			break
		} else if err != nil {
			t.Fatalf("not valid XML: %v", err)
		}
	}
	for _, x := range ps {
		if !strings.Contains(b.String(), "Typist "+x.Name) || len(x.Words) == 0 {
			t.Errorf("typist %s missing or without words", x.Name)
		}
	}
}

func TestMarked_BoldsThePair(t *testing.T) {
	bold := `<tspan font-weight="700" text-decoration="underline">`
	if got := marked("there", "er"); got != "th"+bold+"er</tspan>e" {
		t.Errorf("pair: %s", got)
	}
	if got := marked("a<b", ""); got != "a&lt;b" {
		t.Errorf("escape: %s", got)
	}
}
