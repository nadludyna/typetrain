package main

import (
	"os"
	"strings"
	"testing"
)

func TestFill_ReplacesOnlyBetweenTheMarkers(t *testing.T) {
	doc := "intro\n\n<!-- sim:a -->\n\nold a\n<!-- /sim -->\n\nmiddle\n\n<!-- sim:b -->\n<!-- /sim -->\n\nend\n"
	got, err := fill(doc, []table{{"a", "new a\n"}, {"b", "new b\n"}})
	if err != nil {
		t.Fatal(err)
	}
	want := "intro\n\n<!-- sim:a -->\n\nnew a\n\n<!-- /sim -->\n\nmiddle\n\n<!-- sim:b -->\n\nnew b\n\n<!-- /sim -->\n\nend\n"
	if got != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
	again, err := fill(got, []table{{"a", "new a\n"}, {"b", "new b\n"}})
	if err != nil || again != got {
		t.Errorf("filling twice changed the file:\n%s", again)
	}
}

func TestFill_FailsWithoutAPlace(t *testing.T) {
	if _, err := fill("<!-- sim:a -->\n<!-- /sim -->\n", []table{{"b", "x\n"}}); err == nil {
		t.Error("a table with no marker line went nowhere without an error")
	}
	if _, err := fill("<!-- sim:a -->\nno end\n", []table{{"a", "x\n"}}); err == nil {
		t.Error("a marker with no end line gave no error")
	}
}

func TestFill_TheDocHasAPlaceForEveryTable(t *testing.T) {
	doc, err := os.ReadFile("../../data/simulation.md")
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range tableNames {
		if !strings.Contains(string(doc), "<!-- sim:"+name+" -->\n") {
			t.Errorf("data/simulation.md has no place for the table %s", name)
		}
	}
}
