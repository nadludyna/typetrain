package trainer

import (
	"math"
	"net/http/httptest"
	"strings"
	"testing"
)

// A value JSON cannot carry is a 500 with its error, not a 200 with nothing.
func TestWriteJSONCannotEncode(t *testing.T) {
	rec := httptest.NewRecorder()
	writeJSON(rec, 200, map[string]float64{"ms": math.Inf(1)})
	if rec.Code != 500 || !strings.Contains(rec.Body.String(), "internal error") {
		t.Fatalf("%d %q, want 500 with the error", rec.Code, rec.Body.String())
	}
}
