# Lantern Tide

[![rank](https://make.fun/badge/best-survival-game-20261130-2200/vjmunggahari-ui/survival-game-01-ono10/rank.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/vjmunggahari-ui/survival-game-01-ono10/reward.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![plays offline](https://img.shields.io/badge/plays-offline-2ea043)](https://github.com/vjmunggahari-ui/survival-game-01-ono10)

A lone lantern-keeper gathers by day, builds a campfire before dusk, and holds the dark at bay for three nights until the rescue boat comes.

## The game

Lantern Tide is a complete survival game that runs offline in a desktop browser from its own files. No network requests, no build step, no external assets. Vanilla JavaScript, canvas rendering, DOM HUD, synthesised WebAudio sound.

- **Day/night** — a 90-second cycle. Day 06:00–18:00, night 18:00–06:00. Night brings the gloam wisps.
- **Health and hunger** — hunger drains 0.9/s by day and 1.9/s at night. Berries restore 30 hunger (Q). Starving drains 3 HP/s. A campfire heals 2 HP/s nearby.
- **Inventory** — a 6-slot hotbar: wood, stone, berry, fiber, torch, ember. Gather to fill it.
- **Gathering** — swing the axe (E, click, or Space) at trees, rocks, bushes, and grass. +2 per hit, 3 hits deplete a node, nodes regrow at dawn.
- **Building** — B opens the build menu: campfire (5 wood + 2 stone, light 235, repels wisps, heals), spike cluster (3 wood + 1 stone, blocks wisps), torch (1 wood + 1 fiber, widens lantern light).
- **Threat** — lurker wisps orbit and dart; charger wisps telegraph a 0.5 s wind-up with a red ring, then lunge. Contact deals 12 damage. Wisps burn in campfire light and at dawn. A banished wisp sometimes drops an ember: light it as a flare (F, 6 s of light and safety) or keep it for +10 score.
- **Win and lose** — survive 3 nights and dawn of Day 4 brings the rescue boat. HP 0 is game over.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (Shift to run) |
| E, click, Space | Swing the axe / gather |
| B, then 1–3 | Build menu: campfire, spikes, torch |
| Q | Eat a berry (+30 hunger) |
| F | Light an ember flare (6 s) |
| 1–6 | Select a hotbar slot |
| P / Esc | Pause |
| M | Mute |

## Run it

```sh
node tools/serve.mjs
```

Then open http://localhost:8080 and play. Or serve `game/` with any static server — `python3 -m http.server` in `game/` works too.

## Verify the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory, writes `dossier.json`, and reads it back to verify the schema, the game name, the 3–4 screenshots (each within the size cap, sha256 matching the dossier), and `game/index.html` within its cap. It exits non-zero if any check fails.

## Playtest it headless

```sh
node tools/sim.mjs        # bot plays a full run, prints win/lose and score
node tools/shots.mjs      # renders the 4 screenshots from the ?shot= driver states
```

## Feature checklist

- [x] Day/night cycle with clock, light shift, and night danger
- [x] Health + hunger with starvation, berries, and campfire healing
- [x] 6-slot inventory with usable berries, torches, and embers
- [x] Gathering with yields, depletion, and dawn regrowth
- [x] Building: campfire, spikes, torch, all from gathered materials
- [x] Two wisp variants with distinct behaviour and telegraphs
- [x] Win (rescue at dawn, Day 4) and lose (HP 0) overlays
- [x] Start menu, pause, mute, restart, quit to title
- [x] Synthesised SFX and adaptive day/night music, no audio files
- [x] Seeded world generation (seed `lantern-tide-01`)

## Honest limits

- The four screenshots in this hand-in are labelled placeholders rendered from the game's palette; a later pass replaces them with real in-game renders. The game itself is complete and playable.
- Desktop keyboard and mouse first. Touch controls are not shipped in this version.
- One island layout per seed; the seed is fixed for this entry so screenshots and playtests reproduce.
- Sound starts after the first click, as browsers require.
