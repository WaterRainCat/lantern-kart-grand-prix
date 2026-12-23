// shots.js — deterministic screenshot scenes (?shot=start|play|
// items|end|trial). Each scene arranges a real race state — same karts,
// items, HUD and renderer as live play — then freezes it, so the
// screenshots in screenshots/ are honest renders of the game.
// Together they tour the game: cup round one on the harbour grid
// with the rocket-start needle in the sweet zone, a snowy final-lap
// MAX-tier drift combo in a rival's slipstream past an ink slick
// (Golden Lantern in the slot, the kart ahead already glowing,
// the best-lap ghost ahead and a green sector split on the HUD
// as nightfall headlights come on, boost pads marked gold on
// the minimap and the coach pill calling the drift), the pine
// beside a lit firecracker's danger ring, and the cup podium.
(function () {
  'use strict';
  var LK = window.LK;

  // Park a kart at a lap distance and lateral offset with consistent
  // progress, lap and sampler hint, as if it had driven there.
  function placeKart(G, kart, along, lateral, lapsDone) {
    var len = G.track.length;
    var wrapped = ((along % len) + len) % len;
    var point = LK.pointAt(G.track, wrapped, lateral);
    kart.x = point.x; kart.y = point.y; kart.angle = point.angle;
    kart.vx = Math.cos(point.angle) * kart.speed;
    kart.vy = Math.sin(point.angle) * kart.speed;
    kart.prevAlong = wrapped;
    kart.progress = lapsDone * len + along;
    kart.lap = lapsDone + 1;
    kart.lapStart = Math.max(0, G.raceTime - 31);
    kart.sampleHint = LK.nearestOnTrack(G.track, kart.x, kart.y).index;
    kart.surface = LK.surfaceAt(G.track, kart.x, kart.y, kart.sampleHint).surface;
    kart.prevSurface = kart.surface;
  }

  function player(G) {
    return G.karts.find(function (k) { return k.isPlayer; });
  }
  function rival(G, racerIndex) {
    return G.karts.find(function (k) { return k.racerIndex === racerIndex; });
  }

  // A stored best-lap ghost for the shot scenes, built from
  // real centreline points at racing pace so the translucent
  // kart sits exactly where a recorded trace would put it:
  // `ahead` px in front of the player at lap time `elapsed`.
  function placeGhost(G, baseAlong, lateral, elapsed, ghostTime, ahead) {
    var samples = [];
    for (var t = 0; t <= ghostTime; t += 0.2) {
      var point = LK.pointAt(G.track,
        baseAlong + ahead + (t - elapsed) * 365, lateral);
      samples.push([Math.round(t * 100) / 100,
        Math.round(point.x), Math.round(point.y),
        Math.round(point.angle * 1000) / 1000]);
    }
    G.ghost = { time: ghostTime, samples: samples };
  }

  // Cover shot: the full grid under the FINISH gantry, countdown
  // lights lit, first item boxes waiting past the line, HUD live.
  function shotStart(G) {
    G.cupMode = true;
    G.cup = { round: 0, points: {}, lastPoints: null };
    G.mode = 'countdown';
    G.countdown = 2.55;
    G.startRev = 0.69; // needle parked in the rocket-start sweet zone
    G.raceTime = 0;
    G.time = 12.4;
    var focus = LK.pointAt(G.track, -30, 0);
    G.camera = { x: focus.x + 30, y: focus.y - 108, zoom: 0.79 };
    G.banner = '';
    G.bannerTime = 0;
  }

  // Mid-race on the snowy bamboo ridge: final lap, mid-drift at
  // the rainbow MAX tier (DRIFT MAX! meter full) in 3rd, holding
  // the kart ahead's slipstream with a ×3 drift combo to defend,
  // a Golden Lantern in the slot while the kart ahead already
  // glows with one, an ink slick glistening in the racing line,
  // snowfall over the bamboo and a position-gain toast still up.
  function shotPlay(G) {
    G.trackIndex = 2;
    G.cupMode = true;
    G.cup = { round: 2, points: { 0: 25, 1: 22, 2: 17, 3: 20, 4: 12, 5: 7, 6: 3, 7: 2 }, lastPoints: null };
    LK.newRace(G);
    var len = G.track.length;
    G.mode = 'race';
    G.raceTime = 52.6;
    G.time = 40.2;
    var base = len * 0.222;
    var me = player(G);
    me.speed = 374;
    placeKart(G, me, base, 14, LK.TOTAL_LAPS - 1);
    me.item = 'star';
    me.combo = 3;
    me.comboTimer = LK.KART.comboWindow * 0.76;
    me.drifting = true;
    me.driftDir = -1;
    me.driftCharge = LK.KART.driftChargeTime * 3 + 0.12;
    me.driftTier = 3;
    me.drafting = true;
    me.slipCharge = LK.KART.slipChargeTime * 0.72;
    me.steerVisual = -0.8;
    me.bestLap = 12.4;
    me.lastLap = 12.9;
    // Best-lap ghost just ahead at this lap time, and a green
    // S1 split still on the HUD: the pace systems in one frame.
    me.lapStart = G.raceTime - 8.2;
    placeGhost(G, base, -52, 8.2, 12.4, 72);
    G.sector = 1;
    G.sectorBest = [4.31, 4.02, 4.07];
    G.sectorDelta = -0.34;
    G.sectorDeltaSector = 0;
    G.sectorDeltaTime = 2.6;
    // Rainbow MAX-tier drift smoke trailing behind the kart.
    var rainbow = ['rgba(255,110,160,0.92)', 'rgba(255,190,80,0.92)',
      'rgba(150,230,140,0.92)', 'rgba(120,200,255,0.92)', 'rgba(200,150,255,0.92)'];
    for (var s = 0; s < 30; s++) {
      var back = 26 + s * 7.5;
      G.particles.push({
        x: me.x - Math.cos(me.angle) * back + (G.rng() - 0.5) * 26,
        y: me.y - Math.sin(me.angle) * back + (G.rng() - 0.5) * 26,
        vx: 0, vy: -8,
        life: 0.02 + s * 0.009, maxLife: 0.95,
        size: 10 + s * 0.42, colour: rainbow[s % rainbow.length], smoke: true
      });
    }
    var placements = [
      [1, 258, 34], [3, 158, -46], [2, -142, 44], [4, -236, -40],
      [5, -332, 26], [6, -436, -22], [7, -538, 38]
    ];
    placements.forEach(function (entry) {
      var kart = rival(G, entry[0]);
      kart.speed = 360;
      placeKart(G, kart, base + entry[1], entry[2], LK.TOTAL_LAPS - 1);
      kart.bestLap = 12.1 + entry[0] * 0.22;
    });
    rival(G, 3).item = 'slick';
    rival(G, 3).starTime = 2.4; // already glowing: do not touch
    // Sora the Smooth, mid-quip in her speech bubble.
    rival(G, 3).speech = 'Smoothly does it.';
    rival(G, 3).speechTime = 2.2;
    // An ink slick already spilled in the player's path, clear of
    // the karts around it so it reads at a glance.
    var trapSpot = LK.pointAt(G.track, base + 92, 54);
    G.traps.push({ kind: 'slick', x: trapSpot.x, y: trapSpot.y, owner: rival(G, 3), age: 2, phase: 1.3 });
    LK.updateRanking(G);
    G.banner = 'Final lap!';
    G.bannerTime = 1.7;
    G.posToast = '▲ +1  3rd place!';
    G.posToastGood = true;
    G.posToastTime = 1.5;
    // The coach pill, mid-tip as the MAX drift charges.
    G.coachText = '🏮 Coach: release Shift to fire the drift boost — hold longer for MAX!';
    G.coachTime = 3.4;
    G.camera = { x: me.x + Math.cos(me.angle) * 56, y: me.y + Math.sin(me.angle) * 56 - 64, zoom: 0.9 };
  }

  // The shortcut gamble on the night track: the player cuts the
  // hairpin on dirt while rivals take the paved loop, a paper plane
  // is already hunting the leader and a bubble guards the exit.
  function shotItems(G) {
    G.trackIndex = 1;
    G.cupMode = true;
    G.cup = { round: 1, points: { 0: 12, 1: 15, 2: 9, 3: 7, 4: 5, 5: 3, 6: 2, 7: 1 }, lastPoints: null };
    LK.newRace(G);
    var len = G.track.length;
    var sc = G.track.shortcut;
    G.mode = 'race';
    G.raceTime = 30.8;
    G.time = 55.7;
    var me = player(G);
    var mid = sc.samples[Math.floor(sc.samples.length * 0.52)];
    var exit = sc.samples[sc.samples.length - 1];
    me.speed = 298;
    me.x = mid.x; me.y = mid.y;
    me.angle = Math.atan2(exit.y - mid.y, exit.x - mid.x);
    var span = ((sc.toAlong - sc.fromAlong) + len) % len;
    me.prevAlong = (sc.fromAlong + span * 0.52) % len;
    me.progress = len * 2 + me.prevAlong;
    me.lap = 3;
    me.surface = 'dirt';
    me.prevSurface = 'dirt';
    me.sampleHint = LK.nearestOnTrack(G.track, me.x, me.y).index;
    // The paper plane is already away; the shortcut box paid
    // out a fresh Firecracker, ready in the slot.
    me.item = 'cracker';
    me.shield = true;
    me.bestLap = 13.2;
    me.lastLap = 13.6;
    // Ghost on the paved line beside the shortcut, red S2
    // split on the HUD — the gamble measured against pace.
    me.lapStart = G.raceTime - 7.4;
    placeGhost(G, me.prevAlong, -52, 7.4, 13.2, 75);
    G.sector = 2;
    G.sectorBest = [4.42, 4.35, 4.43];
    G.sectorDelta = 0.28;
    G.sectorDeltaSector = 1;
    G.sectorDeltaTime = 2.6;
    // Leader on the paved hairpin, just ahead on progress.
    var leader = rival(G, 1);
    leader.speed = 350;
    placeKart(G, leader, sc.fromAlong + span * 0.78, 24, 2);
    // Miso the Drifter, taunting from the paved line.
    leader.speech = 'Catch the drift!';
    leader.speechTime = 2.2;
    leader.item = 'shield';
    leader.shield = true;
    var chasers = [[2, -170, -40], [3, -300, 34], [4, -435, -26],
                   [5, -580, 40], [6, -745, -34], [7, -930, 22]];
    chasers.forEach(function (entry) {
      var kart = rival(G, entry[0]);
      kart.speed = 345;
      placeKart(G, kart, sc.fromAlong + entry[1], entry[2], 2);
      kart.bestLap = 12.8 + entry[0] * 0.2;
    });
    rival(G, 2).item = 'chili';
    rival(G, 2).boostTime = 0.8;
    rival(G, 2).boostPower = 1;
    // Plane in flight toward the leader, bubble at the shortcut exit.
    G.planes.push({
      x: mid.x + 34, y: mid.y - 96, angle: -Math.PI / 2 + 0.35,
      speed: 520, owner: me, target: leader, life: 5
    });
    var exitSpot = sc.samples[Math.floor(sc.samples.length * 0.76)];
    G.traps.push({ kind: 'bubble', x: exitSpot.x + 18, y: exitSpot.y, owner: leader, age: 3, phase: 2.1 });
    // And an ink slick guarding the paved line behind the chasers.
    var slickSpot = LK.pointAt(G.track, sc.fromAlong - 520, -30);
    G.traps.push({ kind: 'slick', x: slickSpot.x, y: slickSpot.y, owner: rival(G, 4), age: 3, phase: 0.6 });
    // A rival's lit firecracker skidding on the paved hairpin
    // ahead of the leader, pink blast ring at full radius with
    // the gold fuse ring inside it — the paved line is mined,
    // the dirt gamble looks better by the frame.
    var crackerSpot = LK.pointAt(G.track, sc.fromAlong + span * 0.6, -26);
    G.crackers.push({
      x: crackerSpot.x, y: crackerSpot.y,
      vx: 0, vy: 0, angle: crackerSpot.angle + 0.5, fuse: 0.42,
      owner: rival(G, 2), phase: 1.9
    });
    LK.updateRanking(G);
    G.banner = 'Firecracker lit — clear the ring!';
    G.bannerTime = 1.8;
    G.camera = { x: me.x + 110, y: me.y + 6, zoom: 0.84 };
  }

  // Podium: the Festival Cup final on the bamboo ridge. The player
  // wins the race and the cup; the whole field has crossed — every
  // finish time is in the past relative to the race clock, which
  // sits at the last kart's finish, confetti over the straight.
  // Cup totals sum to three races' worth of points (3 × 54).
  function shotEnd(G) {
    G.trackIndex = 2;
    G.cupMode = true;
    G.cup = {
      round: 2,
      points: { 0: 40, 1: 34, 2: 24, 3: 29, 4: 17, 5: 10, 6: 5, 7: 3 },
      lastPoints: { 0: 15, 1: 12, 2: 7, 3: 9, 4: 5, 5: 3, 6: 2, 7: 1 }
    };
    LK.newRace(G);
    G.mode = 'finish';
    var winTime = 62.4;
    var gaps = [0.8, 1.7, 3.0, 4.4, 6.2, 8.5, 10.6];
    G.raceTime = winTime + gaps[gaps.length - 1];
    G.time = 80.3;
    var me = player(G);
    me.speed = 120;
    // The earned golden kart on the top step, sparkles and all.
    me.body = '#ffd23f'; me.trim = '#92600a'; me.helmet = '#fff3d6';
    me.golden = true;
    placeKart(G, me, 420, -20, LK.TOTAL_LAPS);
    me.finished = true;
    me.finishTime = winTime;
    me.bestLap = 12.1;
    me.lastLap = 12.4;
    // Lap strip sums to the win time; best lap starred.
    me.lapTimes = [13.1, 12.6, 12.4, 12.1, 12.2];
    G.raceStats = { spins: 0, driftBoosts: 9, shortcut: false, hitsCaused: 2,
      inkHits: 0, perfectStart: true, slipstreams: 2, maxCombo: 3,
      starHits: 0, crackerHits: 1, ghostBeaten: true, pads: 7,
      itemsUsed: 4, overtakes: 6, topSpeed: 560 };
    [1, 3, 2, 4, 5, 6, 7].forEach(function (racerIndex, i) {
      var kart = rival(G, racerIndex);
      kart.speed = 110;
      // Parked past the line in finishing order, further past for
      // earlier finishers who have had longer to cruise.
      placeKart(G, kart, 420 - gaps[i] * 26, (i % 2 ? 40 : -42), LK.TOTAL_LAPS);
      kart.finished = true;
      kart.finishTime = winTime + gaps[i];
      kart.bestLap = 12.3 + i * 0.35;
    });
    LK.updateRanking(G);
    G.bestLapStored = 11.8;
    G.newAchievements = [{ label: 'Cup Champion' }, { label: 'Pad Hopper' },
      { label: 'Festival Bang' }];
    var focus = LK.pointAt(G.track, 1180, 0);
    for (var c = 0; c < 130; c++) {
      G.particles.push({
        x: focus.x + (G.rng() - 0.5) * 1500,
        y: focus.y + (G.rng() - 0.5) * 800,
        vx: (G.rng() - 0.5) * 60, vy: 40 + G.rng() * 90,
        life: G.rng() * 0.8, maxLife: 2.4,
        size: 4 + G.rng() * 5,
        colour: ['#ffd23f', '#ff8a5c', '#7fd8ff', '#9be15d', '#ff9ecf'][c % 5]
      });
    }
    G.camera = { x: focus.x, y: focus.y - 60, zoom: 0.9 };
    G.banner = '';
    G.bannerTime = 0;
  }

  // Time Trial on the harbour at sunset: solo, mid-drift on
  // lap four, ghost just ahead, medal targets and gold pace
  // on the HUD, a green sector split still showing.
  function shotTrial(G) {
    G.trackIndex = 0;
    G.raceMode = 'trial';
    G.cupMode = false;
    G.cup = null;
    LK.newRace(G);
    var len = G.track.length;
    G.mode = 'race';
    G.raceTime = 39.4; // just ahead of harbour gold pace (60 s)
    G.time = 64.1;
    var base = len * 0.31;
    var me = player(G);
    me.speed = 368;
    placeKart(G, me, base, 10, 3);
    me.drifting = true;
    me.driftDir = 1;
    me.driftCharge = LK.KART.driftChargeTime * 2 + 0.1;
    me.driftTier = 2;
    me.steerVisual = 0.8;
    me.bestLap = 13.1;
    me.lastLap = 13.3;
    me.lapStart = G.raceTime - 6.4;
    placeGhost(G, base, -46, 6.4, 13.1, 64);
    G.sector = 1;
    G.sectorBest = [4.38, 4.31, 4.41];
    G.sectorDelta = -0.21;
    G.sectorDeltaSector = 0;
    G.sectorDeltaTime = 2.6;
    G.trialBest = 62.4; // harbour silver (≤1:04), gold (≤1:00) in reach
    LK.updateRanking(G);
    G.banner = '⏱ Gold pace — keep it clean!';
    G.bannerTime = 1.7;
    G.camera = { x: me.x + Math.cos(me.angle) * 56, y: me.y + Math.sin(me.angle) * 56 - 64, zoom: 0.92 };
  }

  // Time Trial finish on the harbour: gold medal panel with
  // the race report's lap strip underneath — the medal chase
  // and the lap-by-lap story on one screen. Lap times sum to
  // the trial total; the best lap is starred in the strip.
  function shotTrialEnd(G) {
    G.trackIndex = 0;
    G.raceMode = 'trial';
    G.cupMode = false;
    G.cup = null;
    LK.newRace(G);
    G.mode = 'finish';
    G.raceTime = 59.2;
    G.time = 92.5;
    var me = player(G);
    me.speed = 120;
    placeKart(G, me, 420, -20, LK.TOTAL_LAPS);
    me.finished = true;
    me.finishTime = 59.2;
    me.bestLap = 11.4;
    me.lastLap = 11.6;
    me.lapTimes = [12.4, 11.8, 11.4, 11.6, 12.0];
    G.trialResult = { time: 59.2, medal: 'gold', best: 59.2, newBest: true };
    G.trialBest = 59.2;
    G.bestLapStored = 11.4;
    G.raceStats = { spins: 0, driftBoosts: 11, shortcut: false, hitsCaused: 0,
      inkHits: 0, perfectStart: true, slipstreams: 0, maxCombo: 4,
      starHits: 0, crackerHits: 0, ghostBeaten: true, pads: 0,
      itemsUsed: 0, overtakes: 0, topSpeed: 585 };
    G.newAchievements = [{ label: 'First Medal' }, { label: 'Golden Hour' }];
    LK.updateRanking(G);
    var focus = LK.pointAt(G.track, 1180, 0);
    for (var c = 0; c < 110; c++) {
      G.particles.push({
        x: focus.x + (G.rng() - 0.5) * 1500,
        y: focus.y + (G.rng() - 0.5) * 800,
        vx: (G.rng() - 0.5) * 60, vy: 40 + G.rng() * 90,
        life: G.rng() * 0.8, maxLife: 2.4,
        size: 4 + G.rng() * 5,
        colour: ['#ffd23f', '#ff8a5c', '#7fd8ff', '#9be15d', '#ff9ecf'][c % 5]
      });
    }
    G.camera = { x: focus.x, y: focus.y - 60, zoom: 0.9 };
    G.banner = '';
    G.bannerTime = 0;
  }

  LK.applyShot = function (G, name) {
    G.rng = LK.makeRng(20261222);
    G.trackIndex = 0;
    G.raceMode = 'race';
    G.cupMode = false;
    G.cup = null;
    G.difficultyIndex = 1; // Festival, whatever the visitor saved
    LK.newRace(G);
    if (name === 'start') shotStart(G);
    else if (name === 'play') shotPlay(G);
    else if (name === 'items') shotItems(G);
    else if (name === 'end') shotEnd(G);
    else if (name === 'trial') shotTrial(G);
    else if (name === 'trial-end') shotTrialEnd(G);
    else return false;
    G.frozen = true;
    return true;
  };
})();
