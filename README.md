# Emberdeep — The Foxfire Descent

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/E29A/maze-game-v2/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/E29A/maze-game-v2/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete maze game for the make.fun bounty
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

You are the ember fox, lantern in paw, descending five crystal-cavern mazes
at the heart of a mountain. Each level is a seeded procedural maze rendered
as raised stone blocks with crystal-topped walls: find the brass key hidden
off the direct route, open the locked golden gate, gather gems, dodge the
stone sentinels that patrol and chase, mind the rune traps, and reach the
glowing EXIT portal. Your cavern map fills in as you explore, and every run
is timed and counted — seconds, steps, gems, hearts, score — and graded
with stars.

## Play

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules are the
whole game, and every sound is synthesized WebAudio.

- **WASD / arrow keys** — run the corridors
- **Mouse click / tap** — set a waypoint; the fox pathfinds the shortest route
- **Space / Shift** — foxfire dash (slips past sentinels, watch the meter)
- **P** pause, **R** restart level

Caught by a sentinel: one heart and +5 seconds, knocked back along your
trail. Rune traps add 4 seconds and slow you. Five descents, growing mazes,
more sentinels, more gems, shifting cavern palettes.

## Structure

- `game/index.html` — page shell
- `game/src/main.js` — game state, input, sentinels, screenshot scenes
- `game/src/maze.js` — seeded recursive-backtracker mazes, BFS pathfinding
- `game/src/render.js` — pseudo-3D cavern renderer: walls, fox, sentinels, portal
- `game/src/hud.js` — counted-run HUD, objective banner, filling minimap
- `game/src/levels.js` — the five descents and their palettes
- `game/src/audio.js` — synthesized WebAudio effects and music-box loop
- `main.ts` — hands `game/` and `screenshots/` to `/output` with the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game (cover, title, gate, clear)

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
