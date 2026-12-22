<p align="center"><img src="web/public/favicon.svg" width="112" alt="The logo: four keys one behind another, like a train"></p>

<h1 align="center">typetrain</h1>

<p align="center">
  <b>Touch typing that hunts your weak spots.</b><br><br>
  <a href="https://nadludyna.github.io/typetrain/"><b>Start typing →</b></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/GO_%C2%B7_SVELTE_%C2%B7_POSTGRESQL_%C2%B7_WEBASSEMBLY-101510?style=flat-square" alt="Go · Svelte · PostgreSQL · WebAssembly">
  <a href="LICENSE"><img src="https://img.shields.io/badge/MIT-101510?style=flat-square" alt="License: MIT"></a>
</p>

The keyboard on the screen is your progress. A key fills up as you get better at it, the letter you are working on shows its percent, and a dashed edge marks the one that opens next.

<p align="center">
  <img src="data/screenshot.png" width="860" alt="A round in Learn: three lines of words above an on-screen keyboard, whose keys are filled as far as each letter is learned">
</p>

In active development.

---

### // Run with Docker

Needs [Docker](https://docs.docker.com/get-started/get-docker/).

```sh
docker compose up --build
```

Open http://localhost:3000. Progress is kept in PostgreSQL, in a Docker volume: it is there after a restart, and `docker compose down -v` deletes it.

---

### // Run from source

Needs [Go](https://go.dev/dl/) 1.27.5+ and [Node.js](https://nodejs.org) 24+.

```sh
cd web && npm ci && npm run build && cd ..
go run ./cmd/typetrain
```

Open http://localhost:3000. Progress stays in memory until the server stops; to keep it, set `DATABASE_URL=postgres://…` to a PostgreSQL database. The rules and checks for changing the code are in [AGENTS.md](AGENTS.md).

---

### // How it was made

Made for my engineering thesis at LUT, with Claude as the coding agent.

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font), [Manrope](https://github.com/sharanda/manrope), SIL OFL 1.1.

---

<p align="center">
  <a href="https://github.com/nadludyna"><b>nadludyna</b></a> · <a href="LICENSE">MIT</a>
</p>
