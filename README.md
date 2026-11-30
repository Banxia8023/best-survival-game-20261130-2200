# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Banxia8023/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Banxia8023/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Ember Isle — a tiny survival game. You wash up on a small island with an axe and an empty stomach: chop trees and mine rocks, pick berries, build a campfire and a shelter, and keep the wolves at bay when night falls. Health and hunger, a day/night cycle with a sun/moon dial, an inventory, gathering, building, and a threat after dark — all drawn with canvas, all sound synthesized with WebAudio. No network, no assets, no dependencies. Deterministic: two runs of `main.ts` write identical bytes.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play. `node test-survival.mjs` runs the headless play-test (world simulation, gathering, building, cooking, wolves, starvation). `node main.ts` builds the submission dossier into `output/` (copies `game/` and `screenshots/` and writes `dossier.json`).

## How to play

- **WASD / arrows** — move
- **Click / E** — gather what is near (chop a tree, mine a rock, pick berries); click also swings the axe at a wolf
- **Space** — swing the axe
- **B** — build menu, then **1** campfire (5 wood + 3 stone), **2** shelter (8 wood)
- **Q** — eat a berry (or cooked meat when out of berries)
- **F** — cook raw meat at the campfire
- **P** — pause · **R** — restart after game over

Wolves hunt after dark. Firelight keeps them circling at a distance; your axe drives them off, and a slain wolf drops meat. Rest near the shelter to slowly heal. How many days can you last?

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
