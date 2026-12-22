//go:build !(js && wasm)

package main

import (
	"context"
	"io"
	"net"
	"net/http"
	"testing"
	"time"

	"typetrain/internal/config"
)

func TestServer_HasTimeouts(t *testing.T) {
	cfg := config.Default()
	srv := newServer(cfg, http.NotFoundHandler())
	for name, d := range map[string]time.Duration{
		"ReadHeaderTimeout": srv.ReadHeaderTimeout, "ReadTimeout": srv.ReadTimeout,
		"WriteTimeout": srv.WriteTimeout, "IdleTimeout": srv.IdleTimeout,
	} {
		if d <= 0 {
			t.Errorf("%s is %v: a slow client could hold a connection forever", name, d)
		}
	}
	if cfg.Server.Shutdown <= 0 {
		t.Errorf("Shutdown is %v", cfg.Server.Shutdown)
	}
}

// The address in the log is one that a browser on this computer opens, also from a server that listens on every one or
// lets the system pick the port.
func TestPageURL(t *testing.T) {
	for _, c := range []struct {
		addr string
		port int // the one the server got
		want string
	}{
		{"localhost:3000", 3000, "http://localhost:3000"},
		{"0.0.0.0:3000", 3000, "http://localhost:3000"},
		{"[::]:3000", 3000, "http://localhost:3000"},
		{":3000", 3000, "http://localhost:3000"},
		{"192.168.1.20:8080", 8080, "http://192.168.1.20:8080"},
		{"[::1]:8080", 8080, "http://[::1]:8080"},
		{"localhost:0", 41234, "http://localhost:41234"},
	} {
		if got := pageURL(c.addr, c.port); got != c.want {
			t.Errorf("%s on port %d: %s, want %s", c.addr, c.port, got, c.want)
		}
	}
}

// A request that is running when the stop signal comes still gets its answer.
func TestServer_StopsAfterRunningRequests(t *testing.T) {
	started, release := make(chan struct{}), make(chan struct{})
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		close(started)
		<-release
		io.WriteString(w, "saved")
	})
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	cfg := config.Default()
	ctx, stop := context.WithCancel(context.Background())
	served := make(chan error, 1)
	go func() { served <- serve(ctx, newServer(cfg, handler), ln, cfg.Server) }()

	answer := make(chan string, 1)
	go func() {
		res, err := http.Post("http://"+ln.Addr().String()+"/api/learn/results", "application/json", nil)
		if err != nil {
			answer <- "error: " + err.Error()
			return
		}
		body, _ := io.ReadAll(res.Body)
		res.Body.Close()
		answer <- string(body)
	}()
	<-started
	stop()
	time.Sleep(50 * time.Millisecond)
	select {
	case err := <-served:
		t.Fatalf("server stopped before the running request ended: %v", err)
	default:
	}
	close(release)
	if got := <-answer; got != "saved" {
		t.Errorf("running request got %q, want its answer", got)
	}
	select {
	case err := <-served:
		if err != nil {
			t.Errorf("serve: %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("server did not stop")
	}
	if _, err := net.DialTimeout("tcp", ln.Addr().String(), time.Second); err == nil {
		t.Error("server still takes connections after the stop")
	}
}
