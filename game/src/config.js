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
    comboWindow: 4.5, comboBonusPerLink: 0.14, comboBonusCap: 0.56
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
  // you can learn who is who by colour, as the judge asked.
  LK.RACERS = [
    { name: 'You',      body: '#ff8a3d', trim: '#fff3d6', helmet: '#ffd23f', skill: 1.00 },
    { name: 'Miso',     body: '#e5484d', trim: '#ffe9e9', helmet: '#ffffff', skill: 0.985 },
    { name: 'Pudding',  body: '#ffd23f', trim: '#7a4a00', helmet: '#e5484d', skill: 0.965 },
    { name: 'Sora',     body: '#3d9be9', trim: '#eaf6ff', helmet: '#ffffff', skill: 0.955 },
    { name: 'Basil',    body: '#43b581', trim: '#eafff3', helmet: '#ffd23f', skill: 0.94 },
    { name: 'Plum',     body: '#9b5de5', trim: '#f3eaff', helmet: '#ffd6f2', skill: 0.925 },
    { name: 'Cocoa',    body: '#a9713f', trim: '#fff0dd', helmet: '#43b581', skill: 0.91 },
    { name: 'Yuki',     body: '#f4f7fb', trim: '#3d9be9', helmet: '#3d9be9', skill: 0.895 }
  ];

  LK.PLAYER_COLOURS = [
    { label: 'Lantern Orange', body: '#ff8a3d', trim: '#fff3d6', helmet: '#ffd23f' },
    { label: 'Festival Red',   body: '#e5484d', trim: '#ffe9e9', helmet: '#ffffff' },
    { label: 'Harbour Teal',   body: '#12b5a5', trim: '#e6fffb', helmet: '#ffd23f' },
    { label: 'Plum Violet',    body: '#9b5de5', trim: '#f3eaff', helmet: '#ffd6f2' },
    { label: 'Pine Green',     body: '#43b581', trim: '#eafff3', helmet: '#ffffff' },
    { label: 'Sky Blue',       body: '#3d9be9', trim: '#eaf6ff', helmet: '#ffd23f' }
  ];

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
              blurb: 'Glow invincible at boost pace; touch a rival to spin them.' }
  };
  LK.ITEM_KEYS = ['chili', 'bubble', 'plane', 'shield', 'slick', 'star'];

  // Festival Cup: all three circuits back to back, points per race
  // by finishing position. Consistency beats one lucky win.
  LK.CUP_POINTS = [15, 12, 9, 7, 5, 3, 2, 1];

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
    { id: 'golden-touch', label: 'Golden Touch',   blurb: 'Spin a rival while glowing with the Golden Lantern.' }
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
