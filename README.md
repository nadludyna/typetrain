<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn touch typing from zero, in the browser of your computer. Free, no account, nothing to install.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

<img src="data/screenshot.png" width="860" alt="Learn: the 26 letters as keys that fill up, words to type, and a keyboard with the next key lit and a fingertip on it">

## How it works

typetrain finds what you type worst and gives you more of it, until it goes well.

1. **Basics** shows which finger types which key. You decide when to go on.
2. **Learn** teaches the letters one by one, in words made of the letters you already know. Once you know them well, the next letter opens.
3. **Reinforce** is practice on real words, level by level, from the most common to the rare. If you can already type, start here.

The words are English. The site is in English, Polish and Russian. Your progress stays in your browser.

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
