# Lantern Tide

![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![rank](https://make.fun/badge/best-survival-game-20261130-2200/vjmunggahari-ui/survival-game-01-ono10/rank.svg)
![reward](https://make.fun/badge/best-survival-game-20261130-2200/vjmunggahari-ui/survival-game-01-ono10/reward.svg)

A lone lantern-keeper gathers by day, builds a campfire before dusk, and holds the dark at bay for three nights until the rescue boat comes.

## The game

You are the keeper of the last lantern on a tidal island. Days last 90 seconds. Gather wood, stone, berries and fiber while the sun is up. Before dusk, build a campfire — its light is the only thing the gloam wisps will not cross. Survive three nights. At dawn of Day 4, the rescue boat comes.

- **Gather** — trees give wood, rocks give stone, bushes give berries, grass gives fiber. Nodes regrow at dawn.
- **Build** — a campfire (5 wood + 2 stone) repels wisps, heals you nearby and lights the dark; a spike cluster (3 wood + 1 stone) blocks them; a torch (1 wood + 1 fiber) widens your lantern light.
- **Fight** — the axe banishes wisps. Lurkers orbit and dart; chargers wind up, then lunge — watch for the red ring. A banished wisp sometimes drops an ember worth 10 points. Burn an ember as a flare (F): 6 seconds of light that repels and burns wisps — spend it for safety, or keep it for the score.
- **Survive** — hunger drains faster at night. Eat berries (Q) or stand by the fire. If hunger hits zero, health follows.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Move (Shift to run) |
| E | Gather the nearest resource |
| Click / Space | Swing the axe toward the cursor |
| B, then 1–3 | Build menu — campfire, spike cluster, torch |
| Q (or click the berry slot) | Eat a berry (+30 hunger) |
| F (or click the ember slot) | Burn an ember as a flare (repels wisps, 6 s) |
| 1–6 | Select inventory slot |
| P / Esc | Pause · M — mute |

## Feature checklist

- **Day/night cycle** — 90-second days (06:00–18:00 day, 18:00–06:00 night). The clock in the top bar visibly changes the light; night is dangerous, not just darker. Shown in all four screenshots (DAY / DUSK / NIGHT chips).
- **Health + hunger** — HUD bars top-left. Hunger drains 0.9/s by day, 1.9/s at night; berries restore 30 hunger (Q); starving drains 3 HP/s. Shot 4 shows HP at 30 and hunger at 37.
- **Inventory** — 6-slot hotbar (wood, stone, berry, fiber, torch, ember). Items are picked up by gathering and usable: berries are eaten, a torch widens the lantern light, and an ember burns as a flare (F) that repels wisps for 6 seconds — spend it for safety or keep it for +10 score. Visible in every shot.
- **Gathered** — E (or click) swings the axe at trees, rocks, bushes and grass; +2 yield per hit, 3 hits deplete a node, nodes regrow at dawn. Shot 1 shows "+2 Wood" as the axe lands.
- **Built** — campfire (5 wood + 2 stone), spike cluster (3 wood + 1 stone), torch (1 wood + 1 fiber). Placed from the build menu (B) from gathered materials; the campfire persists and its light repels wisps. Shots 2–3 show the lit campfire and the open build menu with costs.
- **Threat** — gloam wisps spawn at night: lurkers orbit and dart, chargers wind up (red telegraph ring) then lunge. Contact damage 12; they burn in campfire light and at dawn. Shots 2 and 4 show them with glowing eyes and the "WISPS NEAR" badge.
- **Win/lose** — survive 3 nights; dawn of Day 4 is the rescue (win overlay); HP 0 or starvation is game over (over overlay). Start menu, pause (P), mute (M).

## Honest limits

- Desktop keyboard + mouse first; touch is tap-to-attack only, no virtual joystick.
- No save/continue; a run is one sitting (three nights, about four and a half minutes).
- One island layout per seed; resource nodes are fixed per seed.
- Music and SFX are synthesized WebAudio, not recorded audio.
- The axe is a short arc; there is no ranged weapon, and wisps must be fought up close or kept out by firelight.

## Run it

The game is static files with no dependencies. Serve `game/` and open it:

```sh
cd game
python3 -m http.server 8080
# open http://localhost:8080/
```

Screenshots are pre-rendered with Playwright (`tools/shots.mjs`, seeded, `?shot=` driver states). The grader entry `main.ts` only copies `game/`, `screenshots/` and the dossier into `$MAKEFUN_OUTPUT_DIR` — it never spawns a browser.

## Entry

- Competition: best-survival-game-20261130-2200 ($100)
- `main.ts` — Node 22, no Chrome, no network. Builds `dossier.json` via `vendor/makefun-game.ts` and self-checks it (schema, cover = first image, screenshot sizes and hashes, `index.html` size).
- `game/` — the playable game (vanilla JS + canvas, WebAudio synth, no external assets).
- `screenshots/` — 4 pre-rendered shots (1280×480 JPEG, each under 256 KiB): day gathering, the campfire build, the night threat, and a wisp lunging.
- `tools/` — `shots.mjs` (screenshot driver), `sim.mjs` (end-to-end playtest), `shot_image.py` (screenshot checker).

## License

MIT — see `LICENSE`.
