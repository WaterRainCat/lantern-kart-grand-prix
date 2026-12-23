# lantern-kart-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/WaterRainCat/lantern-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/WaterRainCat/lantern-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Kart Grand Prix** — a tiny festival kart racer for the browser.
Eight karts, five laps, three lantern-lit circuits, and a field of rivals
with personalities of their own — a Drifter, a Gambler, a Guardian, a
Rookie — who drift, grab items, catch the lantern boost pads when
their line takes them over one and fight for the racing line, while your
own best lap replays beside you as a ghost to chase. Race a single
circuit, chain all three into the **Festival Cup** championship, or
run a solo **Time Trial** against the clock for bronze, silver and
gold medals on every circuit.
A race is a five-lap sprint of about a minute: long enough for items
and the shortcut gamble to swing the result, short enough to rematch
at once. Everything is drawn and sounded procedurally on a single
canvas: no images, no libraries, no network requests.

## How to play

Pick your kart colour and a circuit on the title screen — or flip on
**Festival Cup** mode (or press C) to race all three circuits back to
back for championship points, or **Time Trial** (or press T) to run
solo against your ghost for a medal — set the difficulty (**Chill** for a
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
| T | Toggle Time Trial mode (title screen) |
| 1 / 2 / 3 | Difficulty: Chill / Festival / Grand Prix (title screen) |
| P / Esc | Pause (countdown included) |
| M | Mute |
| V | Screen shake on / off (remembered) |
| H | Coach tips on / off (remembered; on for your first race) |
| Mouse / touch | Menus, pause & sound buttons, on-screen driving buttons |

## The race

- **Three circuits, three weathers.** *Lantern Harbour Loop* is a sunset
  S-curve circuit past the harbour under drifting petals; *Moonlit Pine
  Shortcut* is a firefly-lit night hairpin with a dirt shortcut through
  the pines — shorter, narrower and slower, so taking it is a real
  gamble, and some rivals take it too; *Snowfall Bamboo Ridge* is a
  snowy chicane through bamboo groves and frozen ponds, where the
  left-right-left ridge bends reward early braking and brave drifts.
- **Lantern boost pads.** Four glowing teal strips with gold
  chevrons are painted on each circuit's straights, alternating
  sides of the racing line and marked as gold diamonds on the
  minimap. Line one up for a short boost — hitting every pad is
  a line choice, not a freebie, and on Moonlit Pine one pad sits
  on the paved hairpin exit, so the dirt shortcut gamble means
  giving it up. Each kart recharges independently, so the leader
  lighting a pad never denies it to the pack. Time Trial runs
  without pads (or item boxes), so medal times stay pure driving.
- **Festival Cup.** Chain all three circuits with championship points
  (15-12-9-7-5-3-2-1 per race): consistency beats one lucky win. The
  HUD tracks your round and points, each finish shows the standings,
  and the final round crowns a cup champion under fireworks.
- **Time Trial.** Solo against your own ghost — no rivals, no item
  boxes, just five clean laps, drift boosts and the racing line.
  Each circuit has bronze / silver / gold target totals for the
  five laps; gold sits near a clean fast run (the pine gold
  assumes the dirt shortcut, taken well), silver is 4 s back and
  bronze 8 s, so each medal is a real step, not a first-attempt
  gift:

  | Circuit | Gold | Silver | Bronze |
  | --- | --- | --- | --- |
  | Lantern Harbour Loop | 1:00.0 | 1:04.0 | 1:08.0 |
  | Moonlit Pine Shortcut | 0:58.0 | 1:02.0 | 1:06.0 |
  | Snowfall Bamboo Ridge | 0:58.0 | 1:02.0 | 1:06.0 |

  The HUD shows the targets, your stored best and live gold pace,
  the finish screen awards the medal and the gap to gold, and the
  title cards wear the best medal you have earned on each circuit.
  Trial bests are stored per circuit, separate from race records;
  the ghost and sector splits are shared, because your fastest
  lap is your fastest lap however you set it.
- **Eight racers, seven personalities.** You start 5th against Miso
  the Drifter, Pudding the Trickster, Sora the Smooth, Basil the
  Guardian, Plum the Gambler, Cocoa the Charger and Yuki the Rookie —
  the trait rides on every name tag, standings row and results line,
  and it is how they actually drive: Miso throws the kart sideways at
  every bend, Plum almost always takes the dirt shortcut, Basil guards
  the line, Pudding fires items the instant she draws them, Yuki
  wanders wide and forgets her item slot. Personalities move style,
  never raw pace; rivals still brake for bends, use items and
  rubber-band gently so the pack stays honest. They talk, too: pass
  one, get passed, land a hit or watch them cross the line and a
  speech bubble pops over their kart — *"Catch the drift!"*,
  *"All in!"*, *"I did it?!"* — one bubble at a time, throttled
  so the pack never chatters over the race.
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
  - **Firecracker** — toss it ahead and it skids into the racing
    line, fuse sparking: the pink dashed ring always marks
    exactly the blast radius, while an inner gold ring shrinks
    as the fuse burns down. When it bangs, every rival still
    inside the pink ring spins once (a shield lantern eats it,
    the Golden Lantern shrugs it off, and the thrower is never
    caught). Brake, steer out of the pink, or take the bang —
    the ring always telegraphs it fairly.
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
- **Ghost & sector splits.** Your fastest lap on each circuit is
  kept in `localStorage` as a sampled trace and replayed as a
  translucent ghost kart, aligned to lap time from the start
  line (the run from your grid slot to the line never counts,
  for recording or replay) — beat it and the new lap becomes
  the ghost. The lap is split into three
  sectors (S1–S3 pips on the HUD); crossing a sector line flashes
  your split against your stored best sector, green for time found,
  pink for time lost, with a little chirp to match.
- **Full race flow.** Title/select screen (colour incl. the locked
  golden kart, circuit with its medal, single / cup / time-trial
  mode, difficulty), countdown lights and a rocket-start rev meter
  on the grid, live HUD (lap counter with last-lap delta, sector
  splits and ghost pace, position, standings with personalities
  and live time gaps, minimap with item boxes, hazards and lit
  firecrackers, item slot, speed, drift, combo and slipstream
  meters, Golden Lantern countdown), a final lap where festival
  nightfall drains the light and every kart's headlights come on,
  chequered finish gantry, a podium where the winner bounces under
  a golden trophy, results table with your **race report** under
  it — the lap-by-lap strip with your best lap starred, top
  speed, overtakes, items fired, pads hit and drift boosts (a
  trial swaps in drift combo and clean-run numbers) — confetti
  and fireworks, and a per-track best lap kept in `localStorage`.
  Hits and bangs land with a short screen shake (V toggles it,
  remembered). Your first race also gets a **coach**: contextual
  one-liners at the teachable moments (rocket start, first item,
  first pad, drift release, the slipstream tow, wrong way),
  queued one at a time and retired after your first finish —
  H toggles them any time, and the title screen shows the state.
- **Profile & achievements.** Races, wins, podiums and cups persist in
  `localStorage` alongside seventeen achievements (Clean Whiskers,
  Shortcut Gambler, Drift Star, Ink Master, Cup Champion, Perfect
  Start, Slipstream Ace, Combo Dancer, Golden Touch, Festival Bang,
  Ghost Chaser, First Medal, Golden Hour, Pad Hopper…), announced on the finish
  screen and counted on the title screen. Earn seven and the
  **Golden Lantern Kart** unlocks on the colour row — a sparkling
  gold body that sheds little gold stars as it goes; until then it
  wears its lock and your count on the title screen.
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
`?shot=start`, `?shot=play`, `?shot=items`, `?shot=end`,
`?shot=trial`, `?shot=trial-end`.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes
`out/dossier.json` with the vendored make.fun library.

## Source layout

- `game/src/config.js` — tuning, racers, items, cup points, achievements
- `game/src/track.js` — circuits, spline sampling, shortcut, boost-pad placement, scenery pre-render
- `game/src/karts.js` — player handling, rival AI personalities, drift combos, Golden Lantern contact, laps, ranking
- `game/src/items.js` — item boxes, draw table, traps, planes, shields, ink slicks, Golden Lantern, firecrackers, boost pads
- `game/src/render.js` — world, weather, nightfall headlights, ghost, karts, HUD, title, countdown, podium
- `game/src/audio.js` — generative music, engine and effects
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — the race state machine, ghost recording, sector splits, coach tips
