<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn touch typing from zero, in the browser. Free, no account, nothing to install.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

<img src="data/screenshot.png" width="860" alt="Learn: the 26 letters as keys that fill up, words to type, and a keyboard with the next key lit and a fingertip on it">

## How it works

1. **Basics**: two short exercises that show which finger types which key, over all 26 letters and Space. You decide when to go on to Learn.
2. **Learn**: the letters open one by one, and you type words made of the letters you already have. A letter goes through three steps. First you find its key: right presses fill it halfway at any speed. Then you keep the tempo of your other letters, or at least your usual one: only presses without a pause fill the second half. Once every open letter is full, you type from memory: the letters disappear from the keyboard on the screen, and 15 words with the newest letters decide, with no limit of time or mistakes. Pass, and the next letter opens. If a letter turns out weak, you practise it again, and the next check shows it on the keyboard. The keyboard on the screen lights the next key while a letter is in its first half; after that only when you stop before it or have just missed it. Learn chooses the letter to practise by itself. The whole round has the colour of its finger: the letter in the text, its key over the text, and under the text its way to full. Each right press fills a step: the first ten are low, the ten that ask for the tempo are high, and a press that is too slow fills one only partway. A mistake takes two steps back.
3. **Reinforce**: real words, in ten levels, from the 200 most common to 25 000. A level fills to 100% word by word: a word typed right and in your own usual tempo adds 1%, and a slow word or one with a mistake adds nothing. No speed is asked of you, only your own. A full level opens the next one, and nothing is ever taken back. Every round has words that are new at its level. If you can already type, start here.

Letters and letter pairs that you type slowly or get wrong come up more often. In Reinforce your speed changes under the text as you type, and every word gets a bar: the faster the word, the higher the bar. It is blue when the word counts, red with a mistake and grey when it was slow. In Basics and Learn the keys have the colours of the fingers, and fingertips on the board show which finger goes where. The button in the bottom right corner hides the keyboard. Progress is kept in your browser.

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
