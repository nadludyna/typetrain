// Package app puts the program together: the words, the store, the modes
// and the page. The server and the GitHub Pages build both start here.
package app

import (
	"io/fs"
	"math"
	"net/http"
	"time"

	"typetrain/internal/config"
	"typetrain/internal/modes/learn"
	"typetrain/internal/modes/practice"
	"typetrain/internal/static"
	"typetrain/internal/storage"
	"typetrain/internal/trainer"
	"typetrain/web"
)

// New is the whole program as one handler. guests: a guest cookie per
// browser (the server); without, one typist (GitHub Pages).
func New(store storage.Store, guests bool) (http.Handler, config.Config, error) {
	return newWith(config.Default(), store, guests)
}

func newWith(cfg config.Config, store storage.Store, guests bool) (http.Handler, config.Config, error) {
	cfg.Guests = guests
	if !guests {
		// the limits guard a server from its many guests; in the typist's own browser they would only keep out what it kept
		cfg.Limits, cfg.MaxImportBytes, cfg.MaxImportRounds = config.Limits{}, math.MaxInt, math.MaxInt
	}
	words, err := trainer.LoadWords(cfg, time.Now().UnixNano())
	if err != nil {
		return nil, cfg, err
	}
	t := trainer.New(cfg, store, words)
	mux := http.NewServeMux()
	learn.Register(mux, t)
	practice.Register(mux, t)
	registerData(mux, t)
	mux.HandleFunc("GET /api/layout", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(words.Layout)
	})
	mux.Handle("/", page(web.Files()))
	return secure(sameOrigin(t.WithGuest(mux))), cfg, nil
}

// sameOrigin lets only the page itself write. The guest cookie is SameSite=Lax,
// and to a cookie every localhost port is one site: without this a page on
// another port could post a form to /api/reset. A browser always says where a
// request comes from (Sec-Fetch-Site, Origin); a request without either is no
// browser's, so it carries no typist's cookie by accident.
func sameOrigin(next http.Handler) http.Handler {
	p := http.NewCrossOriginProtection()
	p.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusForbidden)
		w.Write([]byte(`{"error":"only the page itself may change your data"}` + "\n"))
	}))
	return p.Handler(next)
}

// policy lets the page load scripts, styles, fonts, images and data only from
// the site, and no other site frame it. Style attributes stay allowed: the page
// sets positions and colours on elements as it runs, but no <style> or
// stylesheet from elsewhere.
const policy = "default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; " +
	"img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; " +
	"form-action 'none'; frame-ancestors 'none'"

// permissions turns off what the page never uses: the camera, the microphone,
// where you are, payments, sensors and the like.
const permissions = "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), " +
	"accelerometer=(), gyroscope=(), magnetometer=(), display-capture=(), interest-cohort=()"

// secure adds the security headers to every response.
func secure(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", policy)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("X-Frame-Options", "DENY")
		// everything is the site's own: no other site may read it or share a window with it
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("Cross-Origin-Embedder-Policy", "require-corp")
		h.Set("Permissions-Policy", permissions)
		next.ServeHTTP(w, r)
	})
}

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
