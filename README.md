# lantern-kart-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/WaterRainCat/lantern-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/WaterRainCat/lantern-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Kart Grand Prix** — a tiny festival kart racer for the browser.
Eight karts, five laps, two lantern-lit circuits, and a field of rivals
who drift, grab items and fight for the racing line. A race is a
five-lap sprint of about a minute: long enough for items and the
shortcut gamble to swing the result, short enough to rematch at once.
Everything is drawn and sounded procedurally on a single canvas:
no images, no libraries, no network requests.

## How to play

Pick your kart colour and a circuit on the title screen, then race.

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Steer, accelerate, brake / reverse |
| Space (or X / J) | Use the item in your slot |
| Shift (hold while steering) | Drift — charge tiers, release for a boost |
| R | Reset kart to the track |
| P / Esc | Pause (countdown included) |
| M | Mute |
| Mouse / touch | Menus, pause & sound buttons, on-screen driving buttons |

## The race

- **Two circuits.** *Lantern Harbour Loop* is a sunset S-curve circuit
  past the harbour; *Moonlit Pine Shortcut* is a night hairpin with a
  dirt shortcut through the pines — shorter, narrower and slower, so
  taking it is a real gamble. Some rivals take it too.
- **Eight racers.** You start 5th against Miso, Pudding, Sora, Basil,
  Plum, Cocoa and Yuki. Rivals follow racing lines, brake for bends,
  drift, use items and rubber-band gently so the pack stays honest.
- **Festival items.** Drive through a glowing box to draw one, tilted
  by position so trailing racers get comebacks and leaders get defence:
  - **Boost Chili** — 1.6 s of flame boost.
  - **Bubble Trap** — drop a soap bubble; the next kart through spins once.
  - **Paper Plane** — a homing plane that hunts the kart ahead of you.
  - **Shield Lantern** — an orbiting lantern that eats one hit.
- **Feel.** Drift with intent: hold Shift through a bend, watch the
  smoke turn white → blue → orange, release for a tiered boost. Grass
  slows you, dirt is in between, and a hit spins you exactly once.
- **Full race flow.** Title/select screen, countdown lights on the
  grid, live HUD (lap counter, position, standings, minimap, item slot,
  speed, drift meter), final-lap call, chequered finish gantry, podium
  with results table, and a per-track best lap kept in `localStorage`.
- **Sound.** A generative pentatonic festival tune, a speed-tracking
  engine, and synthesised item/drift/countdown effects — all WebAudio,
  all original.

## Run it

Serve the `game/` folder with any static server and open it:

```sh
cd game
python3 -m http.server 8931
# open http://localhost:8931/
```

Screenshot scenes (deterministic renders of real race states):
`?shot=start`, `?shot=play`, `?shot=items`, `?shot=end`.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes
`out/dossier.json` with the vendored make.fun library.

## Source layout

- `game/src/config.js` — tuning, racers, items, palette of names
- `game/src/track.js` — circuits, spline sampling, shortcut, scenery pre-render
- `game/src/karts.js` — player handling, rival AI, drift, laps, ranking
- `game/src/items.js` — item boxes, draw table, traps, planes, shields
- `game/src/render.js` — world, karts, HUD, title, countdown, podium
- `game/src/audio.js` — generative music, engine and effects
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — the race state machine
