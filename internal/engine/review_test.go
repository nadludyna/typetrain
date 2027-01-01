package engine

import (
	"slices"
	"testing"
)

func TestReviewFirstAttempts(t *testing.T) {
	p := learnParams()
	p.LearnWords = 10
	// Ten original words, then successful corrections. The pair is specific
	// enough to rank ahead of its second letter on the same evidence.
	keys := typed([]string{"eat", "eat", "eat", "eat", "eat", "eat", "eat", "eat", "last", "fast", "last", "fast"})
	for i := range keys {
		if keys[i].Char == "s" && i < 42 {
			keys[i].Errors = 1
		}
	}
	got := Reviews([][]Sample{keys}, p)
	if len(got) != 2 || got[0] != (Review{Target: "as", Misses: 2, Seen: 2}) || got[1].Target != "s" {
		t.Fatal(got)
	}
	if more := Reviews([][]Sample{typed([]string{"last", "fast", "past"}), keys}, p); len(more) != 0 {
		t.Fatal(more)
	}
	one := typed([]string{"assassins"})
	for i := range one {
		if one[i].Char == "s" {
			one[i].Errors = 2
		}
	}
	if len(Reviews([][]Sample{one}, p)) != 0 {
		t.Fatal("one word led to a review")
	}
}

func TestReviewRelativeTiming(t *testing.T) {
	p := learnParams()
	words := []string{"that", "then", "think", "other", "them", "thin", "there", "theatre"}
	slow := typed(words, "th")
	has := func(rows ...[]Sample) bool {
		return slices.ContainsFunc(Reviews(rows, p), func(r Review) bool { return r.Slow && r.Target == "th" })
	}
	if !has(slow) || has(typed(words)) {
		t.Fatal("wrong timing decision")
	}
	if has(typed([]string{"that", "then", "thin"}), slow) {
		t.Fatal("three fluent moves should retire the drill")
	}
	for i := range slow {
		if slow[i].Ms == 900 {
			slow[i].Ms = 3000
		}
	}
	if has(slow) {
		t.Fatal("long pauses are not slow pairs")
	}
	if has(typed([]string{"a", "s", "a", "s", "a", "s"})) {
		t.Fatal("pair across spaces")
	}
}

func TestReviewFitsFocusAndBudget(t *testing.T) {
	p := learnParams()
	for _, tc := range []struct{ fill, miss, budget int }{{0, 2, 5}, {50, 3, 8}, {75, 3, 5}} {
		g := realGen(3)
		r := everything(g)
		r.Focus = "t"
		r.Letters["t"] = KeyStat{Fill: tc.fill}
		r.Reviews = []Review{{Target: "zz"}, {Target: "th", Misses: tc.miss}}
		b := g.build(r, p)
		if b.review == nil || b.review.Target != "th" || b.budget != tc.budget {
			t.Fatal(b.review, b.budget)
		}
		got := slices.Concat(g.Portions(5, r, p).Words...)[:25]
		if len(with(got, "th")) < tc.budget || len(with(got, "t")) != 25 {
			t.Fatal(got)
		}
	}
}
