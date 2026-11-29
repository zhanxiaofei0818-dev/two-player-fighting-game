# Ember Clash — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zhanxiaofei0818-dev/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zhanxiaofei0818-dev/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember Clash is a complete two-player fighting game that plays offline in a desktop browser. Two original fighters — Ember, the Cinder Fist, and Gale, the Storm Dancer — face off in a lantern-lit arena at dusk. Best of 3 rounds, 60 seconds a round, first to 2 round wins takes the match.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Or serve `game/` with any static server and open `game/index.html`. No build step, no network requests, no libraries — vanilla JavaScript and canvas, with synthesised WebAudio sound effects.

## How to play

| | Player 1 — Ember | Player 2 — Gale |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Punch (light) | F | K |
| Kick (heavy) | G | L |
| Special (fireball, costs 25 meter) | H | ; |

- **1** — versus CPU, **2** — two players, on the title screen. Pick a fighter each on the select screen (same fighter twice gets an alternate palette).
- Attacks have real startup, active and recovery frames, hitstun, blockstun, chip damage on block, knockback, and a combo counter. Meter builds as you land hits and take damage; at 25+ meter your special fires a projectile — two fireballs meeting in the air clash and cancel.
- Rounds end by K.O. or by the timer (higher health wins; a draw replays the round, and after two draws it is sudden death — first hit wins). P pauses, M mutes, Q quits to the title from pause.

## Files

- `game/` — the playable game (static files: `index.html` + ES modules under `src/`)
- `game/src/world.js` — fixed-step simulation: fighters, combat, rounds, projectiles, particles, CPU opponent
- `game/src/render.js` — canvas arena, vector-drawn fighters, HUD, title/select/pause screens
- `game/src/shots.js` — the staged screenshot scenes behind `?shot=start|select|play|special|end`
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — the entrypoint the grader runs; it copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?ref=8rphe70g&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
