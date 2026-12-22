//go:build !(js && wasm)

// The web server: go run ./cmd/typetrain. With DATABASE_URL the data is
// kept in PostgreSQL, without it in memory until the server stops; ADDR
// changes where it listens (localhost:3000).
package main

import (
	"context"
	"errors"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"

	"typetrain/internal/app"
	"typetrain/internal/config"
	"typetrain/internal/storage"
)

func main() {
	store, err := openStore()
	if err != nil {
		log.Fatal(err)
	}
	handler, cfg, err := app.New(store, true)
	if err != nil {
		log.Fatal(err)
	}
	if addr := os.Getenv("ADDR"); addr != "" {
		cfg.Addr = addr // another address, as the browser checks and the Docker image run it
	}
	ln, err := net.Listen("tcp", cfg.Addr)
	if err != nil {
		log.Fatal(err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	log.Printf("typeTrain running. Open %s in your browser", pageURL(cfg.Addr, ln.Addr().(*net.TCPAddr).Port))
	if err := serve(ctx, newServer(cfg, handler), ln, cfg.Server); err != nil {
		log.Fatal(err)
	}
	log.Println("typeTrain stopped")
}

// pageURL is where a browser on this computer opens the page: a server that
// listens on every address (0.0.0.0 in the Docker image) is on localhost too.
// port is the one it got: addr may leave it to the system (localhost:0).
func pageURL(addr string, port int) string {
	host, _, _ := net.SplitHostPort(addr) // net.Listen has taken addr, so it splits
	if ip := net.ParseIP(host); host == "" || ip != nil && ip.IsUnspecified() {
		host = "localhost"
	}
	return "http://" + net.JoinHostPort(host, strconv.Itoa(port))
}

func openStore() (storage.Store, error) {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		log.Println("storage: memory (set DATABASE_URL to keep data in PostgreSQL)")
		return storage.NewMemoryStore(), nil
	}
	p, err := storage.OpenPostgres(url)
	if err == nil {
		log.Println("storage: PostgreSQL")
	}
	return p, err
}

// newServer limits how long a slow client may hold a connection.
func newServer(cfg config.Config, handler http.Handler) *http.Server {
	return &http.Server{
		Addr:              cfg.Addr,
		Handler:           handler,
		ReadHeaderTimeout: cfg.Server.ReadHeader,
		ReadTimeout:       cfg.Server.Read,
		WriteTimeout:      cfg.Server.Write,
		IdleTimeout:       cfg.Server.Idle,
	}
}

// serve stops on ctx: no new requests, and the running ones may finish, so a
// round being saved during a restart is not lost.
func serve(ctx context.Context, srv *http.Server, ln net.Listener, limits config.Server) error {
	done := make(chan error, 1)
	go func() {
		<-ctx.Done()
		shut, cancel := context.WithTimeout(context.Background(), limits.Shutdown)
		defer cancel()
		done <- srv.Shutdown(shut)
	}()
	if err := srv.Serve(ln); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return <-done
}
