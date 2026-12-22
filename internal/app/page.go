//go:build !(js && wasm)

package app

import (
	"io/fs"
	"net/http"

	"typetrain/internal/static"
	"typetrain/web"
)

func registerPage(mux *http.ServeMux) { mux.Handle("/", page(web.Files())) }

// page serves the built page, or says how to build it.
func page(files fs.FS) http.Handler {
	if _, err := fs.Stat(files, "index.html"); err != nil {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			w.WriteHeader(http.StatusServiceUnavailable)
			w.Write([]byte("The page is not built: run npm run build in web/, then start the server again.\n"))
		})
	}
	return static.New(files)
}
