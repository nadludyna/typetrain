// Command sim types simulated typists through the modes as the app builds
// them, with the app's own settings, and prints the tables of
// data/simulation.md; -write puts them into the file.
package main

import (
	"flag"
	"fmt"
	"os"
	"runtime"
	"slices"
	"strings"
	"sync"

	"typetrain/internal/config"
	"typetrain/tools/sim/sim"
)

func main() {
	p := sim.Default()
	flag.IntVar(&p.Runs, "runs", p.Runs, "typists per table row")
	svg := flag.String("svg", "", "write the picture of two typists to this file instead of the tables")
	write := flag.String("write", "", "put the tables into this Markdown file, each between its <!-- sim:name --> and <!-- /sim --> lines")
	flag.Parse()
	if err := run(config.Default(), p, *svg, *write); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(cfg config.Config, p sim.Params, svg, write string) error {
	if svg != "" {
		return writePicture(svg, cfg, p)
	}
	var tables []table
	for _, f := range []func(config.Config, sim.Params) ([]table, error){learn, speed, levels} {
		t, err := f(cfg, p)
		if err != nil {
			return err
		}
		tables = append(tables, t...)
	}
	if write == "" {
		for _, t := range tables {
			fmt.Printf("<!-- sim:%s -->\n\n%s\n", t.name, t.md)
		}
		return nil
	}
	doc, err := os.ReadFile(write)
	if err != nil {
		return err
	}
	out, err := fill(string(doc), tables)
	if err != nil {
		return fmt.Errorf("%s: %w", write, err)
	}
	return os.WriteFile(write, []byte(out), 0o644)
}

// The tables' names: each has its place in data/simulation.md.
const (
	learnOpen      = "learn-open"
	learnControl   = "learn-control"
	speedGoal      = "reinforce-goal"
	speedControl   = "reinforce-control"
	levelsSwitched = "levels"
)

var tableNames = []string{learnOpen, learnControl, speedGoal, speedControl, levelsSwitched}

// table is one result: what was measured, in a line, and the Markdown table.
type table struct {
	name, md string
}

// fill puts each table between its marker lines in doc, replacing what stood there.
func fill(doc string, tables []table) (string, error) {
	const end = "<!-- /sim -->"
	for _, t := range tables {
		start := fmt.Sprintf("<!-- sim:%s -->\n", t.name)
		i := strings.Index(doc, start)
		if i < 0 {
			return "", fmt.Errorf("no %q line for the table %s", strings.TrimSpace(start), t.name)
		}
		from := i + len(start)
		j := strings.Index(doc[from:], end)
		if j < 0 {
			return "", fmt.Errorf("no %q line after the table %s", end, t.name)
		}
		doc = doc[:from] + "\n" + t.md + "\n" + doc[from+j:]
	}
	return doc, nil
}

var sources = []sim.Words{sim.AppWords, sim.RandomWords}

func learn(cfg config.Config, p sim.Params) ([]table, error) {
	letters := len(cfg.Alphabet)
	var b strings.Builder
	fmt.Fprintf(&b, "Median of %d typists of each kind; stuck: did not open every letter in %d rounds.\n\n", p.Runs, p.MaxRounds)
	fmt.Fprintf(&b, "| typist | words | half the letters | all %d | stuck |\n|---|---|--:|--:|--:|\n", letters)
	for _, k := range sim.Kinds(p) {
		for _, from := range sources {
			res, err := each(k.P.Runs, func(seed int64) (sim.Unlock, error) { return sim.RunUnlock(cfg, k.P, seed, from) })
			if err != nil {
				return nil, err
			}
			var half, all []int
			stuck := 0
			for _, r := range res {
				half = append(half, orMax(r.Half, p.MaxRounds))
				all = append(all, orMax(r.All, p.MaxRounds))
				if r.All == 0 {
					stuck++
				}
			}
			fmt.Fprintf(&b, "| %s | %s | %s | %s | %d |\n", k.Name, from, median(half, p.MaxRounds), median(all, p.MaxRounds), stuck)
		}
	}
	open := table{learnOpen, b.String()}

	b.Reset()
	fmt.Fprintf(&b, "Each of %d beginners has %d pairs of letters next to each other in the order, both at %.0f %% mistakes. "+
		"Mean share of mistakes when every letter is open.\n\n", p.Runs, p.ControlLetters, 100*p.ControlErr)
	fmt.Fprintf(&b, "| words | rounds | seen | hidden | the other letters |\n|---|--:|--:|--:|--:|\n")
	for _, from := range sources {
		res, err := each(p.Runs, func(seed int64) (sim.Control, error) { return sim.RunControl(cfg, p, seed, from) })
		if err != nil {
			return nil, err
		}
		var rounds []int
		var seen, hidden, others float64
		for _, r := range res {
			rounds = append(rounds, r.Rounds)
			seen, hidden, others = seen+r.Seen, hidden+r.Hidden, others+r.Others
		}
		n := float64(len(res)) / 100
		fmt.Fprintf(&b, "| %s | %s | %.1f %% | %.1f %% | %.1f %% |\n", from, median(rounds, p.MaxRounds+1), seen/n, hidden/n, others/n)
	}
	return []table{open, {learnControl, b.String()}}, nil
}

func speed(cfg config.Config, p sim.Params) ([]table, error) {
	goal := cfg.Engine.TargetWPM
	var b strings.Builder
	fmt.Fprintf(&b, "%d typists of each kind type %d rounds. First goal: rounds until the goal first steps up from %.0f wpm "+
		"(median; stuck: not in %d rounds). The other columns are medians after the last round; own wpm is the typist's "+
		"real speed, from the mean time per letter.\n\n", p.Runs, p.ReinforceRounds, goal, p.ReinforceRounds)
	fmt.Fprintf(&b, "| typist | words | first goal | stuck | goal then, wpm | word level then | own wpm then |\n|---|---|--:|--:|--:|--:|--:|\n")
	for _, k := range sim.Kinds(p) {
		for _, from := range sources {
			res, err := each(k.P.Runs, func(seed int64) (sim.Speed, error) { return sim.RunSpeed(cfg, k.P, seed, from) })
			if err != nil {
				return nil, err
			}
			var first, steps, lvls, wpm []int
			stuck := 0
			for _, r := range res {
				first = append(first, orMax(r.First, p.ReinforceRounds+1))
				if r.First == 0 {
					stuck++
				}
				steps, lvls, wpm = append(steps, r.Step), append(lvls, r.Level), append(wpm, int(r.WPM+0.5))
			}
			fmt.Fprintf(&b, "| %s | %s | %s | %d | %.0f | %d (%d words) | %d |\n", k.Name, from, median(first, p.ReinforceRounds+1), stuck,
				goal+float64(mid(steps))*cfg.Laps.StepWPM, mid(lvls), cfg.WordLevels[mid(lvls)-1], mid(wpm))
		}
	}
	goals := table{speedGoal, b.String()}

	b.Reset()
	fmt.Fprintf(&b, "Each of %d beginners has %d pairs of letters next to each other in the order, both at %.0f ms per press. "+
		"Mean time per press after %d rounds.\n\n", p.Runs, p.ControlLetters, p.ControlMs, p.ControlRounds)
	fmt.Fprintf(&b, "| words | seen | hidden | the other letters |\n|---|--:|--:|--:|\n")
	for _, from := range sources {
		res, err := each(p.Runs, func(seed int64) (sim.SpeedControl, error) { return sim.RunSpeedControl(cfg, p, seed, from) })
		if err != nil {
			return nil, err
		}
		var seen, hidden, others float64
		for _, r := range res {
			seen, hidden, others = seen+r.Seen, hidden+r.Hidden, others+r.Others
		}
		n := float64(len(res))
		fmt.Fprintf(&b, "| %s | %.0f ms | %.0f ms | %.0f ms |\n", from, seen/n, hidden/n, others/n)
	}
	return []table{goals, {speedControl, b.String()}}, nil
}

func levels(cfg config.Config, p sim.Params) ([]table, error) {
	var b strings.Builder
	fmt.Fprintf(&b, "%d beginners who also stumble on %d of the %d most common pairs (+%.0f ms) and have a weak finger (+%.0f %% mistakes "+
		"on each of its letters) type Learn until every letter is open and, from a new start, Reinforce until the first "+
		"speed goal. Medians of the rounds; after %d Reinforce rounds, how many typists' weak finger the stats named "+
		"and the mean share of its mistakes; after %d, the mean delay left on the pairs.\n\n",
		p.Runs, p.StumblePairs, p.CommonPairs, p.StumbleMs, 100*p.WeakFingerErr, p.LevelRounds, p.ControlRounds)
	fmt.Fprintf(&b, "| words | Learn: all letters | Reinforce: first goal | finger named | finger mistakes | pair delay left |\n"+
		"|---|--:|--:|--:|--:|--:|\n")
	for _, v := range sim.Variants() {
		res, err := each(p.Runs, func(seed int64) (sim.Levels, error) { return sim.RunLevels(cfg, p, seed, v) })
		if err != nil {
			return nil, err
		}
		var learn, goal []int
		named, finger, pairs := 0, 0.0, 0.0
		for _, r := range res {
			learn = append(learn, orMax(r.LearnRounds, p.MaxRounds))
			goal = append(goal, orMax(r.FirstGoal, p.ReinforceRounds+1))
			if r.Named {
				named++
			}
			finger, pairs = finger+r.Finger, pairs+r.Pairs
		}
		n := float64(len(res))
		fmt.Fprintf(&b, "| %s | %s | %s | %d of %d | %.1f %% | %.0f ms |\n", v.Name, median(learn, p.MaxRounds),
			median(goal, p.ReinforceRounds+1), named, len(res), 100*finger/n, pairs/n)
	}
	return []table{{levelsSwitched, b.String()}}, nil
}

func writePicture(path string, cfg config.Config, p sim.Params) error {
	ps, err := sim.Picture(cfg, p)
	if err != nil {
		return err
	}
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	if err := picture(f, ps); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

// mid is the median.
func mid(v []int) int {
	slices.Sort(v)
	return v[len(v)/2]
}

// each runs f for the seeds 1..runs, in parallel, and keeps the order.
func each[T any](runs int, f func(seed int64) (T, error)) ([]T, error) {
	out, errs := make([]T, runs), make([]error, runs)
	var wg sync.WaitGroup
	sem := make(chan struct{}, runtime.GOMAXPROCS(0))
	for i := range runs {
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer func() { <-sem; wg.Done() }()
			out[i], errs[i] = f(int64(i + 1))
		}()
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			return nil, err
		}
	}
	return out, nil
}

func orMax(v, max int) int {
	if v == 0 {
		return max
	}
	return v
}

// median of the rounds; "stuck" when at least half the typists hit the cap.
func median(v []int, capped int) string {
	slices.Sort(v)
	m := v[len(v)/2]
	if m >= capped {
		return "stuck"
	}
	return fmt.Sprint(m)
}
