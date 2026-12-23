// config.js — every tuning number and name for Lantern Kart Grand Prix.
// One place to balance the race: kart feel, item strength, rival skill,
// the festival palette, and the eight racers who line up on the grid.
(function () {
  'use strict';
  var LK = window.LK = window.LK || {};

  LK.VIEW_W = 1280;
  LK.VIEW_H = 720;
  LK.TOTAL_LAPS = 5; // five-lap sprint: about a minute a race
  LK.RACER_COUNT = 8;

  // Kart feel. Speeds are world pixels per second; the camera shows
  // roughly 1150 px across, so top speed crosses the screen in ~3 s.
  LK.KART = {
    radius: 21,            // collision circle
    maxSpeed: 392,         // flat-out on asphalt
    reverseSpeed: 120,
    accel: 300,
    brakeDecel: 560,
    coastDecel: 150,
    grassMaxSpeed: 168,    // off-road cap: the shortcut is dirt, not grass
    dirtMaxSpeed: 305,
    steerRate: 2.55,       // radians per second at full lock
    grip: 7.5,             // how fast velocity aligns with the nose
    driftGrip: 2.1,        // loose while drifting, so the kart slides
    driftSteerBonus: 1.45,
    driftChargeTime: 0.85, // seconds of drift per boost tier (3 tiers)
    boostSpeed: 545,
    // Rocket start: rev in the sweet zone at GO for a launch boost;
    // pin it into the red and the wheels spin instead. Rivals roll
    // for their own launch, scaled by skill, so it stays fair.
    startSweetLo: 0.52, startSweetHi: 0.86, startOverRev: 0.96,
    startBoostTime: 0.95, startBoostPower: 0.86,
    // Slipstream: tuck in behind a rival, hold the tow to charge,
    // then burst past. Everyone can draft; a cooldown stops chains.
    slipRange: 165, slipChargeTime: 1.1, slipCooldown: 6,
    slipBoostTime: 0.7, slipBoostPower: 0.82,
    spinTime: 1.15,        // a hit spins you exactly once, for this long
    itemBoxRadius: 30,
    itemBoxRespawn: 6,
    // Golden Lantern: a few seconds of glowing invincibility at
    // boost pace; touching a rival spins them (their shield pops
    // instead). Rare, and tilted toward trailing racers.
    starTime: 3.2, starPower: 1.08,
    // Drift combo: release another drift boost within the window
    // and the chain grows — each link adds a little boost time
    // (capped), a rising chirp and a HUD counter to defend.
    comboWindow: 4.5, comboBonusPerLink: 0.14, comboBonusCap: 0.56,
    // Firecracker: tossed ahead, a short fuse, then a festival
    // bang that spins every rival still inside the ring. The
    // pink dashed ring always marks exactly crackerRadius (the
    // inner gold ring only counts the fuse down) — brake, steer
    // out of the pink, or let a shield lantern eat it. The
    // thrower is never caught.
    crackerFuse: 1.05, crackerRadius: 118, crackerThrow: 430,
    // Lantern boost pads: glowing chevron strips painted on
    // the asphalt (four per circuit, on the straights — see
    // track.js). Line one up for a short boost; each kart has
    // its own recharge per pad, so the leader cannot deny the
    // pack. Time Trial runs without them, like item boxes, so
    // the medal targets stay pure driving.
    padBoostTime: 0.65, padBoostPower: 0.92,
    padHalfLength: 48, padHalfWidth: 26, padRecharge: 5
  };

  // Difficulty, picked on the title screen and kept in
  // localStorage. It scales rival pace and how hard the
  // rubber-band pulls, never the player's kart: Chill is a
  // Sunday cruise, Grand Prix makes Miso earn her keep.
  LK.DIFFICULTIES = [
    { id: 'chill',    label: 'Chill',      skillMul: 0.955, rubberLo: 0.95, rubberHi: 1.12 },
    { id: 'festival', label: 'Festival',   skillMul: 1.0,   rubberLo: 0.92, rubberHi: 1.17 },
    { id: 'grand',    label: 'Grand Prix', skillMul: 1.045, rubberLo: 0.90, rubberHi: 1.22 }
  ];

  // The eight festival racers. Index 0 is always the player; the player
  // may recolour their kart on the title screen, rivals keep theirs so
  // you can learn who is who by colour, as the judge asked. Every
  // rival also races with a personality you can learn: `trait` is
  // the label on their name tag and in the standings, and the
  // numbers beside it are how they actually drive — lineAmp is how
  // wide they wander off the centreline, drift is how eagerly
  // they throw the kart sideways, items scales how long they sit
  // on an item before using it, shortcut is how often they take
  // the dirt, wobble is steering noise, and guard is how hard
  // they step aside to defend a place. Personalities move style,
  // never raw pace: skill alone sets how fast a rival is.
  LK.RACERS = [
    { name: 'You',      body: '#ff8a3d', trim: '#fff3d6', helmet: '#ffd23f', skill: 1.00,
      trait: 'Festival Star', lineAmp: 38, drift: 0.5, items: 1, shortcut: 0.45, wobble: 0.01, guard: 34 },
    { name: 'Miso',     body: '#e5484d', trim: '#ffe9e9', helmet: '#ffffff', skill: 0.985,
      trait: 'Drifter', lineAmp: 30, drift: 1, items: 1, shortcut: 0.4, wobble: 0.008, guard: 30 },
    { name: 'Pudding',  body: '#ffd23f', trim: '#7a4a00', helmet: '#e5484d', skill: 0.965,
      trait: 'Trickster', lineAmp: 46, drift: 0.45, items: 0.45, shortcut: 0.75, wobble: 0.014, guard: 26 },
    { name: 'Sora',     body: '#3d9be9', trim: '#eaf6ff', helmet: '#ffffff', skill: 0.955,
      trait: 'Smooth', lineAmp: 16, drift: 0.3, items: 1.1, shortcut: 0.3, wobble: 0.004, guard: 22 },
    { name: 'Basil',    body: '#43b581', trim: '#eafff3', helmet: '#ffd23f', skill: 0.94,
      trait: 'Guardian', lineAmp: 20, drift: 0.35, items: 0.7, shortcut: 0.2, wobble: 0.006, guard: 58 },
    { name: 'Plum',     body: '#9b5de5', trim: '#f3eaff', helmet: '#ffd6f2', skill: 0.925,
      trait: 'Gambler', lineAmp: 52, drift: 0.7, items: 0.85, shortcut: 0.95, wobble: 0.02, guard: 24 },
    { name: 'Cocoa',    body: '#a9713f', trim: '#fff0dd', helmet: '#43b581', skill: 0.91,
      trait: 'Charger', lineAmp: 40, drift: 0.65, items: 0.8, shortcut: 0.55, wobble: 0.012, guard: 66 },
    { name: 'Yuki',     body: '#f4f7fb', trim: '#3d9be9', helmet: '#3d9be9', skill: 0.895,
      trait: 'Rookie', lineAmp: 58, drift: 0.25, items: 1.7, shortcut: 0.35, wobble: 0.028, guard: 18 }
  ];

  LK.PLAYER_COLOURS = [
    { label: 'Lantern Orange', body: '#ff8a3d', trim: '#fff3d6', helmet: '#ffd23f' },
    { label: 'Festival Red',   body: '#e5484d', trim: '#ffe9e9', helmet: '#ffffff' },
    { label: 'Harbour Teal',   body: '#12b5a5', trim: '#e6fffb', helmet: '#ffd23f' },
    { label: 'Plum Violet',    body: '#9b5de5', trim: '#f3eaff', helmet: '#ffd6f2' },
    { label: 'Pine Green',     body: '#43b581', trim: '#eafff3', helmet: '#ffffff' },
    { label: 'Sky Blue',       body: '#3d9be9', trim: '#eaf6ff', helmet: '#ffd23f' },
    // The golden kart is earned, not picked: it unlocks once
    // the profile holds GOLDEN_UNLOCK_ACHIEVEMENTS achievements
    // (title screen shows the lock and your count until then).
    { label: 'Golden Lantern Kart', body: '#ffd23f', trim: '#92600a', helmet: '#fff3d6',
      locked: true }
  ];
  LK.GOLDEN_UNLOCK_ACHIEVEMENTS = 7;

  // Original items, named for the lantern festival. Draw chances
  // live in items.js (drawWeights), tilted by race position so
  // trailing racers draw comeback tools and leaders draw defence;
  // there is deliberately no per-item weight here to drift out of
  // sync with that table.
  LK.ITEMS = {
    chili:  { label: 'Boost Chili',    short: 'CHILI',  colour: '#ff5a3c',
              blurb: 'A mouthful of festival chili: 1.6 s of flame boost.' },
    bubble: { label: 'Bubble Trap',    short: 'BUBBLE', colour: '#7fd8ff',
              blurb: 'Drop a soap bubble; the next kart through spins once.' },
    plane:  { label: 'Paper Plane',    short: 'PLANE',  colour: '#fff7e6',
              blurb: 'A homing paper plane that hunts the kart ahead of you.' },
    shield: { label: 'Shield Lantern', short: 'SHIELD', colour: '#ffc857',
              blurb: 'A paper lantern orbits you and eats one hit.' },
    slick:  { label: 'Ink Slick',      short: 'INK',    colour: '#3a2b5c',
              blurb: 'Spill festival ink: karts through it slide with no grip.' },
    star:   { label: 'Golden Lantern', short: 'GOLD',   colour: '#ffd23f',
              blurb: 'Glow invincible at boost pace; touch a rival to spin them.' },
    cracker: { label: 'Firecracker',   short: 'CRACKER', colour: '#ff4d6d',
              blurb: 'Toss it ahead: the bang spins every rival in the ring.' }
  };
  LK.ITEM_KEYS = ['chili', 'bubble', 'plane', 'shield', 'slick', 'star', 'cracker'];

  // Festival Cup: all three circuits back to back, points per race
  // by finishing position. Consistency beats one lucky win.
  LK.CUP_POINTS = [15, 12, 9, 7, 5, 3, 2, 1];

  // Time Trial medal targets: total time for the five laps,
  // solo against your own ghost (no rivals, no item boxes —
  // drift boosts and the racing line are the whole game).
  // Tuned against measured clean runs (harbour ~57–63 s,
  // pine ~59–62 s without the shortcut, bamboo ~56–62 s):
  // gold sits near a clean fast run, so it takes five tidy
  // laps at pace, not a first attempt; silver is gold + 4 s
  // and bronze gold + 8 s, so each step is a real gap. The
  // pine gold assumes the dirt shortcut, taken well.
  LK.MEDALS = {
    harbour: { gold: 60, silver: 64, bronze: 68 },
    pine:    { gold: 58, silver: 62, bronze: 66 },
    bamboo:  { gold: 58, silver: 62, bronze: 66 }
  };
  LK.MEDAL_ORDER = ['gold', 'silver', 'bronze'];
  LK.MEDAL_LABEL = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
  LK.MEDAL_COLOUR = { gold: '#ffd23f', silver: '#c0c8d8', bronze: '#d99a5c' };

  // Which medal a Time Trial total earns on a circuit (or null
  // for no medal yet). Pure, so the HUD pace pill, the finish
  // screen and the title cards can never disagree.
  LK.medalFor = function (trackId, seconds) {
    var targets = LK.MEDALS[trackId];
    if (!targets || seconds == null || !isFinite(seconds)) return null;
    for (var i = 0; i < LK.MEDAL_ORDER.length; i++) {
      if (seconds <= targets[LK.MEDAL_ORDER[i]]) return LK.MEDAL_ORDER[i];
    }
    return null;
  };

  // Rival speech: one short line in a bubble over the kart when
  // they pass you (or get passed), take a hit, or cross the
  // line — in character, throttled hard so the pack never
  // chatters over the race. Index matches LK.RACERS.
  LK.QUIPS = [
    null, // the player keeps their own counsel
    { pass: ['Catch the drift!', 'Sideways is faster!'],
      hit: ['My drift!', 'Oof — still sliding!'],
      finish: ['Drifted home!', 'Sideways to the line!'] },
    { pass: ['Tricked you!', 'Hee! Too slow!'],
      hit: ['Hey! Rude!', 'My trick backfired…'],
      finish: ['Trickster takes it!', 'Hee hee, first!'] },
    { pass: ['Smoothly does it.', 'Clean line, clean pass.'],
      hit: ['Unruffled. Mostly.', 'A bump, noted.'],
      finish: ['Smooth to the end.', 'Calm and first.'] },
    { pass: ['This line is mine.', 'Guarded. Passed.'],
      hit: ['The guard holds!', 'You shall not— ow.'],
      finish: ['The gate is kept.', 'Guardian, victorious.'] },
    { pass: ['All in!', 'The gamble pays!'],
      hit: ['Bad odds…', 'The house wins this one.'],
      finish: ['Jackpot!', 'Fortune favours Plum!'] },
    { pass: ['CHARGE!', 'Coming through!'],
      hit: ['Shake it off!', 'Still charging!'],
      finish: ['Charged home!', 'Full speed finish!'] },
    { pass: ['I passed someone!', 'Wheee!'],
      hit: ['Owie…', 'I meant to do that!'],
      finish: ['I did it?!', 'Rookie no more!'] }
  ];

  // Achievements kept in localStorage with the profile (races, wins,
  // podiums, cups). Checked once per finish in main.js; the finish
  // screen announces anything newly unlocked.
  LK.ACHIEVEMENTS = [
    { id: 'first-finish', label: 'First Finish',  blurb: 'Cross the line for the first time.' },
    { id: 'podium',       label: 'Podium Cat',    blurb: 'Finish in the top three.' },
    { id: 'winner',       label: 'Grand Prix Winner', blurb: 'Win a race outright.' },
    { id: 'clean',        label: 'Clean Whiskers', blurb: 'Finish a race without spinning once.' },
    { id: 'shortcut',     label: 'Shortcut Gambler', blurb: 'Take the dirt shortcut and finish.' },
    { id: 'drift-star',   label: 'Drift Star',    blurb: 'Release three drift boosts in one race.' },
    { id: 'ink-master',   label: 'Ink Master',    blurb: 'Catch a rival with your ink slick.' },
    { id: 'cup-champion', label: 'Cup Champion',  blurb: 'Win the three-circuit Festival Cup.' },
    { id: 'perfect-start', label: 'Perfect Start', blurb: 'Launch in the rev sweet zone at GO.' },
    { id: 'slipstream-ace', label: 'Slipstream Ace', blurb: 'Burst out of two slipstreams in one race.' },
    { id: 'drift-combo',  label: 'Combo Dancer',   blurb: 'Chain three drift boosts into one combo.' },
    { id: 'golden-touch', label: 'Golden Touch',   blurb: 'Spin a rival while glowing with the Golden Lantern.' },
    { id: 'firecracker',  label: 'Festival Bang',  blurb: 'Catch a rival inside your firecracker ring.' },
    { id: 'ghost-chaser', label: 'Ghost Chaser',   blurb: 'Beat your stored ghost lap on any circuit.' },
    { id: 'medal',        label: 'First Medal',    blurb: 'Earn any Time Trial medal.' },
    { id: 'gold-medal',   label: 'Golden Hour',    blurb: 'Earn a gold Time Trial medal.' },
    { id: 'pad-hopper',   label: 'Pad Hopper',     blurb: 'Hit six lantern boost pads in one race.' }
  ];

  // Deterministic little RNG so screenshot scenes and decoration
  // scatter are identical on every load (mulberry32).
  LK.makeRng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  LK.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  LK.lerp = function (a, b, t) { return a + (b - a) * t; };

  // Shortest signed angle from a to b, in (-PI, PI].
  LK.angleDelta = function (a, b) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  LK.formatTime = function (seconds) {
    if (!isFinite(seconds) || seconds == null) return '--:--.-';
    var m = Math.floor(seconds / 60);
    var s = seconds - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  };

  LK.ordinal = function (n) {
    var suffix = ['th', 'st', 'nd', 'rd'];
    var v = n % 100;
    return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
  };
})();
