# Lantern Kart Grand Prix — design notes

## The idea

A lantern-festival kart race at dusk: paper lanterns line the circuit,
the start gantry is a festival banner, the shield is a lantern that
orbits your kart, and the boost is a mouthful of festival chili. The
theme gives every mechanic an original name and look — Boost Chili,
Bubble Trap, Paper Plane, Shield Lantern — with no borrowed characters,
items or music. Drivers wear helmets with little cat ears, because the
festival is run by cats.

## Why top-down

The judge reads screenshots at a glance: track, karts on a grid, items,
lap counter, a finish to cross first. A polished top-down camera shows
all five in one frame — the whole grid under the FINISH gantry with the
first item boxes in view — while a minimap carries the full circuit
shape (and the dirt shortcut, dashed) into every race frame. It also
makes racing lines, drift smoke and item telegraphs (bubble, plane,
shield orbit) read before they hit.

## Depth, in the order the judge weighs it

1. **Completeness** — title/select (6 kart colours, 2 circuits),
   countdown lights on a painted grid, 5 laps against 7 AI rivals,
   item boxes, lap/position/standings/minimap HUD, chequered finish,
   podium + results, best lap in localStorage, pause and mute.
2. **Fun and depth** — the Moonlit Pine dirt shortcut (shorter but
   slower and narrow, some AI take it), position-tilted item draws so
   8th place draws planes and chili while the leader draws shields,
   gentle rubber-banding, racing lines worth learning on the harbour
   S-curves.
3. **Feel** — velocity split into forward/sideways with grip; drifting
   lowers grip so the kart slides with intent, charges white → blue →
   orange tiers and releases into a readable flame boost. A hit spins
   exactly one full turn, then control returns. Grass and dirt caps
   make cutting corners a trade, not a free win.
4. **Look** — two palettes (sunset harbour, moonlit pines), curbs,
   centre dashes, grandstand, ponds, trees, flower confetti and
   lantern posts, all pre-rendered procedurally; karts distinct by
   colour with name tags.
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
- `?shot=start|play|items|end` freezes deterministic race states for
  the entry screenshots — real renders of the game's own code.
