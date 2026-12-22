// Package layout reads a keyboard layout: its keys in rows, each with its finger.
package layout

import (
	"encoding/json"
	"fmt"
	"strings"
)

type Key struct {
	Char   string `json:"char"`
	Finger string `json:"finger"`
	Home   bool   `json:"home,omitempty"`
}

// Finger is a finger and its colour: the same finger of either hand wears one,
// four colours far apart, so a key's finger is told at a glance. Color is for
// the dark page; Light, deeper, for the light one.
type Finger struct {
	Name  string `json:"name"`
	Color string `json:"color"`
	Light string `json:"light"`
}

type Layout struct {
	Fingers map[string]Finger `json:"fingers"`
	Rows    [][]Key           `json:"rows"`
	Offsets []float64         `json:"offsets"`
}

func Parse(data []byte) (*Layout, error) {
	var l Layout
	if err := json.Unmarshal(data, &l); err != nil {
		return nil, fmt.Errorf("layout json: %w", err)
	}
	for _, row := range l.Rows {
		for _, k := range row {
			if _, ok := l.Fingers[k.Finger]; !ok {
				return nil, fmt.Errorf("key %q uses unknown finger %q", k.Char, k.Finger)
			}
		}
	}
	return &l, nil
}

// FingerOf is the finger of every key but the space bar, by its character.
func (l *Layout) FingerOf() map[string]string {
	out := map[string]string{}
	for _, row := range l.Rows {
		for _, k := range row {
			if k.Char != " " {
				out[k.Char] = k.Finger
			}
		}
	}
	return out
}

func (l *Layout) RestingKeys() []string {
	for _, row := range l.Rows {
		bump := false
		for _, k := range row {
			bump = bump || k.Home
		}
		if !bump {
			continue
		}
		var out []string
		taken := map[string]bool{}
		for _, k := range row {
			if k.Home && !taken[k.Finger] {
				taken[k.Finger] = true
				out = append(out, k.Char)
			}
		}
		for i := len(row) - 1; i >= 0; i-- {
			if k := row[i]; strings.HasPrefix(k.Finger, "l") && !taken[k.Finger] {
				taken[k.Finger] = true
				out = append(out, k.Char)
			}
		}
		for _, k := range row {
			if strings.HasPrefix(k.Finger, "r") && !taken[k.Finger] {
				taken[k.Finger] = true
				out = append(out, k.Char)
			}
		}
		return out
	}
	return nil
}
