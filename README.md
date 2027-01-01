<img src="web/public/favicon.svg" width="64" alt="">

# typetrain

Learn to type without looking at the keys. All you need is a browser and a physical QWERTY keyboard. No account or installation required.

**[Open typetrain →](https://nadludyna.github.io/typetrain/)**

## Where to start

The site asks whether you can type without looking, and starts you at the right stage. From there it's one path: each stage leads to the next.

1. **Basics** — Find F and J by touch. Follow the highlighted finger and key, then practise reaching for the top and bottom rows and returning to the home row, and find single letters from memory. Repeat the three exercises to get faster: at 60 keys a minute the site sends you on to words. You can also move on earlier.
2. **Learn** — Start with the key labelled, then practise with its label hidden. Each round is 25 words. The third one checks the same letter in different words: get at least 22 right on your first try to move on. Otherwise you keep your progress and try another set.
3. **Reinforce** — Practise your weak spots on real words: the letter pairs that slow you down and the words you got wrong before. Stumble on a pair, and a new word with it joins the end of the text as you type. There are ten levels, from the 200 most common English words to 25,000. Each word you get right adds 1% to the level, at any speed. If you already touch type, start here.

Learn also brings back a letter or pair you often miss or type more slowly than usual. For example, if the move from **A** to **S** is difficult, you might see *last* and *fast* while learning **T**. [Selection rules and simulation results](data/simulation.md)

In Learn and Reinforce, any word you mistype comes back at the end of the round until you get it right. Finish the round to save your progress. The result shows the words you mistyped. Press **Enter** to continue. Press **Tab** during a round to start over with new words; the unfinished round isn't saved.

**Progress** shows your speed, the letters and levels you reached and how much you typed, day by day. Point at a day, or use the left and right arrow keys, to see its numbers.

Exercises and the interface are in English. On GitHub Pages, your progress stays in the browser you use to practise.

## Run it yourself

To practise, just [open the site](https://nadludyna.github.io/typetrain/). Run your own copy to keep your progress in a database or to change the code.

### With Docker

You need [Git](https://git-scm.com/downloads) and [Docker](https://docs.docker.com/get-started/get-docker/). On Linux, if `docker compose version` already works, skip the installation.

**Ubuntu** 22.04 or later:

```sh
sudo apt update
sudo apt install git docker.io docker-compose-v2
```

**Arch Linux:**

```sh
sudo pacman -S --needed git docker docker-compose docker-buildx
```

Then:

1. Start Docker. On Windows and macOS, open Docker Desktop and wait until it says it is running. On Linux, run `sudo systemctl enable --now docker`: it also starts Docker at every boot.
2. Open a terminal and download the code:

   ```sh
   git clone https://github.com/nadludyna/typetrain.git
   cd typetrain
   ```

3. Build and start the site. The first time takes a few minutes:

   ```sh
   docker compose up --build
   ```

   On Linux, put `sudo` before this and every other `docker` command: `sudo docker compose up --build`.

4. When you see `typetrain running`, open http://localhost:3000. Keep the terminal open.

To stop, press **Ctrl+C** in the terminal. To start again, run `docker compose up` in the `typetrain` folder. Your progress is kept in PostgreSQL.

To update, run `git pull`, then `docker compose up --build`. To remove the containers **and delete your progress**, run `docker compose down -v`.

### From source

You need [Git](https://git-scm.com/downloads), [Go](https://go.dev/dl/) 1.27.5+ and [Node.js](https://nodejs.org) 24+. Run the commands one by one:

```sh
git clone https://github.com/nadludyna/typetrain.git
cd typetrain/web
npm ci
npm run build
cd ..
go run ./cmd/typetrain
```

Then open http://localhost:3000. Progress is lost when the server stops, unless the environment variable `DATABASE_URL=postgres://…` points to a PostgreSQL database.

### If it does not start

| Error | What to do |
| --- | --- |
| `no configuration file provided` | You are in another folder. Run `cd typetrain` first. |
| `failed to connect to the docker API` or `Cannot connect to the Docker daemon` | Docker is not running. Start it and try again. |
| `permission denied while trying to connect` | On Linux, put `sudo` before the command. |
| `address already in use` or `port is already allocated` | Another program uses port 3000. Stop it, or change `127.0.0.1:3000:3000` in `compose.yaml` to `127.0.0.1:3001:3000` and open http://localhost:3001. |

## Credits

Made for an engineering thesis at LUT, with coding assistance from Claude and Codex. [MIT](LICENSE).

- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (OpenSubtitles 2018), CC BY-SA 4.0.
- Word filters: [SCOWL](http://wordlist.aspell.net/) en_US and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), CC BY 4.0.
- Fonts: [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [Geist Mono](https://github.com/vercel/geist-font), SIL OFL 1.1. The name is set in [Onest](https://github.com/googlefonts/onest), SIL OFL 1.1.
