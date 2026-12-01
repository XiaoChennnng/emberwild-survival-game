# emberwild-survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/XiaoChennnng/emberwild-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/XiaoChennnng/emberwild-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game for the make.fun bounty
“Make the best survival game” (`best-survival-game-20261130-2200`).

## The game

You are a lone survivor in Emberwild. Gather by day, build by dusk,
and fight the wolves by night. Survive to the dawn of Day 4 to win.

- **Day / night cycle** — a 120-second day: daylight, dusk, then a dark
  night with stars, a darkness layer, and light cut out around you and
  every campfire.
- **Health + hunger** — both shown as bars in the HUD. Hunger drains
  over time; at zero hunger your health drains. Eat berries (Q) to
  recover both.
- **Inventory** — wood, stone, berries and wolf fangs, shown in slots
  at the bottom of the screen.
- **Gathering** — walk to a tree, rock or berry bush and hold E.
  Trees give wood, rocks give stone, bushes give berries. Nodes regrow.
- **Building** — 1 campfire (5 wood + 3 stone, light, warmth, heals
  nearby, wolves keep their distance), 2 shelter (8 wood + 4 stone,
  rest inside to heal), 3 log wall (4 wood, blocks wolves).
- **Threat** — wolves spawn at night (more each night), chase you and
  bite. Swing your axe with Space or a mouse click; a dead wolf drops
  a fang and points.
- **Win / lose** — survive 3 nights to win; die of wounds or hunger
  and it is game over, with your score and best score kept.

Controls: WASD / arrows move, mouse aims, E gather, click / Space
swing axe, Q eat a berry, 1 / 2 / 3 build, P pause, M mute.
Sound is synthesized with WebAudio — no audio files, no network.

## Files

- `main.ts` — the make.fun hand-in program (starter layout, unchanged
  apart from this game's sources): copies `game/` and `screenshots/`
  to the output dir and writes `dossier.json` with
  `vendor/makefun-game.ts`.
- `game/index.html` + `game/src/` — the whole game, plain static
  files, no libraries, no network requests:
  - `config.js` — tuning numbers and palette
  - `random.js` — seeded RNG (mulberry32)
  - `world.js` — rules and state (player, nodes, buildings, wolves,
    day/night, health, hunger, score)
  - `input.js` — keyboard + pointer input
  - `audio.js` — synthesized WebAudio sounds
  - `render.js` — canvas drawing, day/night lighting, HUD, panels
  - `shots.js` — screenshot scenes, played forward from the real rules
  - `main.js` — boot, fixed-step loop, screens
- `screenshots/` — 4 real renders of the game in a browser:
  1-start (title, morning), 2-play (daytime gathering),
  3-night (campfire + wolves at night), 4-end (game over).
- `shots.json` — the `?shot=` scenes behind the screenshots.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # builds out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
