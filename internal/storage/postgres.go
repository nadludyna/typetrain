//go:build !(js && wasm)

// The PostgreSQL Store, through the standard database/sql; pgx is only the
// driver. Not in the GitHub Pages build.

package storage

import (
	"database/sql"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"sort"
	"strconv"
	"strings"

	_ "github.com/jackc/pgx/v5/stdlib"

	"typetrain/internal/engine"
)

//go:embed migrations/*.sql
var migrations embed.FS

type PostgresStore struct {
	db *sql.DB
}

func OpenPostgres(url string) (*PostgresStore, error) {
	db, err := sql.Open("pgx", url)
	if err != nil {
		return nil, err
	}
	if err := db.Ping(); err != nil {
		db.Close()
		return nil, fmt.Errorf("cannot reach the database: %w", err)
	}
	if err := migrate(db); err != nil {
		db.Close()
		return nil, fmt.Errorf("migrations: %w", err)
	}
	return &PostgresStore{db: db}, nil
}

func (p *PostgresStore) Close() error { return p.db.Close() }

// migrate applies, in number order, each migrations/NNN_*.sql file the
// database has not recorded yet, each in a transaction.
func migrate(db *sql.DB) error {
	if _, err := db.Exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
		version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`); err != nil {
		return err
	}
	names, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		return err
	}
	sort.Strings(names)
	for _, name := range names {
		version, err := strconv.Atoi(strings.SplitN(strings.TrimPrefix(name, "migrations/"), "_", 2)[0])
		if err != nil {
			return fmt.Errorf("%s: the file name must start with a number", name)
		}
		var done bool
		if err := db.QueryRow(`SELECT EXISTS (SELECT 1 FROM schema_migrations WHERE version = $1)`, version).Scan(&done); err != nil {
			return err
		}
		if done {
			continue
		}
		body, err := migrations.ReadFile(name)
		if err != nil {
			return err
		}
		err = inTx(db, func(tx *sql.Tx) error {
			if _, err := tx.Exec(string(body)); err != nil {
				return fmt.Errorf("%s: %w", name, err)
			}
			_, err := tx.Exec(`INSERT INTO schema_migrations (version) VALUES ($1)`, version)
			return err
		})
		if err != nil {
			return err
		}
	}
	return nil
}

func inTx(db *sql.DB, f func(tx *sql.Tx) error) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	if err := f(tx); err != nil {
		tx.Rollback()
		return err
	}
	return tx.Commit()
}

func (p *PostgresStore) Progress(user string) (Progress, error) { return progressOf(p.db, user) }

// progressOf reads the typist's progress from the database or in a transaction.
func progressOf(from interface {
	QueryRow(query string, args ...any) *sql.Row
}, user string) (Progress, error) {
	var letters []byte
	out := Progress{Letters: map[string]engine.KeyStat{}}
	err := from.QueryRow(`SELECT letters, unlocked, lap, mastery, finished, restarts FROM progress WHERE user_id = $1`, user).
		Scan(&letters, &out.Unlocked, &out.Lap, &out.Mastery, &out.Finished, &out.Restarts)
	if errors.Is(err, sql.ErrNoRows) {
		return out, nil
	}
	if err != nil {
		return out, err
	}
	return out, json.Unmarshal(letters, &out.Letters)
}

func (p *PostgresStore) Save(user string, pr *Progress, r *Round) error {
	return inTx(p.db, func(tx *sql.Tx) error {
		if pr != nil {
			if err := saveProgress(tx, user, *pr); err != nil {
				return err
			}
		}
		if r == nil {
			return nil
		}
		return addRound(tx, user, *r)
	})
}

func saveProgress(tx *sql.Tx, user string, pr Progress) error {
	if pr.Letters == nil {
		pr.Letters = map[string]engine.KeyStat{}
	}
	letters, err := json.Marshal(pr.Letters)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO progress (user_id, letters, unlocked, lap, mastery, finished, restarts) VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (user_id) DO UPDATE SET letters = EXCLUDED.letters, unlocked = EXCLUDED.unlocked, lap = EXCLUDED.lap,
			mastery = EXCLUDED.mastery, finished = EXCLUDED.finished, restarts = EXCLUDED.restarts`,
		user, letters, pr.Unlocked, pr.Lap, pr.Mastery, pr.Finished, pr.Restarts)
	return err
}

