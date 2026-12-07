<p align="center">
  <img src="web/public/favicon.svg" width="112" alt="">
</p>

<h1 align="center">typeTrain</h1>

<p align="center">
  <b>A touch-typing trainer that builds the next words from your weak spots.</b><br><br>
  <a href="https://nadludyna.github.io/typetrain/"><b>Start typing →</b></a>
</p>

<p align="center">
  <a href="https://github.com/nadludyna/typetrain/actions/workflows/tests.yml"><img src="https://img.shields.io/github/actions/workflow/status/nadludyna/typetrain/tests.yml?style=flat-square&label=tests&labelColor=101510" alt="Tests"></a>
  <img src="https://img.shields.io/badge/GO_%C2%B7_SVELTE_%C2%B7_POSTGRESQL-101510?style=flat-square" alt="Go, Svelte, PostgreSQL">
  <img src="https://img.shields.io/badge/EN_%C2%B7_PL_%C2%B7_RU-101510?style=flat-square" alt="English, Polish, Russian">
  <a href="LICENSE"><img src="https://img.shields.io/badge/GPL--3.0-101510?style=flat-square" alt="License: GPL-3.0"></a>
</p>

An adaptive touch-typing trainer that uses real words. It tracks which letters slow you down and picks the next words to practise them. Made for my engineering thesis at LUT, because I type a lot.

> *all fingers aboard!*

<p align="center">
  <img src="data/screenshot.png" width="640" alt="Learn mode before a round: the rail of letters with the open ones in their fingers' colours, real words made of them in three lines, and a flat keyboard with the next key lit">
</p>

---

### // Get started

1. Open [the site](https://nadludyna.github.io/typetrain/): no installation, no sign-up.
2. Start with **Basics**, the first lesson: home row, rhythm, reaching to other rows, first words.
3. Then pick a training mode. Your progress is saved in this browser.

---

### // What it does

- **Basics** is the first lesson, with the key to press lit on the on-screen keyboard in its finger's colour.
- **Learn** trains accuracy: letters unlock one at a time, starting from the home row.
- **Reinforce** trains speed: common words, a rising speed goal, and a word difficulty level that adjusts automatically.
- **Real words only.** The 25,000 most common English words, no random letter combinations.
- **Three languages.** The interface is available in English, Polish and Russian.
- **Measured.** On simulated typists, the app opens every letter several times sooner than random words. How it was measured: [data/simulation.md](data/simulation.md).

---

### // Good to know

- **Where progress is stored.** On the site, the whole program runs in your browser (Go compiled to WebAssembly) and saves progress in browser storage: nothing is sent anywhere. Clearing the site's data resets your progress.
- **Keyboard layout.** The words are English, and any Latin layout types them. On a layout of another script (Russian, Ukrainian, Greek) each key types the Latin letter in its place, so there is nothing to switch.

---

### // Run from source

Needs [Go](https://go.dev/dl/) 1.27.4+ and [Node](https://nodejs.org/) 24+.

```sh
cd web && npm ci && npm run build && cd ..
go run ./cmd/typetrain
```

Open <http://localhost:3000>. Set `DATABASE_URL` to store progress in PostgreSQL; otherwise it's kept in memory. Rules and checks for changing the code are in `AGENTS.md`.

| | |
|---|---|
| `cmd/typetrain` | entry point: the server, or the WebAssembly build for the site |
| `internal/` | trainer logic: modes, levels, history, storage, settings (`config`) |
| `web/` | frontend (Svelte) |
| `data/` | word list, keyboard layout, the simulation's results, images |
| `tools/` | all checks (`check`), word selection simulator (`sim`), API types for the page (`apitypes`), demo history (`demo`), word list builder (`wordlists`) |

---

### // How it was made

Built with Claude as the coding agent.

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word list filters: the en_US Hunspell dictionary from [SCOWL](http://wordlist.aspell.net/) and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font) and, for Cyrillic, [Manrope](https://github.com/sharanda/manrope), SIL OFL 1.1.

---

### // The name

**typeTrain**: you type, and you train.

---

<p align="center">
  <a href="https://github.com/nadludyna"><b>nadludyna</b></a> · <a href="LICENSE">GPL-3.0</a>
</p>
