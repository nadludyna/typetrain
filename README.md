# typetrain

typetrain teaches you to type without looking at the keyboard. It picks practice words based on where you slow down or make mistakes.

**[Start typing in your browser](https://nadludyna.github.io/typetrain/)** · English · Physical QWERTY keyboard · No account required

## How it works

1. **Basics** — Find F and J by touch. Follow the highlights to see which finger to use for each key.
2. **Learn** — Type words that share one letter. First you see it on the keyboard, then you find it from memory.
3. **Reinforce** — Practice common words across 10 levels. If you pause between **b** and **r** in *brother*, you might see *bring* a few words later.

Already type without looking? Start with **Reinforce**.

## Rounds and progress

In Learn and Reinforce, each round starts with 25 words. Words you mistype come back at the end until you get them right.

Press **Enter** after a round to continue. Press **Tab** mid-round to start over with new words. Only completed rounds count.

The online version saves your progress in your browser. Open **Progress** to see your typing speed, accuracy and practice history.

<details>
<summary>When do I move on?</summary>

- **Basics** — Aim for 60 keys per minute. You can start Learn sooner.
- **Learn** — Each letter has three rounds. In round three, get at least 22 of 25 words right on the first try. Otherwise, repeat just that round.
- **Reinforce** — Each correct word adds 1% to your level, regardless of speed. The word list grows from the 200 most common English words to 25,000.

[Word selection and simulation results](data/simulation.md)

</details>

## Run locally

<details>
<summary>Docker Compose with PostgreSQL</summary>

Install [Git](https://git-scm.com/downloads) and [Docker with Compose](https://docs.docker.com/get-started/get-docker/). Start Docker.

```sh
git clone https://github.com/nadludyna/typetrain.git
cd typetrain
docker compose up --build
```

Open [localhost:3000](http://localhost:3000). Press **Ctrl+C** to stop. Run `docker compose up` to restart. PostgreSQL keeps your progress between runs.

</details>

<details>
<summary>From source with Go 1.27.5+ and Node.js 24+</summary>

```sh
git clone https://github.com/nadludyna/typetrain.git
cd typetrain/web
npm ci
npm run build
cd ..
go run ./cmd/typetrain
```

Open [localhost:3000](http://localhost:3000). By default, stopping the server clears your progress. To keep it, set `DATABASE_URL` to a PostgreSQL connection string before starting the server.

</details>

## Credits

Built for an engineering thesis at LUT with coding assistance from Claude and Codex. [MIT license](LICENSE).

<details>
<summary>Word lists and fonts</summary>

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font) and [Onest](https://github.com/googlefonts/onest), SIL OFL 1.1.

</details>