// addRound keeps a round once: a second round with the same ID is dropped.
func addRound(tx *sql.Tx, user string, r Round) error {
	var keys []byte
	if r.Keys != nil {
		var err error
		if keys, err = json.Marshal(r.Keys); err != nil {
			return err
		}
	}
	var id any
	if r.ID != "" {
		id = r.ID
	}
	_, err := tx.Exec(`INSERT INTO rounds
		(user_id, round_id, mode, kind, level, lap, length, wpm, accuracy, chars, consistency, unlocked, finished_at, keys, difficulty, struck)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
		ON CONFLICT (user_id, round_id) WHERE deleted_at IS NULL DO NOTHING`,
		user, id, r.Mode, r.Kind, r.Level, r.Lap, r.Length, r.WPM, r.Accuracy, r.Chars, r.Consistency, r.Unlocked, r.FinishedAt, keys, r.Difficulty, r.Struck)
	return err
}

func (p *PostgresStore) HasRound(user, id string) (bool, error) {
	if id == "" {
		return false, nil
	}
	var found bool
	err := p.db.QueryRow(`SELECT EXISTS (SELECT 1 FROM rounds WHERE user_id = $1 AND round_id = $2 AND deleted_at IS NULL)`, user, id).Scan(&found)
	return found, err
}

func (p *PostgresStore) Rounds(user, prefix string, limit int) ([]Round, error) {
	return p.read(user, prefix, limit, "keys")
}

func (p *PostgresStore) Heads(user, prefix string) ([]Round, error) {
	return p.read(user, prefix, 0, "NULL::jsonb")
}

// read is the typist's rounds, newest first; keys is the presses' column, or NULL to leave them out.
func (p *PostgresStore) read(user, prefix string, limit int, keys string) ([]Round, error) {
	query := `SELECT COALESCE(round_id, ''), mode, kind, level, lap, length, wpm, accuracy, chars, consistency, unlocked, finished_at, difficulty, struck, ` + keys + `
		FROM rounds WHERE user_id = $1 AND deleted_at IS NULL AND starts_with(mode, $2) ORDER BY id DESC`
	args := []any{user, prefix}
	if limit > 0 {
		query += ` LIMIT $3`
		args = append(args, limit)
	}
	rows, err := p.db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Round{}
	for rows.Next() {
		var r Round
		var keys []byte
		if err := rows.Scan(&r.ID, &r.Mode, &r.Kind, &r.Level, &r.Lap, &r.Length, &r.WPM, &r.Accuracy, &r.Chars,
			&r.Consistency, &r.Unlocked, &r.FinishedAt, &r.Difficulty, &r.Struck, &keys); err != nil {
			return nil, err
		}
		if keys != nil {
			if err := json.Unmarshal(keys, &r.Keys); err != nil {
				return nil, err
			}
		}
		r.FinishedAt = r.FinishedAt.UTC()
		out = append(out, r)
	}
	return out, rows.Err()
}

func (p *PostgresStore) LearnChars(user string, unlocked int) (int, error) {
	var n int
	err := p.db.QueryRow(`SELECT COALESCE(SUM(chars), 0) FROM rounds
		WHERE user_id = $1 AND deleted_at IS NULL AND mode = $2 AND unlocked >= $3`, user, ModeLearn, unlocked).Scan(&n)
	return n, err
}

func (p *PostgresStore) Reset(user string) error {
	return inTx(p.db, func(tx *sql.Tx) error {
		if _, err := tx.Exec(`DELETE FROM progress WHERE user_id = $1`, user); err != nil {
			return err
		}
		_, err := tx.Exec(`DELETE FROM rounds WHERE user_id = $1`, user)
		return err
	})
}

func (p *PostgresStore) ResetLearn(user string) error {
	return inTx(p.db, func(tx *sql.Tx) error {
		pr, err := progressOf(tx, user)
		if err != nil {
			return err
		}
		if err := saveProgress(tx, user, pr.StartOver()); err != nil {
			return err
		}
		_, err = tx.Exec(`DELETE FROM rounds WHERE user_id = $1 AND mode = $2`, user, ModeLearn)
		return err
	})
}

func (p *PostgresStore) Import(user string, pr Progress, rounds []Round) error {
	return inTx(p.db, func(tx *sql.Tx) error {
		if _, err := tx.Exec(`UPDATE rounds SET deleted_at = now() WHERE user_id = $1 AND deleted_at IS NULL`, user); err != nil {
			return err
		}
		if err := saveProgress(tx, user, pr); err != nil {
			return err
		}
		for _, r := range rounds {
			if err := addRound(tx, user, r); err != nil {
				return err
			}
		}
		return nil
	})
}
