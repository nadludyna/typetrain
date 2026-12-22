package main

// The picture for a slide: two typists with different weak spots, the same
// trainer, and the words it gives each of them next.

import (
	"fmt"
	"html"
	"io"
	"strings"

	"typetrain/data"
	"typetrain/internal/layout"
	"typetrain/tools/sim/sim"
)

const (
	svgW, svgH = 1280, 720
	margin     = 48
	colGap     = 48
	chipH      = 42
	chipGap    = 10
	fontSize   = 25
	charW      = 15.05 // of the monospace font at fontSize
	chipPad    = 13

	ink       = "#1f2328"
	muted     = "#656d76"
	plain     = "#ffffff" // a word that came by itself, with a border
	border    = "#d0d7de"
	pairColor = "#9ec5fe" // a slow pair
	focusFill = "#c7ebd1" // the letter in focus
	paper     = "#ffffff"
)

type chip struct {
	text, fill string
	mark       string // letters of the text drawn bold and underlined: the reason the word came
}

func picture(w io.Writer, ps []sim.Pictured) error {
	lay, err := layout.Parse(data.Layout)
	if err != nil {
		return err
	}
	fingerName := func(id string) string {
		if f, ok := lay.Fingers[id]; ok {
			return f.Name
		}
		return id
	}
	fingerColor := func(id string) string {
		if f, ok := lay.Fingers[id]; ok {
			return f.Color
		}
		return plain
	}

	var b strings.Builder
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" font-family="ui-sans-serif, system-ui, sans-serif">`+"\n", svgW, svgH, svgW, svgH)
	fmt.Fprintf(&b, `<rect width="%d" height="%d" fill="%s"/>`+"\n", svgW, svgH, paper)
	text(&b, margin, 64, 30, 700, ink, "One trainer, two typists")
	text(&b, margin, 96, 18, 400, muted, fmt.Sprintf("Practice, after %d rounds: the words of the next round", ps[0].RoundsBefore))

	colW := float64(svgW-2*margin-colGap) / float64(len(ps))
	seen, bottom := map[string]bool{}, 0.0
	for i, x := range ps {
		left := float64(margin) + float64(i)*(colW+colGap)
		y := 150.0
		text(&b, left, y, 24, 700, ink, "Typist "+x.Name)

		y += 26
		text(&b, left, y+26, 15, 600, muted, "weak")
		row := []chip{{text: fingerName(x.Finger), fill: fingerColor(x.Finger)}}
		for _, p := range x.Pairs {
			row = append(row, chip{text: p, fill: pairColor})
		}
		y = chips(&b, left+92, y, left+colW, row) + 14
		text(&b, left, y+26, 15, 600, muted, "found")
		row = nil
		if x.FoundFinger != "" {
			row = append(row, chip{text: fingerName(x.FoundFinger), fill: fingerColor(x.FoundFinger)})
		}
		for _, p := range x.FoundPairs {
			row = append(row, chip{text: p, fill: pairColor})
		}
		if len(row) == 0 {
			row = []chip{{text: "nothing", fill: plain}}
		}
		y = chips(&b, left+92, y, left+colW, row) + 40
		row = nil
		for k, w := range x.Words {
			fill, mark := reason(x.Whys[k], fingerColor, x.Letters)
			row = append(row, chip{text: w, fill: fill, mark: mark})
			seen[fill] = true
		}
		bottom = max(bottom, chips(&b, left, y, left+colW, row))
	}

	var legend []chip
	for _, c := range []chip{{text: "slow pair", fill: pairColor}, {text: "weak finger", fill: fingerColor(ps[0].Finger)},
		{text: "letter in focus", fill: focusFill}, {text: "no reason", fill: plain}} {
		if seen[c.fill] {
			legend = append(legend, c)
		}
	}
	chips(&b, margin, bottom+56, svgW-margin, legend)
	b.WriteString("</svg>\n")
	_, err = io.WriteString(w, b.String())
	return err
}

// reason colours a word by why the app says it came (trainer.Spots.Why),
// and is the letters that made it come.
func reason(why string, fingerColor func(string) string, fingerLetters []string) (fill, mark string) {
	kind, arg, _ := strings.Cut(why, ":")
	switch kind {
	case "pair", "stumble":
		return pairColor, arg
	case "finger":
		return fingerColor(arg), strings.Join(fingerLetters, "")
	case "focus":
		return focusFill, arg
	}
	return plain, ""
}

// chips lays the chips left to right from (x, y), wrapping at right.
func chips(b *strings.Builder, x, y, right float64, cs []chip) float64 {
	left := x
	for _, c := range cs {
		w := float64(len([]rune(c.text)))*charW + 2*chipPad
		if x > left && x+w > right {
			x, y = left, y+chipH+chipGap
		}
		stroke := ""
		if c.fill == plain {
			stroke = ` stroke="` + border + `" stroke-width="1.5"`
		}
		fmt.Fprintf(b, `<rect x="%.1f" y="%.1f" width="%.1f" height="%d" rx="9" fill="%s"%s/>`+"\n", x, y, w, chipH, c.fill, stroke)
		fmt.Fprintf(b, `<text x="%.1f" y="%.1f" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="%d" fill="%s">%s</text>`+"\n",
			x+chipPad, y+chipH-13, fontSize, ink, marked(c.text, c.mark))
		x += w + chipGap
	}
	return y + chipH
}

// marked is the text with the mark drawn bold and underlined: a pair where it
// stands in the word, or each letter of the set.
func marked(s, mark string) string {
	if mark == "" {
		return html.EscapeString(s)
	}
	bold := make([]bool, len(s))
	if i := strings.Index(s, mark); len([]rune(mark)) == 2 && i >= 0 {
		for k := i; k < i+len(mark); k++ {
			bold[k] = true
		}
	} else {
		for k, r := range s {
			bold[k] = strings.ContainsRune(mark, r)
		}
	}
	var out strings.Builder
	for k, r := range s {
		c := html.EscapeString(string(r))
		if bold[k] {
			c = `<tspan font-weight="700" text-decoration="underline">` + c + `</tspan>`
		}
		out.WriteString(c)
	}
	return out.String()
}

func text(b *strings.Builder, x, y float64, size, weight int, fill, s string) {
	fmt.Fprintf(b, `<text x="%.1f" y="%.1f" font-size="%d" font-weight="%d" fill="%s">%s</text>`+"\n", x, y, size, weight, fill, html.EscapeString(s))
}
