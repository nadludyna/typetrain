# typetrain

A touch-typing trainer that builds the next words from your weak spots.

**[Start typing →](https://nadludyna.github.io/typetrain/)**

![Learn mode: a rail of letters, three lines of real words made of the open ones, and a keyboard with the next key lit](data/screenshot.png)

- **Basics**: the first lesson, from the home row to the first words.
- **Learn**: accuracy. Letters open one at a time as you get them right.
- **Reinforce**: speed. Common words and a goal that rises with you.

Real words only: the 25,000 most common in English. The interface is in English, Polish and Russian. Everything runs in your browser, and your progress stays there.

## Run from source

Needs [Go](https://go.dev/dl/) 1.27.4+ and [Node](https://nodejs.org/) 24+.

```sh
cd web && npm ci && npm run build && cd ..
go run ./cmd/typetrain
```

Open <http://localhost:3000>. Set `DATABASE_URL` to keep progress in PostgreSQL. The rules for changing the code are in `AGENTS.md`.

## Credits

Made for my engineering thesis at LUT, with Claude as the coding agent.

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font), [Manrope](https://github.com/sharanda/manrope), SIL OFL 1.1.

[MIT](LICENSE)
