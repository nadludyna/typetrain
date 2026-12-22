//go:build !(js && wasm)

package app

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestPageNotBuilt(t *testing.T) {
	rec := httptest.NewRecorder()
	page(fstest.MapFS{}).ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	if rec.Code != http.StatusServiceUnavailable || !strings.Contains(rec.Body.String(), "npm run build") {
		t.Fatalf("no page: %d %s", rec.Code, rec.Body)
	}
}
