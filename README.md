<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn touch typing from zero, in the browser. Free, no account, nothing to install.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

<img src="data/screenshot.png" width="860" alt="Learn: the 26 letters with the ones already open, words to type, the accuracy of the newest letter and a keyboard with the next key lit">

## How it works

1. **Basics**: four short exercises that show which finger types which key, then three mini-games to play as long as you like: repeat a growing chain of keys, catch falling letters, find keys on a board that loses its letters.
2. **Learn**: the letters open one by one. You type rounds of 15 or 30 words made of the letters you already have. Every right press takes a letter closer to 100 %, a mistake takes it back, and once every open letter has reached 100 % the next one opens. All 26 stand over the text, so you see how far you are.
3. **Reinforce**: real words, from the 200 most common to 25 000, with a speed goal that rises as you get faster. If you can already type, start here.

Letters and letter pairs that you type slowly or get wrong come up more often. In Reinforce your speed and accuracy change under the text as you type. Before a round your speed day by day is there. The keys have the colours of the fingers in Basics and Learn, and none here; you can hide the keyboard. Progress is kept in your browser; you can save it to a file.

The words are English. The site itself is in English, Polish and Russian.

## Run it yourself

With [Docker](https://docs.docker.com/get-started/get-docker/):

```sh
docker compose up --build
```

From source, with [Go](https://go.dev/dl/) 1.27.5+ and [Node.js](https://nodejs.org) 24+:

```sh
cd web && npm ci && npm run build && cd ..
go run ./cmd/typetrain
```

Then open http://localhost:3000. Docker keeps your progress in PostgreSQL. From source it is lost when the server stops, unless `DATABASE_URL=postgres://…` points to a PostgreSQL database.

## Credits

Made for an engineering thesis at LUT, with Claude as the coding agent. [MIT](LICENSE).

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font), [Manrope](https://github.com/sharanda/manrope), SIL OFL 1.1. The name is set in [Onest](https://github.com/googlefonts/onest), SIL OFL 1.1.
