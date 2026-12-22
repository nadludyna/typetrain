// The in-memory Store: lost when the program stops.

package storage

import (
	"maps"
	"slices"
	"strings"
	"sync"

	"typetrain/internal/engine"
)

type MemoryStore struct {
	mu    sync.Mutex
	users map[string]*typist
}

type typist struct {
	progress Progress
	rounds   []Round // oldest first
	deleted  []Round // the rounds an import replaced: kept, never read
}

func NewMemoryStore() *MemoryStore { return &MemoryStore{users: map[string]*typist{}} }

func (m *MemoryStore) of(user string) *typist {
	t, ok := m.users[user]
	if !ok {
		t = &typist{progress: Progress{Letters: map[string]engine.KeyStat{}}}
		m.users[user] = t
	}
	return t
}

func (m *MemoryStore) Progress(user string) (Progress, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	p := m.of(user).progress
	p.Letters = maps.Clone(p.Letters)
	return p, nil
}

func (m *MemoryStore) Save(user string, p *Progress, r *Round) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	t := m.of(user)
	if p != nil {
		t.progress = *p
		t.progress.Letters = maps.Clone(p.Letters)
		if t.progress.Letters == nil {
			t.progress.Letters = map[string]engine.KeyStat{}
		}
	}
	if r != nil && !t.has(r.ID) {
		t.rounds = append(t.rounds, *r)
	}
	return nil
}

func (m *MemoryStore) HasRound(user, id string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.of(user).has(id), nil
}

func (t *typist) has(id string) bool {
	return id != "" && slices.ContainsFunc(t.rounds, func(r Round) bool { return r.ID == id })
}

func (m *MemoryStore) Rounds(user, prefix string, limit int) ([]Round, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Round{}
	all := m.of(user).rounds
	for i := len(all) - 1; i >= 0 && (limit <= 0 || len(out) < limit); i-- {
		if strings.HasPrefix(all[i].Mode, prefix) {
			out = append(out, all[i])
		}
	}
	return out, nil
}

func (m *MemoryStore) LearnChars(user string, unlocked int) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for _, r := range m.of(user).rounds {
		if r.Mode == ModeLearn && r.Unlocked >= unlocked {
			n += r.Chars
		}
	}
	return n, nil
}

func (m *MemoryStore) Heads(user, prefix string) ([]Round, error) {
	rounds, err := m.Rounds(user, prefix, 0)
	for i := range rounds {
		rounds[i].Keys = nil
	}
	return rounds, err
}

func (m *MemoryStore) Reset(user string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.users, user)
	return nil
}

func (m *MemoryStore) ResetLearn(user string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	t := m.of(user)
	t.progress = Progress{Letters: map[string]engine.KeyStat{}, Finished: t.progress.Finished, Restarts: t.progress.Restarts + 1}
	learn := func(r Round) bool { return r.Mode == ModeLearn || r.Mode == ModePractice }
	t.rounds = slices.DeleteFunc(t.rounds, learn)
	t.deleted = slices.DeleteFunc(t.deleted, learn)
	return nil
}

func (m *MemoryStore) Import(user string, p Progress, rounds []Round) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	old := m.of(user)
	t := &typist{progress: p, deleted: append(old.deleted, old.rounds...)}
	t.progress.Letters = maps.Clone(p.Letters)
	if t.progress.Letters == nil {
		t.progress.Letters = map[string]engine.KeyStat{}
	}
	seen := make(map[string]bool, len(rounds))
	for _, r := range rounds {
		if r.ID != "" && seen[r.ID] {
			continue
		}
		seen[r.ID] = true
		t.rounds = append(t.rounds, r)
	}
	m.users[user] = t
	return nil
}
