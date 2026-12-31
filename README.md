<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn to type without looking at the keys. All you need is a browser and a physical QWERTY keyboard. No account or installation required.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

<img src="data/screenshot.png" width="860" alt="Basics highlights the left middle finger and the D key after you type F and J.">

## Where to start

Choose a mode based on what you can already do. You can switch at any time.

1. **Basics** — Find F and J by touch. Follow the highlighted finger and key, then practise reaching for the top and bottom rows and returning to the home row. Move on when you feel ready.
2. **Learn** — Start with the key labelled, then practise with its label hidden. The third round checks the same letter in different words. Get at least 9 of 10 words right on your first try to move on. Otherwise you keep your progress and try another set. Toggle **Finger hints** below the keyboard to practise without the moving dots.
3. **Reinforce** — If you already touch type, start here. Work through ten levels of English words, from common to rare. The trainer gives you more practice with letter pairs that slow you down.

Learn also picks a letter or pair you often miss or type more slowly than usual. For example, if the move from **A** to **S** is difficult, you might see *last* and *fast* while learning **S**. The round summary shows why that combination came back and how many of those words you got right on the first try. [Selection rules and simulation results](data/simulation.md)

In Learn and Reinforce, any word you mistype comes back at the end of the round until you get it right. Finish the round to save your progress. Review your speed, accuracy and any words you missed, then press **Enter** to continue.

Exercises use English words. The interface is available in English, Polish and Russian. On GitHub Pages, your progress stays in the browser you use to practise.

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

Made for an engineering thesis at LUT, with coding assistance from Claude and Codex. [MIT](LICENSE).

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font), [Manrope](https://github.com/sharanda/manrope), SIL OFL 1.1. The name is set in [Onest](https://github.com/googlefonts/onest), SIL OFL 1.1.
