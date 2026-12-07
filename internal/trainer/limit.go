// Limits on what costs the server most: how often one guest may send a
// round's result or a backup, and how many backups are read at once.

package trainer

import (
	"context"
	"math"
	"net/http"
	"strconv"
	"sync"
	"time"

	"typetrain/internal/config"
)

// bucket is one guest's allowance: it refills by one every Rate.Every, up to
// Rate.Burst.
type bucket struct {
	left float64
	at   time.Time
}

// limiter is a config.Rate for every guest.
type limiter struct {
	rate config.Rate
	mu   sync.Mutex
	of   map[string]*bucket
}

// forgetAt: past this many guests the full buckets are dropped; a full bucket
// is the same as none.
const forgetAt = 10000

func newLimiter(rate config.Rate) *limiter {
	return &limiter{rate: rate, of: map[string]*bucket{}}
}

// wait is how long user must wait before the next request, 0 for none.
func (l *limiter) wait(user string, now time.Time) time.Duration {
	if l.rate.Every <= 0 {
		return 0
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	burst := float64(max(l.rate.Burst, 1))
	b := l.of[user]
	if b == nil {
		if len(l.of) >= forgetAt {
			l.forget(now, burst)
		}
		b = &bucket{left: burst, at: now}
		l.of[user] = b
	}
	b.left = min(burst, b.left+float64(now.Sub(b.at))/float64(l.rate.Every))
	b.at = now
	if b.left < 1 {
		return time.Duration((1 - b.left) * float64(l.rate.Every))
	}
	b.left--
	return 0
}

func (l *limiter) forget(now time.Time, burst float64) {
	for user, b := range l.of {
		if b.left+float64(now.Sub(b.at))/float64(l.rate.Every) >= burst {
			delete(l.of, user)
		}
	}
}

// Limited lets h answer only as often as rate allows for one guest; past it
// the answer is 429 with the seconds to wait.
func Limited(rate config.Rate, h Handler) Handler {
	l := newLimiter(rate)
	return func(w http.ResponseWriter, r *http.Request, user string) {
		if d := l.wait(user, time.Now()); d > 0 {
			w.Header().Set("Retry-After", retryAfter(d))
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "too many requests: try again in a moment"})
			return
		}
		h(w, r, user)
	}
}

// OneAtATime lets at most n requests through h at the same time, from every
// guest; the next waits up to wait for its turn, then the answer is 503.
func OneAtATime(n int, wait time.Duration, h Handler) Handler {
	if n <= 0 {
		return h
	}
	turns := make(chan struct{}, n)
	return func(w http.ResponseWriter, r *http.Request, user string) {
		ctx, cancel := context.WithTimeout(r.Context(), wait)
		defer cancel()
		select {
		case turns <- struct{}{}:
			defer func() { <-turns }()
			h(w, r, user)
		case <-ctx.Done():
			w.Header().Set("Retry-After", retryAfter(wait))
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "busy: try again in a moment"})
		}
	}
}

// retryAfter is d in whole seconds, rounded up: asked to come back sooner, a
// client would only be refused again.
func retryAfter(d time.Duration) string {
	return strconv.Itoa(int(math.Ceil(d.Seconds())))
}
