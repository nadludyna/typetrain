<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn touch typing from zero, in the browser. Free, no account, nothing to install.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

<img src="data/screenshot.png" width="860" alt="Learn: the 26 letters as keys that fill up, words to type, and a keyboard with the next key lit and a fingertip on it">

## How it works

1. **Basics**: four short exercises that show which finger types which key, then three mini-games to play as long as you like: repeat a growing chain of keys, catch falling letters, find keys on a board that loses its letters.
2. **Learn**: the letters open one by one. You type words made of the letters you already have. A letter fills up only when you press it right and without a pause, in the tempo of your other letters, or at least no slower than you usually press it: a full key means the finger finds it by itself. The bars under the text show how fast each press was; one that counted has its finger's colour, as the letter in the text has. Once every open letter is full, a check opens the next one: 15 words with the newest letters, against a second caret that goes at your own usual speed, with three lives. A check you lose costs nothing, and the next one is a little easier. Learn chooses the letter to practise by itself: under the text it says which one, why (new, still some mistakes, still slow) and whether the last round made it better, and in the text that letter has its finger's colour.
3. **Reinforce**: real words, from the 200 most common to 25 000, with a speed goal. Both follow you: they go up as you get faster and more accurate, and come down when they are out of reach. If you can already type, start here.
4. **Free typing**: you pick the words and the length of a round, in words or in seconds. Nothing adapts, and nothing in the other modes changes.

Letters and letter pairs that you type slowly or get wrong come up more often. In Reinforce your speed and accuracy change under the text as you type. A word typed at your speed goal turns blue; when every letter is fast enough for the goal and your rounds are too, the goal goes up. Besides rounds of 30 words there is a chase: a red caret comes from behind, faster and faster, and every mistake brings it closer; the round lasts until it catches you. Before a round your speed day by day is there. In Basics and Learn the keys have the colours of the fingers, and fingertips on the board show which finger goes where; you can hide them, and the keyboard too. Progress is kept in your browser; you can save it to a file.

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
