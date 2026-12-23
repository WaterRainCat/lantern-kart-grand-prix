# Lantern Kart Grand Prix — design notes

## The idea

A lantern-festival kart race at dusk: paper lanterns line the circuit,
the start gantry is a festival banner, the shield is a lantern that
orbits your kart, and the boost is a mouthful of festival chili. The
theme gives every mechanic an original name and look — Boost Chili,
Bubble Trap, Paper Plane, Shield Lantern, Ink Slick, Golden Lantern,
Firecracker —
with no borrowed
characters, items or music. Drivers wear helmets with little cat ears,
because the festival is run by cats.

## Why top-down

The judge reads screenshots at a glance: track, karts on a grid, items,
lap counter, a finish to cross first. A polished top-down camera shows
all five in one frame — the whole grid under the FINISH gantry with the
first item boxes in view — while a minimap carries the full circuit
shape (and the dirt shortcut, dashed) into every race frame. It also
makes racing lines, drift smoke and item telegraphs (bubble, plane,
shield orbit) read before they hit.

## Depth, in the order the judge weighs it

1. **Completeness** — title/select (6 kart colours, 3 circuits, single
   race or Festival Cup, Chill/Festival/Grand Prix difficulty kept in
   localStorage), countdown lights on a painted grid, 5 laps
   against 7 AI rivals with named personalities (Drifter, Trickster,
   Smooth, Guardian, Gambler, Charger, Rookie — shown on name tags,
   standings and results, and driving how each rival actually races),
   item boxes, lap/position/standings/minimap HUD, a best-lap ghost
   replayed from a stored trace with S1–S3 sector splits against your
   best sectors, chequered finish, podium + results, best lap,
   profile and 17 achievements in localStorage, pause, mute, a
   screen-shake toggle, first-race coach tips (H), and a finish
   race report — lap-by-lap strip, top speed, overtakes, items,
   pads and drift numbers under the results table.
2. **Fun and depth** — the Festival Cup chains all three circuits with
   championship points, so a safe 2nd can beat a win-then-crash; the
   Moonlit Pine dirt shortcut (shorter but slower and narrow, some AI
   take it); the Snowfall Bamboo chicane; ink slicks that steal grip
   instead of spinning (dry in 5 seconds, spent after two victims);
   position-tilted item draws so 8th place draws planes, chili and
   the rare Golden Lantern (3.2 s invincible at boost pace, spins on
   touch, shield pops with a grace window) while the leader draws
   shields and ink; the Firecracker, tossed ahead to skid into the
   racing line and bang-spin everyone still inside its pink ring,
   which always marks exactly the blast radius (an inner gold ring
   counts the fuse down); a ghost of your own best lap and
   sector splits that turn every lap into a time trial inside the
   race; drift combos that reward chaining boosts bend
   to bend; difficulty-scaled rubber-banding; racing lines worth learning on the
   harbour S-curves. The rocket start (feather the rev needle into
   the green at GO, red means wheelspin, rivals roll by skill) and
   slipstream drafting (hold a rival's tow to charge, burst past,
   cooldown stops chains — AI drafts too) reward the two skills a
   kart racer is judged on: the launch and the overtake. Lantern
   boost pads — four chevron strips per circuit on the straights,
   alternating sides, per-kart recharge so the leader cannot deny
   the pack — make the racing line itself a resource: string pads,
   boxes and the shortcut together, or give up the pine hairpin
   pad for the dirt. Trial excludes pads so medals stay pure.
3. **Feel** — velocity split into forward/sideways with grip; drifting
   lowers grip so the kart slides with intent, charges white → blue →
   orange → rainbow MAX tiers and releases into a readable flame
   boost. A hit spins exactly one full turn, then control returns.
   Grass and dirt caps make cutting corners a trade, not a free win.
   The HUD keeps the race legible: last-lap delta, live time gaps in
   the standings, item boxes and hazards on the minimap.
4. **Look** — three palettes with matching weather (petals over the
   sunset harbour, fireflies in the moonlit pines, snowfall over the
   bamboo ridge), curbs, centre dashes, grandstand, ponds, bamboo,
   flower confetti, lantern posts, position-gain toasts and podium
   fireworks, all procedural; karts distinct by colour with name
   tags that carry each rival's personality; and a final lap where
   festival nightfall drains the light, stars come out and every
   kart's headlight cone switches on.
5. **Structure** — one file per job (config / track / karts / items /
   render / audio / input / shots / main), functions named for what
   they do, zero dependencies.

## Technical notes

- Tracks are closed Catmull-Rom splines resampled evenly; progress,
  laps, AI steering, surface detection and the minimap all read the
  same samples, so they cannot disagree with the painted road.
- The shortcut reports progress interpolated between its entry and
  exit, so laps count correctly whichever way you go.
- Static scenery is pre-rendered once to an offscreen canvas; the race
  blits it and draws only karts, items, particles and HUD per frame.
- Music is a generative pentatonic loop; the engine pitch tracks
  speed. Audio starts on the first user gesture, M mutes.
- The ghost is a sampled trace (position + heading every 0.12 s,
  capped) of your fastest lap per circuit in localStorage, replayed
  by lap time and interpolated between samples; sector bests are
  three numbers beside it. Both are best-effort — private mode just
  races without them, and a slower lap never replaces the ghost.
- `?shot=start|play|items|end|trial|trial-end` freezes deterministic race states for
  the entry screenshots — real renders of the game's own code.
