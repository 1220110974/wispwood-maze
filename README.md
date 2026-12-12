# wispwood-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/1220110974/wispwood-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/1220110974/wispwood-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Wispwood Maze** — a little fox with a lantern, lost in a moonlit hedge maze.
Find brass keys to open the gates, gather the fireflies hiding in dead ends,
top up your lantern oil, and reach the Moon Gate before the dark closes in.
The parchment map inks itself in as you explore, every run is timed and
counted in steps, and each hedge grows larger than the last.

- **Keyboard:** W A S D or arrow keys to walk · H for a wisp hint (costs oil) ·
  R restart · P pause · M sound
- **Mouse:** hover to preview the route, click and the fox pathfinds there
- Procedural hedges from a seed, four hand-tuned levels then endless Deepwood
- No assets and no network: every sprite is canvas shapes, every sound is
  synthesized with WebAudio, and the whole game is static files under `game/`

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server and open `index.html`.
Photo mode stages reproducible moments for screenshots:
`index.html?shot=cover`, `?shot=hint`, `?shot=win`, `?shot=title`.

Source layout: `game/src/config.js` (tuning and palette), `rng.js` (seeded
random), `maze.js` (hedge generation and pathfinding), `state.js` (rules),
`render.js` (drawing), `input.js`, `audio.js`, `particles.js`, `main.js`
(boot and loop). `main.ts` hands the game in; `vendor/makefun-game.ts` is the
make.fun kit library, copied unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
