// HTTP helpers: who a request belongs to, and JSON in and out.

package trainer

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"typetrain/internal/storage"
)

// Handler serves one route for one typist.
type Handler func(w http.ResponseWriter, r *http.Request, user string)

// Route turns h into a handler that first finds the typist of the request.
func (t *Trainer) Route(h Handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) { h(w, r, t.userOf(r)) }
}

const guestCookie = "tt_guest"

// NewGuestHeader marks an answer to a request that came without the cookie:
// the page itself was the first request, so on an API call it means the
// cookie went (expired or cleared) and the page now speaks for a new guest.
const NewGuestHeader = "X-New-Guest"

// userOf: every browser is its own guest, kept by a random token in a
// cookie; the store holds only the token's hash, never what opens the data.
// Without guests (GitHub Pages, one person in one browser) there is one typist.
func (t *Trainer) userOf(r *http.Request) string {
	if !t.Cfg.Guests {
		return storage.LocalUser
	}
	sum := sha256.Sum256([]byte(guestToken(r)))
	return storage.GuestPrefix + hex.EncodeToString(sum[:])
}

// guestToken is the request's guest token: the last one that is not empty, so
// a browser that sent the cookie empty gets the one WithGuest added after it.
func guestToken(r *http.Request) string {
	token := ""
	for _, c := range r.Cookies() {
		if c.Name == guestCookie && c.Value != "" {
			token = c.Value
		}
	}
	return token
}

// WithGuest gives a browser without the cookie a new guest token. The page
// itself is the first request, so the cookie is there before any API call.
func (t *Trainer) WithGuest(next http.Handler) http.Handler {
	if !t.Cfg.Guests {
		return next
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if guestToken(r) == "" {
			raw := make([]byte, 32)
			if _, err := rand.Read(raw); err != nil {
				Fail(w, err)
				return
			}
			token := hex.EncodeToString(raw)
			http.SetCookie(w, &http.Cookie{
				Name: guestCookie, Value: token, Path: "/", MaxAge: int((time.Duration(t.Cfg.GuestDays) * 24 * time.Hour).Seconds()),
				HttpOnly: true, SameSite: http.SameSiteLaxMode, Secure: r.TLS != nil,
			})
			w.Header().Set(NewGuestHeader, "1")
			r.AddCookie(&http.Cookie{Name: guestCookie, Value: token})
		}
		next.ServeHTTP(w, r)
	})
}

// Read decodes a JSON body of at most limit bytes into v; on a bad body it
// answers 400 and returns false.
func Read(w http.ResponseWriter, r *http.Request, limit int, v any) bool {
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, int64(limit))).Decode(v); err != nil {
		Bad(w, "invalid JSON")
		return false
	}
	return true
}

func JSON(w http.ResponseWriter, v any) { writeJSON(w, http.StatusOK, v) }

// OK is the answer of a route that only does something.
type OK struct {
	OK bool `json:"ok"`
}

func Done(w http.ResponseWriter) { JSON(w, OK{OK: true}) }

func Bad(w http.ResponseWriter, msg string) {
	writeJSON(w, http.StatusBadRequest, map[string]string{"error": msg})
}

func Fail(w http.ResponseWriter, err error) {
	log.Println("error:", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
}

// writeJSON answers with v. An answer is one guest's own data: no cache on
// the way may keep it. v is encoded before the status goes out, so a value
// JSON cannot carry is a 500 the log names, not a 200 with an empty body.
func writeJSON(w http.ResponseWriter, status int, v any) {
	var body bytes.Buffer
	if err := json.NewEncoder(&body).Encode(v); err != nil {
		log.Printf("encode answer: %v", err)
		status = http.StatusInternalServerError
		body.Reset()
		body.WriteString(`{"error":"internal error"}` + "\n")
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	w.Write(body.Bytes())
}
