package main

// The picture for a slide: two typists with different slow pairs, the same
// trainer, and the words it gives each of them.

import (
	"fmt"
	"html"
	"io"
	"strings"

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
	paper     = "#ffffff"
)

type chip struct {
	text, fill string
	mark       string // the slow pair in the text, drawn bold and underlined
}

func picture(w io.Writer, ps []sim.Pictured) error {
	var b strings.Builder
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" font-family="ui-sans-serif, system-ui, sans-serif">`+"\n", svgW, svgH, svgW, svgH)
	fmt.Fprintf(&b, `<rect width="%d" height="%d" fill="%s"/>`+"\n", svgW, svgH, paper)
	text(&b, margin, 64, 30, 700, ink, "One trainer, two typists")
	text(&b, margin, 96, 18, 400, muted, fmt.Sprintf("Practice, round %d: the words with the slow pairs it found", ps[0].Round))

	colW := float64(svgW-2*margin-colGap) / float64(len(ps))
	for i, x := range ps {
		left := float64(margin) + float64(i)*(colW+colGap)
		y := 150.0
		text(&b, left, y, 24, 700, ink, "Typist "+x.Name)

		y += 26
		text(&b, left, y+26, 15, 600, muted, "slow")
		var row []chip
		for _, p := range x.Pairs {
			row = append(row, chip{text: p, fill: pairColor})
		}
		y = chips(&b, left+92, y, left+colW, row) + 14
		text(&b, left, y+26, 15, 600, muted, "found")
		row = nil
		for _, p := range x.FoundPairs {
			row = append(row, chip{text: p, fill: pairColor})
		}
		if len(row) == 0 {
			row = []chip{{text: "nothing", fill: plain}}
		}
		y = chips(&b, left+92, y, left+colW, row) + 40
		row = nil
		for _, w := range x.Words {
			c := chip{text: w, fill: plain}
			for _, p := range x.FoundPairs {
				if c.mark == "" && strings.Contains(w, p) {
					c.fill, c.mark = pairColor, p
				}
			}
			row = append(row, c)
		}
		chips(&b, left, y, left+colW, row)
	}
	b.WriteString("</svg>\n")
	_, err := io.WriteString(w, b.String())
	return err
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

// marked is the text with the pair in it drawn bold and underlined.
func marked(s, pair string) string {
	before, after, ok := strings.Cut(s, pair)
	if pair == "" || !ok {
		return html.EscapeString(s)
	}
	return html.EscapeString(before) + `<tspan font-weight="700" text-decoration="underline">` + pair + `</tspan>` + html.EscapeString(after)
}

func text(b *strings.Builder, x, y float64, size, weight int, fill, s string) {
	fmt.Fprintf(b, `<text x="%.1f" y="%.1f" font-size="%d" font-weight="%d" fill="%s">%s</text>`+"\n", x, y, size, weight, fill, html.EscapeString(s))
}
