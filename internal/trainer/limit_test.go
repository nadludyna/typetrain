package trainer

import (
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"typetrain/internal/config"
)

func TestLimiter_BurstThenOneEvery(t *testing.T) {
	l := newLimiter(config.Rate{Every: time.Second, Burst: 3})
	now := time.Unix(0, 0)
	for i := range 3 {
		if d := l.wait("a", now); d != 0 {
			t.Fatalf("request %d of the burst waits %v", i+1, d)
		}
	}
	if d := l.wait("a", now); d != time.Second {
		t.Fatalf("past the burst the wait is one interval, got %v", d)
	}
	if d := l.wait("b", now); d != 0 {
		t.Fatalf("another guest has a burst of their own, waits %v", d)
	}
	if d := l.wait("a", now.Add(time.Second)); d != 0 {
		t.Fatalf("after an interval one more goes through, waits %v", d)
	}
	if d := l.wait("a", now.Add(time.Second)); d == 0 {
		t.Fatal("and only one")
	}
	if d := newLimiter(config.Rate{}).wait("a", now); d != 0 {
		t.Fatal("no rate: no limit")
	}
}

func TestLimiter_ForgetsFullBuckets(t *testing.T) {
	l := newLimiter(config.Rate{Every: time.Second, Burst: 1})
	now := time.Unix(0, 0)
	for i := range forgetAt {
		l.wait(string(rune(i)), now)
	}
	l.wait("late", now.Add(time.Hour))
	if len(l.of) != 1 {
		t.Fatalf("an hour later the full buckets are dropped: %d left", len(l.of))
	}
}

func TestLimited_Answers429WithRetryAfter(t *testing.T) {
	h := Limited(config.Rate{Every: time.Minute, Burst: 1}, func(w http.ResponseWriter, r *http.Request, user string) { Done(w) })
	for i, want := range []int{200, 429} {
		rec := httptest.NewRecorder()
		h(rec, httptest.NewRequest("POST", "/", nil), "guest")
		if rec.Code != want {
			t.Fatalf("request %d: %d, want %d", i+1, rec.Code, want)
		}
		if want == 429 && rec.Header().Get("Retry-After") != "60" {
			t.Fatalf("Retry-After %q", rec.Header().Get("Retry-After"))
		}
	}
}

func TestOneAtATime_WaitsThenSaysBusy(t *testing.T) {
	release := make(chan struct{})
	inside := make(chan struct{})
	h := OneAtATime(1, 50*time.Millisecond, func(w http.ResponseWriter, r *http.Request, user string) {
		inside <- struct{}{}
		<-release
		Done(w)
	})
	var wg sync.WaitGroup
	wg.Go(func() { h(httptest.NewRecorder(), httptest.NewRequest("POST", "/", nil), "a") })
	<-inside
	rec := httptest.NewRecorder()
	h(rec, httptest.NewRequest("POST", "/", nil), "b")
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("a second import while the first is read: %d, want 503", rec.Code)
	}
	close(release)
	wg.Wait()
	go func() { <-inside }()
	rec = httptest.NewRecorder()
	h(rec, httptest.NewRequest("POST", "/", nil), "b")
	if rec.Code != http.StatusOK {
		t.Fatalf("once the first is done the next goes through: %d", rec.Code)
	}
}

// Retry-After is the wait in whole seconds, rounded up: a wait of exactly a
// minute is 60, not 61 (Windows' clock often gives exactly a minute).
func TestRetryAfterRoundsUp(t *testing.T) {
	for d, want := range map[time.Duration]string{
		time.Minute:                        "60",
		time.Minute - 500*time.Millisecond: "60",
		time.Minute + time.Millisecond:     "61",
		time.Millisecond:                   "1",
	} {
		if got := retryAfter(d); got != want {
			t.Errorf("%v: %s, want %s", d, got, want)
		}
	}
}
