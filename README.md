# lantern-kart-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/WaterRainCat/lantern-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/WaterRainCat/lantern-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Kart Grand Prix** — a tiny festival kart racer for the browser.
Eight karts, five laps, three lantern-lit circuits, and a field of rivals
who drift, grab items and fight for the racing line. Race a single
circuit, or chain all three into the **Festival Cup** championship.
A race is a five-lap sprint of about a minute: long enough for items
and the shortcut gamble to swing the result, short enough to rematch
at once. Everything is drawn and sounded procedurally on a single
canvas: no images, no libraries, no network requests.

## How to play

Pick your kart colour and a circuit on the title screen — or flip on
**Festival Cup** mode (or press C) to race all three circuits back to
back for championship points — set the difficulty (**Chill** for a
Sunday cruise, **Festival** for the original balance, **Grand Prix**
to make Miso earn her keep; the choice is remembered), then race.

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Steer, accelerate, brake / reverse |
| Space (or X / J) | Use the item in your slot |
| Shift (hold while steering) | Drift — charge tiers (hold longest for rainbow MAX), release for a boost |
| ↑ / W during countdown | Feather the rev needle into the green for a rocket start |
| R | Reset kart to the track |
| C | Toggle Festival Cup mode (title screen) |
| 1 / 2 / 3 | Difficulty: Chill / Festival / Grand Prix (title screen) |
| P / Esc | Pause (countdown included) |
| M | Mute |
| Mouse / touch | Menus, pause & sound buttons, on-screen driving buttons |

## The race

- **Three circuits, three weathers.** *Lantern Harbour Loop* is a sunset
  S-curve circuit past the harbour under drifting petals; *Moonlit Pine
  Shortcut* is a firefly-lit night hairpin with a dirt shortcut through
  the pines — shorter, narrower and slower, so taking it is a real
  gamble, and some rivals take it too; *Snowfall Bamboo Ridge* is a
  snowy chicane through bamboo groves and frozen ponds, where the
  left-right-left ridge bends reward early braking and brave drifts.
- **Festival Cup.** Chain all three circuits with championship points
  (15-12-9-7-5-3-2-1 per race): consistency beats one lucky win. The
  HUD tracks your round and points, each finish shows the standings,
  and the final round crowns a cup champion under fireworks.
- **Eight racers.** You start 5th against Miso, Pudding, Sora, Basil,
  Plum, Cocoa and Yuki. Rivals follow racing lines, brake for bends,
  drift, use items and rubber-band gently so the pack stays honest.
- **Festival items.** Drive through a glowing box to draw one, tilted
  by position so trailing racers get comebacks and leaders get defence:
  - **Boost Chili** — 1.6 s of flame boost.
  - **Bubble Trap** — drop a soap bubble; the next kart through spins once.
  - **Paper Plane** — a homing plane that hunts the kart ahead of you.
  - **Shield Lantern** — an orbiting lantern that eats one hit.
  - **Ink Slick** — spill festival ink on the road; it dries after
    5 seconds and is spent once it has caught two karts. Karts
    through it lose all grip and fishtail wide (a shield eats it).
  - **Golden Lantern** — the comeback jackpot, almost never drawn by
    the leader: glow invincible at boost pace for 3.2 s, shrug off
    planes, bubbles and ink, and spin any rival you touch (their
    shield pops instead, with a grace window to escape — and a
    rival already spinning gets that same window, so nobody is
    re-spun the frame their first spin ends).
- **Feel.** Drift with intent: hold Shift through a bend, watch the
  smoke turn white → blue → orange → rainbow MAX, release for a
  tiered boost — then release another inside 4.5 s to grow a **drift
  combo**: every link stretches the boost, the HUD counter and the
  chirp climb together, and one spin or lazy straight breaks the
  chain. Grass slows you, dirt is in between, and a hit spins
  you exactly once. Gaining a place pops a toast by the standings
  with a little chirp.
- **Rocket start & slipstream.** On the grid, feather the throttle
  so the rev needle sits in the green sweet zone at GO for a launch
  boost — pin it in the red and your wheels spin; rivals roll for
  their own launches by skill. In the race, tuck in directly behind
  a rival to charge a slipstream, then burst past: everyone can
  draft, and a cooldown after each burst stops draft chains.
- **Full race flow.** Title/select screen (colour, circuit, cup
  mode, difficulty), countdown lights and a rocket-start rev meter
  on the grid, live HUD (lap counter with last-lap delta, position,
  standings with live time gaps, minimap with item boxes and
  hazards, item slot, speed, drift, combo and slipstream meters,
  Golden Lantern countdown), final-lap call, chequered finish
  gantry, a podium where the winner bounces under a golden trophy,
  results table, confetti and fireworks, and a per-track best lap
  kept in `localStorage`.
- **Profile & achievements.** Races, wins, podiums and cups persist in
  `localStorage` alongside twelve achievements (Clean Whiskers,
  Shortcut Gambler, Drift Star, Ink Master, Cup Champion, Perfect
  Start, Slipstream Ace, Combo Dancer, Golden Touch…), announced on
  the finish screen and counted on the title screen.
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

- `game/src/config.js` — tuning, racers, items, cup points, achievements
- `game/src/track.js` — circuits, spline sampling, shortcut, scenery pre-render
- `game/src/karts.js` — player handling, rival AI, drift combos, Golden Lantern contact, laps, ranking
- `game/src/items.js` — item boxes, draw table, traps, planes, shields, ink slicks, Golden Lantern
- `game/src/render.js` — world, weather, karts, HUD, title, countdown, podium
- `game/src/audio.js` — generative music, engine and effects
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — the race state machine
