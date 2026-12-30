<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn touch typing from zero, in the browser. Free, no account, nothing to install.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

<img src="data/screenshot.png" width="860" alt="Learn: the 26 letters as keys that fill up, words to type, and a keyboard with the next key lit and a fingertip on it">

## How it works

1. **Basics**: four short exercises that show which finger types which key, over all 26 letters and Space. You decide when to go on to Learn.
2. **Learn**: the letters open one by one, and you type words made of the letters you already have. A letter goes through three steps. First you find its key: right presses fill it halfway at any speed. Then you keep the tempo of your other letters, or at least your usual one: only presses without a pause fill the second half. Once every open letter is full, you type from memory: the letters disappear from the keyboard on the screen, and 15 words with the newest letters decide, with no limit of time or mistakes. Pass, and the next letter opens. If a letter turns out weak, Learn names it, you practise it again, and the next check shows it on the keyboard. Learn chooses the letter to practise by itself. The whole round has the colour of its finger: the letter in the text, its key over the text, and under the text its name, how full it is and the reason for it (new, mistakes, slow).
3. **Reinforce**: real words, from the 200 most common to 25 000, with a speed goal. Both follow you: they go up as you get faster and more accurate, and come down when they are out of reach. If you can already type, start here.

Letters and letter pairs that you type slowly or get wrong come up more often. In Reinforce your speed and accuracy change under the text as you type. A word typed at your speed goal turns blue; when every letter is fast enough for the goal and your rounds are too, the goal goes up. Before a round your speed day by day is there. In Basics and Learn the keys have the colours of the fingers, and fingertips on the board show which finger goes where; you can hide them, and the keyboard too. Progress is kept in your browser.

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
