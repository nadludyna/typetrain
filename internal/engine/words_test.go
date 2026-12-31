package engine

import "testing"

func TestRight_WordsWithTheLetterAndNoMistake(t *testing.T) {
	keys := typed([]string{"at", "sad", "tea", "sad", "it"})
	keys[7].Errors = 1 // the t of tea
	keys[13].Skipped, keys = "", keys[:14]
	for letter, want := range map[string]int{"": 3, "t": 1, "s": 2, "q": 0} {
		if got := Right(keys[:13], letter); got != want {
			t.Errorf("%q: %d words right, want %d", letter, got, want)
		}
	}
	cut := typed([]string{"at", "it"})[:4]
	cut[3].Skipped = "t"
	if got := Right(cut, ""); got != 1 {
		t.Errorf("a word cut off by the end counts: %d right, want 1", got)
	}
}
