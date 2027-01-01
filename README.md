<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn to type without looking at the keys. All you need is a browser and a physical QWERTY keyboard. No account or installation required.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

## Where to start

Choose a mode based on what you can already do. You can switch at any time.

1. **Basics** — Find F and J by touch. Follow the highlighted finger and key, then practise reaching for the top and bottom rows and returning to the home row. Move on when you feel ready.
2. **Learn** — Start with the key labelled, then practise with its label hidden. Each round is 25 words. The third one checks the same letter in different words: get at least 22 right on your first try to move on. Otherwise you keep your progress and try another set.
3. **Reinforce** — Practise your weak spots on real words: the letter pairs that slow you down and the words you got wrong before. There are ten levels, from the 200 most common English words to 25,000. Each word you get right adds 1% to the level, at any speed. If you already touch type, start here.

Learn also brings back a letter or pair you often miss or type more slowly than usual. For example, if the move from **A** to **S** is difficult, you might see *last* and *fast* while learning **T**. [Selection rules and simulation results](data/simulation.md)

In Learn and Reinforce, any word you mistype comes back at the end of the round until you get it right. Finish the round to save your progress. The result shows the words you mistyped. Press **Enter** to continue.

Exercises and the interface are in English. On GitHub Pages, your progress stays in the browser you use to practise.

## Run it yourself

Get the code first and run everything from its folder:

```sh
git clone https://github.com/nadludyna/typetrain.git
cd typetrain
```

With [Docker](https://docs.docker.com/get-started/get-docker/), once it is running:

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

Made for an engineering thesis at LUT, with coding assistance from Claude and Codex. [MIT](LICENSE).

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font), SIL OFL 1.1. The name is set in [Onest](https://github.com/googlefonts/onest), SIL OFL 1.1.
