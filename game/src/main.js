// main.js — the state machine that ties the festival together:
// title/select → countdown on the grid → five laps against seven
// rivals → podium, with pause, restart and best-lap storage. The
// Festival Cup chains all three circuits with championship points,
// and a small profile (races, wins, achievements) persists in
// localStorage. It owns the game state object G every module reads.
(function () {
  'use strict';
  var LK = window.LK;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var G = {
    mode: 'title',
    tracks: LK.TRACK_DEFS.map(function (def) { return LK.buildTrack(def); }),
    trackIndex: 0,
    colourIndex: 0,
    track: null,
    karts: [], boxes: [], traps: [], planes: [], crackers: [], particles: [],
    standings: [],
    rng: LK.makeRng(987654321),
    time: 0, raceTime: 0, countdown: 0, lastBeep: 99, startRev: 0,
    camera: { x: 0, y: 0, zoom: 1 },
    banner: '', bannerTime: 0,
    wrongWay: false, wrongWayTimer: 0,
    finishDelay: 0, bestLapStored: null,
    pauseReturn: 'race', // where Resume goes: race or countdown
    frozen: false,
    onPlayerFinish: null,
    cupMode: false, // title toggle: single race vs Festival Cup
    raceMode: 'race', // 'race' (field of eight) or 'trial' (solo Time Trial)
    trialResult: null, // { time, medal, best, newBest } after a trial finish
    trialBest: null,   // stored best trial total for this circuit
    trialMedals: {},   // circuit id -> best medal earned (title cards)
    speechGlobal: 0,   // one rival speech bubble at a time
    difficultyIndex: 1, // 0 Chill, 1 Festival, 2 Grand Prix (persisted)
    cup: null,      // { round, points, lastPoints, wins } by racerIndex
    profile: null,  // persisted races/wins/podiums/cups/achievements
    raceStats: null,
    newAchievements: [],
    posToast: '', posToastTime: 0, posToastGood: true,
    prevPosition: 5, posCooldown: 0,
    fireworkTimer: 0,
    // Best-lap ghost + sector splits (per circuit, localStorage)
    // and the screen-shake feel toggle (V, persisted).
    ghost: null, ghostRecording: [], ghostSampleTimer: 0,
    ghostBeaten: false, ghostArmed: false, ghostStart: null,
    ghostPrevProgress: null,
    sector: 0, sectorStart: 0, sectorBest: [null, null, null],
    sectorValid: false,
    sectorDelta: null, sectorDeltaSector: -1, sectorDeltaTime: 0,
    shake: 0, shakeEnabled: true,
    // Coach tips for a first race (H toggles, persisted):
    // one pill at a time, each trigger once per race.
    coachEnabled: true, coachText: '', coachTime: 0,
    coachQueue: [], coachSeen: {}
  };
  G.track = G.tracks[0];
  LK.G = G;

  function player() {
    return G.karts.find(function (k) { return k.isPlayer; });
  }

  function storedBestLap() {
    try {
      var value = window.localStorage.getItem('lantern-kart-best-' + G.track.def.id);
      return value ? parseFloat(value) : null;
    } catch (err) {
      return null;
    }
  }

  // ---- Time Trial medals (localStorage, per circuit) ----
  // Best trial total under its own key, so medal chasing never
  // touches the race best lap. The ghost and sector splits ARE
  // shared with race mode on purpose: your fastest lap is your
  // fastest lap, however you set it.
  function storedTrialBest(trackId) {
    try {
      var value = window.localStorage.getItem('lantern-kart-trial-' + trackId);
      var seconds = value ? parseFloat(value) : null;
      // Only a finite positive total counts: a corrupt NaN /
      // negative / zero entry must not stick forever (nothing
      // could ever beat it) or show up on the title cards.
      return seconds != null && isFinite(seconds) && seconds > 0
        ? seconds : null;
    } catch (err) {
      return null;
    }
  }

  function refreshTrialMedals() {
    G.trialMedals = {};
    LK.TRACK_DEFS.forEach(function (def) {
      var best = storedTrialBest(def.id);
      var medal = best != null ? LK.medalFor(def.id, best) : null;
      if (medal) G.trialMedals[def.id] = medal;
    });
  }

  // The golden kart unlocks at GOLDEN_UNLOCK_ACHIEVEMENTS
  // achievements; render.js reads this for the title lock.
  LK.goldenUnlocked = function () {
    return !!(G.profile &&
      G.profile.achievements.length >= LK.GOLDEN_UNLOCK_ACHIEVEMENTS);
  };

  function storeBestLap(seconds) {
    try {
      var current = storedBestLap();
      if (current == null || seconds < current) {
        window.localStorage.setItem('lantern-kart-best-' + G.track.def.id, String(seconds));
      }
    } catch (err) { /* private mode: the podium still shows the lap */ }
    G.bestLapStored = storedBestLap();
  }

  // ---- best-lap ghost & sector splits (localStorage) ----
  // Your fastest lap on each circuit is kept as a sampled trace
  // (position + heading every 0.12 s) and replayed as a
  // translucent ghost kart, aligned to lap time. The player
  // starts on the grid behind the line, so the ghost clock only
  // arms when the kart first crosses the line (ghostArmed /
  // ghostStart, like the sector clock): the grid-to-line run is
  // never recorded, a first lap stores as a true line-to-line
  // lap, and on lap one the stored ghost only appears once you
  // cross the line, offset by your time to reach it.
  // The lap is split into three sectors; crossing a sector line
  // shows the split against your stored best sector. Both are
  // best-effort: private mode simply races without a ghost.
  function loadGhost() {
    try {
      var raw = window.localStorage.getItem('lantern-kart-ghost-' + G.track.def.id);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.samples || parsed.samples.length < 8 ||
          !(parsed.time > 3)) return null;
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function loadSectorBest() {
    try {
      var raw = window.localStorage.getItem('lantern-kart-sectors-' + G.track.def.id);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.length === 3) return parsed;
    } catch (err) { /* fall through to empty splits */ }
    return [null, null, null];
  }

  function saveSectorBest() {
    try {
      window.localStorage.setItem('lantern-kart-sectors-' + G.track.def.id,
        JSON.stringify(G.sectorBest));
    } catch (err) { /* private mode: splits live for this visit */ }
  }

  // Called from karts.js the frame the player crosses the line
  // with the completed lap time. That lapTime counts from GO on
  // lap one (lapStart is 0 on the grid, behind the line), so the
  // ghost uses its own line-to-line clock instead: ghostStart
  // is when this lap crossed the line, and only a recording
  // armed at the line can be stored. A faster line-to-line lap
  // replaces the stored ghost (and only beating a stored ghost
  // that way counts for Ghost Chaser); either way the trace
  // resets so the new lap records from this crossing.
  function handlePlayerLap(lapTime) {
    var recording = G.ghostRecording || [];
    var ghostTime = G.ghostArmed && G.ghostStart != null
      ? G.raceTime - G.ghostStart : null;
    if (ghostTime > 3 && recording.length >= 8 &&
        (!G.ghost || ghostTime < G.ghost.time)) {
      if (G.ghost && ghostTime < G.ghost.time) {
        G.ghostBeaten = true;
        if (G.raceStats) G.raceStats.ghostBeaten = true;
        G.banner = 'Ghost beaten! New best lap ' + LK.formatTime(ghostTime);
        G.bannerTime = 2;
      }
      G.ghost = { time: ghostTime, samples: recording };
      try {
        window.localStorage.setItem('lantern-kart-ghost-' + G.track.def.id,
          JSON.stringify(G.ghost));
      } catch (err) { /* trace too big / private: ghost still races */ }
    }
    G.ghostRecording = [];
    G.ghostSampleTimer = 0;
    G.ghostArmed = true;
    G.ghostStart = G.raceTime;
    // The line is also the sector-3 boundary — but only close
    // it if sector 3 was entered forwards at its own line.
    if (G.sector === 2 && G.sectorValid) closeSector(2, G.raceTime);
    G.sector = 0;
    G.sectorStart = G.raceTime;
    G.sectorArmed = true;
    G.sectorValid = true;
  }

  // Close out sector `index` at race time `now`: compare with
  // the stored best, keep the faster, and arm the HUD delta.
  function closeSector(index, now) {
    var duration = now - G.sectorStart;
    if (!(duration > 0.5)) return;
    var best = G.sectorBest[index];
    G.sectorDelta = best == null ? null : duration - best;
    G.sectorDeltaSector = index;
    G.sectorDeltaTime = 2.6;
    if (best == null || duration < best) {
      G.sectorBest[index] = duration;
      saveSectorBest();
    }
    if (G.sectorDelta != null && LK.audio.sector) {
      LK.audio.sector(G.sectorDelta < 0);
    }
  }

  // Screen shake is a feel toggle (V), remembered like difficulty.
  try {
    G.shakeEnabled = window.localStorage.getItem('lantern-kart-shake') !== 'off';
  } catch (err) { G.shakeEnabled = true; }

  function setShakeEnabled(on) {
    G.shakeEnabled = !!on;
    if (!on) G.shake = 0;
    try {
      window.localStorage.setItem('lantern-kart-shake', on ? 'on' : 'off');
    } catch (err) { /* private mode: this visit only */ }
  }
  LK.setShakeEnabled = setShakeEnabled;

  // ---- coach tips (first-race tutorial, H to toggle) ----
  // A new player (no stored value) gets contextual one-liners
  // — rocket start, first item, first pad, drift release, the
  // slipstream tow — each once per race, queued so they never
  // stack. Finishing a first race retires them ('done'); H
  // toggles explicitly ('on' stays on, 'off' stays off), so a
  // returning player is never nagged and a curious one can
  // always bring the coach back. Old saves have no key at
  // all, which is exactly the new-player case.
  function coachStored() {
    try {
      var stored = window.localStorage.getItem('lantern-kart-coach');
      // Only the three values we write mean anything; garbage
      // (an old build, a hand-edited save) is a new player, so
      // the coach shows and still retires after the first finish.
      return (stored === 'on' || stored === 'off' || stored === 'done')
        ? stored : null;
    } catch (err) { return null; }
  }
  G.coachEnabled = coachStored() !== 'off' && coachStored() !== 'done';
  function setCoachEnabled(on, explicit) {
    G.coachEnabled = !!on;
    if (!on) { G.coachText = ''; G.coachTime = 0; G.coachQueue = []; }
    try {
      window.localStorage.setItem('lantern-kart-coach',
        explicit ? (on ? 'on' : 'off') : (on ? 'on' : 'done'));
    } catch (err) { /* private mode: this visit only */ }
  }
  // Queue a tip; modules call this at the teachable moment.
  // Returns whether it was accepted (enabled + not seen).
  LK.coachTip = function (state, id, text) {
    if (!state.coachEnabled || state.coachSeen[id]) return false;
    if (state.coachTime > 0) {
      // A full queue must not swallow the tip: leave it unseen
      // so the same moment can teach again later this race.
      if (state.coachQueue.length >= 2) return false;
      state.coachQueue.push(text);
    } else {
      state.coachText = text;
      state.coachTime = 3.4;
    }
    state.coachSeen[id] = true;
    return true;
  };
  function updateCoach(dt) {
    if (G.coachTime <= 0) return;
    G.coachTime -= dt;
    if (G.coachTime <= 0 && G.coachQueue.length) {
      G.coachText = G.coachQueue.shift();
      G.coachTime = 3.4;
    }
  }
  // First finish retires the coach for a player who never
  // touched H; an explicit 'on' survives finishing.
  function retireCoachAfterFirstFinish() {
    if (coachStored() == null) setCoachEnabled(false, false);
  }

  // ---- profile & achievements (localStorage, best-effort) ----
  function loadProfile() {
    var fresh = { races: 0, wins: 0, podiums: 0, cups: 0, achievements: [] };
    try {
      var raw = window.localStorage.getItem('lantern-kart-profile');
      if (!raw) return fresh;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return fresh;
      }
      for (var key in fresh) if (parsed[key] == null) parsed[key] = fresh[key];
      // Counters must be non-negative integers: a string, a
      // negative or a non-finite value from an old/corrupt save
      // would poison every later increment and the title line.
      ['races', 'wins', 'podiums', 'cups'].forEach(function (counter) {
        var value = parsed[counter];
        parsed[counter] = (typeof value === 'number' && isFinite(value) &&
          value > 0) ? Math.floor(value) : 0;
      });
      // Achievements must be a clean list of known ids: anything
      // else (a string, unknown or duplicated ids) would inflate
      // the count the golden-kart lock and title screen read.
      var known = {};
      LK.ACHIEVEMENTS.forEach(function (ach) { known[ach.id] = true; });
      var seen = {};
      parsed.achievements = (Array.isArray(parsed.achievements)
        ? parsed.achievements : []).filter(function (id) {
          if (!known[id] || seen[id]) return false;
          seen[id] = true;
          return true;
        });
      return parsed;
    } catch (err) {
      return fresh;
    }
  }

  function saveProfile() {
    try {
      window.localStorage.setItem('lantern-kart-profile', JSON.stringify(G.profile));
    } catch (err) { /* private mode: achievements just do not persist */ }
  }
  G.profile = loadProfile();

  // Difficulty persists between visits; anything unreadable or
  // out of range falls back to Festival, the original balance.
  try {
    var savedDiff = parseInt(window.localStorage.getItem('lantern-kart-difficulty'), 10);
    if (savedDiff >= 0 && savedDiff < LK.DIFFICULTIES.length) G.difficultyIndex = savedDiff;
  } catch (err) { /* private mode: Festival it is */ }

  function setDifficulty(index) {
    G.difficultyIndex = ((index % LK.DIFFICULTIES.length) + LK.DIFFICULTIES.length) %
      LK.DIFFICULTIES.length;
    try {
      window.localStorage.setItem('lantern-kart-difficulty', String(G.difficultyIndex));
    } catch (err) { /* private mode: this visit only */ }
  }
  LK.setDifficulty = setDifficulty;

  // Award this race's cup points from the standings snapshot at the
  // moment the player crosses (unfinished rivals rank by progress,
  // which is the order they are racing in). Runs exactly once.
  function awardCupPoints() {
    if (!G.cup) return;
    G.cup.lastPoints = {};
    if (!G.cup.wins) G.cup.wins = {};
    G.standings.forEach(function (kart, i) {
      var pts = LK.CUP_POINTS[i] || 0;
      G.cup.points[kart.racerIndex] = (G.cup.points[kart.racerIndex] || 0) + pts;
      G.cup.lastPoints[kart.racerIndex] = pts;
      if (i === 0) G.cup.wins[kart.racerIndex] = (G.cup.wins[kart.racerIndex] || 0) + 1;
    });
  }

  // Championship order: total points, then race wins, then the
  // latest round's haul (a proxy for its finishing place, since
  // every place pays a distinct number of points), then the
  // current race position. Shared by the champion pick and the
  // standings table so a tie never falls to array order.
  LK.cupRowCompare = function (cup) {
    return function (a, b) {
      var wins = cup.wins || {};
      var last = cup.lastPoints || {};
      return ((cup.points[b.racerIndex] || 0) - (cup.points[a.racerIndex] || 0)) ||
        ((wins[b.racerIndex] || 0) - (wins[a.racerIndex] || 0)) ||
        ((last[b.racerIndex] || 0) - (last[a.racerIndex] || 0)) ||
        (a.position - b.position) ||
        (a.racerIndex - b.racerIndex);
    };
  };

  function cupChampion() {
    if (!G.cup || !G.karts.length) return null;
    return G.karts.slice().sort(LK.cupRowCompare(G.cup))[0];
  }
  LK.cupChampion = cupChampion;

  // Fold the finished race into the profile and unlock achievements.
  function recordFinish(me) {
    var stats = G.raceStats || {};
    var cupFinal = G.cup && G.cup.round >= LK.TRACK_DEFS.length - 1;
    var champion = cupFinal ? cupChampion() : null;
    G.profile.races++;
    if (me.position === 1) G.profile.wins++;
    if (me.position <= 3) G.profile.podiums++;
    if (champion && champion.isPlayer) G.profile.cups++;
    var earned = {
      'first-finish': true,
      'podium': me.position <= 3,
      'winner': me.position === 1,
      'clean': !stats.spins,
      'shortcut': !!stats.shortcut,
      'drift-star': (stats.driftBoosts || 0) >= 3,
      'ink-master': (stats.inkHits || 0) >= 1,
      'cup-champion': !!(champion && champion.isPlayer),
      'perfect-start': !!stats.perfectStart,
      'slipstream-ace': (stats.slipstreams || 0) >= 2,
      'drift-combo': (stats.maxCombo || 0) >= 3,
      'golden-touch': (stats.starHits || 0) >= 1,
      'firecracker': (stats.crackerHits || 0) >= 1,
      'ghost-chaser': !!stats.ghostBeaten,
      'pad-hopper': (stats.pads || 0) >= 6
    };
    G.newAchievements = [];
    LK.ACHIEVEMENTS.forEach(function (ach) {
      if (earned[ach.id] && G.profile.achievements.indexOf(ach.id) < 0) {
        G.profile.achievements.push(ach.id);
        G.newAchievements.push(ach);
      }
    });
    saveProfile();
    retireCoachAfterFirstFinish();
  }

  // Fold a Time Trial finish into the medal record: best total
  // per circuit (its own key), medal achievements, and the
  // result the finish screen reads. Race profile counters
  // (races/wins/podiums) are deliberately untouched — a trial
  // is against the clock, not the field.
  function recordTrialFinish(me) {
    var time = me.finishTime;
    var medal = LK.medalFor(G.track.def.id, time);
    var previousBest = storedTrialBest(G.track.def.id);
    var newBest = previousBest == null || time < previousBest;
    if (newBest) {
      try {
        window.localStorage.setItem('lantern-kart-trial-' + G.track.def.id,
          String(time));
      } catch (err) { /* private mode: the medal still shows */ }
    }
    G.trialBest = storedTrialBest(G.track.def.id);
    G.trialResult = {
      time: time, medal: medal,
      best: G.trialBest != null ? G.trialBest : time,
      newBest: newBest
    };
    refreshTrialMedals();
    var earned = { 'medal': !!medal, 'gold-medal': medal === 'gold' };
    G.newAchievements = [];
    LK.ACHIEVEMENTS.forEach(function (ach) {
      if (earned[ach.id] && G.profile.achievements.indexOf(ach.id) < 0) {
        G.profile.achievements.push(ach.id);
        G.newAchievements.push(ach);
      }
    });
    if (G.newAchievements.length) saveProfile();
    retireCoachAfterFirstFinish();
  }

  // Fresh grid, fresh boxes, countdown armed. Used by the title
  // screen (as a backdrop), every race start and the shot scenes.
  LK.newRace = function (state) {
    state.track = state.tracks[state.trackIndex];
    // A locked golden kart can never reach the grid, even if
    // the saved profile changed under a stale selection.
    var picked = LK.PLAYER_COLOURS[state.colourIndex];
    if (picked && picked.locked && !LK.goldenUnlocked()) state.colourIndex = 0;
    state.karts = LK.createKarts(state);
    LK.resetItems(state);
    LK.updateRanking(state);
    state.raceTime = 0;
    state.countdown = 3.6;
    state.lastBeep = 99;
    state.startRev = 0;
    state.banner = '';
    state.bannerTime = 0;
    state.wrongWay = false;
    state.wrongWayTimer = 0;
    state.finishDelay = 0;
    state.bestLapStored = storedBestLap();
    state.trialResult = null;
    state.trialBest = storedTrialBest(state.track.def.id);
    state.speechGlobal = 0;
    refreshTrialMedals();
    state.ghost = loadGhost();
    state.ghostRecording = [];
    state.ghostSampleTimer = 0;
    state.ghostBeaten = false;
    state.ghostArmed = false;
    state.ghostStart = null;
    state.ghostPrevProgress = null;
    state.onPlayerLap = handlePlayerLap;
    state.sector = 0;
    state.sectorStart = 0;
    state.sectorArmed = false;
    state.sectorValid = false;
    state.sectorBest = loadSectorBest();
    state.sectorDelta = null;
    state.sectorDeltaSector = -1;
    state.sectorDeltaTime = 0;
    state.shake = 0;
    state.raceStats = { spins: 0, driftBoosts: 0, shortcut: false, hitsCaused: 0,
      inkHits: 0, perfectStart: false, slipstreams: 0, maxCombo: 0, starHits: 0,
      crackerHits: 0, ghostBeaten: false, pads: 0, itemsUsed: 0,
      overtakes: 0, topSpeed: 0 };
    state.coachText = '';
    state.coachTime = 0;
    state.coachQueue = [];
    state.coachSeen = {};
    state.newAchievements = [];
    state.posToast = '';
    state.posToastTime = 0;
    state.posCooldown = 0;
    state.prevPosition = player() ? player().position : 5;
    state.fireworkTimer = 0.4;
    var focus = LK.pointAt(state.track, -110, 0);
    state.camera = { x: focus.x + 60, y: focus.y - 70, zoom: 0.8 };
    state.onPlayerFinish = function () {
      // The finish fires from inside updateProgress, before this
      // frame's updateRanking: refresh first, or a pass made on
      // the line itself would still record last frame's place
      // (wins, podiums and cup points all read position/standings).
      LK.updateRanking(state);
      state.finishDelay = 1.4;
      state.banner = 'FINISH!';
      state.bannerTime = 1.4;
      LK.audio.fanfare();
      var me = player();
      if (me.bestLap != null) storeBestLap(me.bestLap);
      if (state.raceMode === 'trial') {
        recordTrialFinish(me);
        var medal = state.trialResult && state.trialResult.medal;
        state.banner = medal
          ? '★ ' + LK.MEDAL_LABEL[medal].toUpperCase() + ' MEDAL! ★'
          : 'FINISH!';
        state.bannerTime = 1.8;
      } else {
        awardCupPoints();
        recordFinish(me);
      }
      // A proper celebration at the line, not just a banner.
      for (var i = 0; i < 3; i++) {
        LK.spawnBurst(state, me.x + (i - 1) * 90, me.y - 60,
          ['#ffd23f', '#ff8a5c', '#7fd8ff'][i], 30, 260);
      }
    };
  };

  function startRace(keepCup) {
    if (G.raceMode === 'trial') G.cupMode = false;
    if (G.cupMode && !keepCup) {
      // A fresh Festival Cup always runs harbour → pine → bamboo.
      G.cup = { round: 0, points: {}, lastPoints: null, wins: {} };
      G.trackIndex = 0;
    }
    if (!G.cupMode) G.cup = null;
    G.rng = LK.makeRng((Date.now() % 2147483647) >>> 0);
    LK.newRace(G);
    LK.coachTip(G, 'start', G.raceMode === 'trial'
      ? '🏮 Coach: solo vs your ghost — drift the bends, chase gold pace!'
      : '🏮 Coach: feather ↑ into the green at GO for a rocket start!');
    G.mode = 'countdown';
    LK.audio.startMusic();
    LK.audio.click();
  }

  // The finish screen's primary button: next cup round, a fresh cup
  // after the final, or a plain rematch in single-race mode.
  function finishAgain() {
    if (G.cup && G.cup.round < LK.TRACK_DEFS.length - 1) {
      G.cup.round++;
      G.trackIndex = G.cup.round;
      startRace(true);
    } else {
      startRace(false);
    }
  }

  function toTitle() {
    G.cup = null;
    LK.newRace(G);
    G.mode = 'title';
  }

  function hit(button, click) {
    return click && click.x >= button.x && click.x <= button.x + button.w &&
      click.y >= button.y && click.y <= button.y + button.h;
  }

  function handleTitleClick(click) {
    var L = LK.TITLE_LAYOUT;
    var totalW = LK.PLAYER_COLOURS.length * L.swatchGap;
    for (var i = 0; i < LK.PLAYER_COLOURS.length; i++) {
      var cx = 640 - totalW / 2 + L.swatchGap / 2 + i * L.swatchGap;
      if (Math.abs(click.x - cx) <= 42 && Math.abs(click.y - L.swatchY) <= 42) {
        // The golden kart stays locked until enough achievements
        // are earned; clicking it only shows the requirement
        // (the label under the swatches spells it out).
        if (LK.PLAYER_COLOURS[i].locked && !LK.goldenUnlocked()) {
          G.colourIndex = i;
          LK.audio.startMusic();
          LK.audio.click();
          return;
        }
        G.colourIndex = i;
        LK.audio.startMusic();
        LK.audio.click();
        LK.newRace(G); // repaint the grid kart in the new colour
        return;
      }
    }
    for (var t = 0; t < LK.TRACK_DEFS.length; t++) {
      if (click.x >= L.cardX[t] && click.x <= L.cardX[t] + L.cardW &&
          click.y >= L.cardY && click.y <= L.cardY + L.cardH) {
        G.trackIndex = t;
        G.cupMode = false; // picking a circuit means a single race (or trial)
        LK.audio.startMusic();
        LK.audio.click();
        LK.newRace(G);
        return;
      }
    }
    for (var m = 0; m < L.modeButtons.length; m++) {
      if (hit(L.modeButtons[m], click)) {
        if (L.modeButtons[m].id === 'difficulty') {
          setDifficulty(G.difficultyIndex + 1); // cycles Chill → Festival → Grand Prix
        } else if (L.modeButtons[m].id === 'trial') {
          G.raceMode = 'trial';
          G.cupMode = false;
          LK.newRace(G); // solo grid behind the title
        } else {
          G.raceMode = 'race';
          G.cupMode = L.modeButtons[m].id === 'cup';
          LK.newRace(G);
        }
        LK.audio.startMusic();
        LK.audio.click();
        return;
      }
    }
    if (hit(L.startButton, click)) startRace(false);
  }

  function handleClick(click) {
    if (!click) return;
    if (G.mode === 'title') { handleTitleClick(click); return; }
    if (G.mode === 'race' || G.mode === 'countdown' || G.mode === 'pause') {
      for (var i = 0; i < LK.hudButtons.length; i++) {
        var button = LK.hudButtons[i];
        if (!hit(button, click)) continue;
        if (button.id === 'mute') LK.audio.setMuted(!LK.audio.muted);
        if (button.id === 'pause') {
          if (G.mode === 'pause') G.mode = G.pauseReturn;
          else { G.pauseReturn = G.mode; G.mode = 'pause'; }
        }
        return;
      }
    }
    if (G.mode === 'pause') {
      LK.PAUSE_BUTTONS.forEach(function (button) {
        if (!hit(button, click)) return;
        if (button.id === 'resume') G.mode = G.pauseReturn;
        if (button.id === 'restart') startRace(true);
        if (button.id === 'title') toTitle();
      });
    } else if (G.mode === 'finish') {
      LK.FINISH_BUTTONS.forEach(function (button) {
        if (!hit(button, click)) return;
        if (button.id === 'again') finishAgain();
        if (button.id === 'title') toTitle();
      });
    }
  }

  // Title-screen colour cycling: step one swatch in `dir`,
  // wrapping around and skipping any still-locked colour (the
  // golden kart before it is earned), so left from the first
  // colour lands on the last unlocked one instead of sticking,
  // and right from the last unlocked wraps to the first. Once
  // unlocked, the golden kart is part of the cycle like the rest.
  function stepColour(dir) {
    var count = LK.PLAYER_COLOURS.length;
    for (var step = 1; step <= count; step++) {
      var index = ((G.colourIndex + dir * step) % count + count) % count;
      var colour = LK.PLAYER_COLOURS[index];
      if (colour.locked && !LK.goldenUnlocked()) continue;
      G.colourIndex = index;
      break;
    }
    LK.newRace(G);
  }

  function handlePresses(presses) {
    presses.forEach(function (code) {
      if (code === 'KeyM') {
        LK.audio.setMuted(!LK.audio.muted);
        return;
      }
      if (code === 'KeyH') {
        setCoachEnabled(!G.coachEnabled, true);
        G.banner = G.coachEnabled ? 'Coach tips on' : 'Coach tips off';
        G.bannerTime = 1.2;
        return;
      }
      if (code === 'KeyV') {
        setShakeEnabled(!G.shakeEnabled);
        G.banner = G.shakeEnabled ? 'Screen shake on' : 'Screen shake off';
        G.bannerTime = 1.2;
        return;
      }
      if (G.mode === 'title') {
        if (code === 'Enter' || code === 'Space') startRace(false);
        if (code === 'KeyC') {
          G.raceMode = 'race';
          G.cupMode = !G.cupMode;
          LK.newRace(G);
        }
        if (code === 'KeyT') {
          G.raceMode = G.raceMode === 'trial' ? 'race' : 'trial';
          G.cupMode = false;
          LK.newRace(G);
        }
        if (code === 'Digit1') setDifficulty(0);
        if (code === 'Digit2') setDifficulty(1);
        if (code === 'Digit3') setDifficulty(2);
        if (code === 'ArrowLeft' || code === 'KeyA') stepColour(-1);
        if (code === 'ArrowRight' || code === 'KeyD') stepColour(1);
        if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyW' || code === 'KeyS' || code === 'Tab') {
          G.trackIndex = (G.trackIndex + 1) % LK.TRACK_DEFS.length;
          G.cupMode = false;
          LK.newRace(G);
        }
      } else if (G.mode === 'race' && code === 'KeyR') {
        LK.resetKartToTrack(G, player());
      } else if ((G.mode === 'race' || G.mode === 'countdown') &&
                 (code === 'KeyP' || code === 'Escape')) {
        G.pauseReturn = G.mode;
        G.mode = 'pause';
      } else if (G.mode === 'pause') {
        if (code === 'KeyP' || code === 'Escape' || code === 'Enter') G.mode = G.pauseReturn;
        if (code === 'KeyR') startRace(true);
        if (code === 'KeyT') toTitle();
      } else if (G.mode === 'finish') {
        if (code === 'Enter' || code === 'KeyR') finishAgain();
        if (code === 'KeyT' || code === 'Escape') toTitle();
      }
    });
  }

  function updateCountdown(dt) {
    updateCoach(dt);
    G.countdown -= dt;
    var beep = Math.ceil(G.countdown - 0.6);
    if (beep !== G.lastBeep && beep >= 1 && beep <= 3) {
      G.lastBeep = beep;
      LK.audio.countBeep(false);
    }
    // Slow push-in from the grid view toward the player.
    var me = player();
    var t = 1 - Math.exp(-1.6 * dt);
    G.camera.x = LK.lerp(G.camera.x, me.x + 70, t);
    G.camera.y = LK.lerp(G.camera.y, me.y - 40, t);
    G.camera.zoom = LK.lerp(G.camera.zoom, 0.96, t);
    // Engines revving on the grid. Holding gas builds the player's
    // rev needle; feathering it lets the needle fall. Where the
    // needle sits at GO decides the launch (see launchGrid).
    G.karts.forEach(function (kart, i) {
      kart.steerVisual = Math.sin(G.time * 22 + i * 2) * 0.08;
    });
    if (LK.input.controls().gas) G.startRev = Math.min(1, G.startRev + dt * 0.62);
    else G.startRev = Math.max(0, G.startRev - dt * 0.9);
    if (G.startRev > LK.KART.startOverRev && G.rng() < 0.6) {
      LK.spawnSmoke(G, me.x - Math.cos(me.angle) * 26, me.y - Math.sin(me.angle) * 26,
        'rgba(255,255,255,0.8)');
    }
    if (G.countdown <= 0.6) {
      G.mode = 'race';
      G.raceTime = 0;
      G.banner = 'GO!';
      G.bannerTime = 0.9;
      LK.audio.countBeep(true);
      launchGrid();
    }
  }

  // Rocket start, judged once at GO. The player launches by rev
  // needle: sweet zone = full boost, near miss = a nudge, pinned
  // in the red = wheelspin. Rivals roll against their skill so
  // the grid stays honest — the front rows sometimes launch too.
  function launchGrid() {
    var K = LK.KART;
    var me = player();
    var rev = G.startRev;
    if (rev >= K.startSweetLo && rev <= K.startSweetHi) {
      me.boostTime = K.startBoostTime;
      me.boostPower = K.startBoostPower;
      if (G.raceStats) G.raceStats.perfectStart = true;
      G.banner = '★ PERFECT START! ★';
      G.bannerTime = 1.3;
      LK.spawnBurst(G, me.x, me.y, '#ffd23f', 26, 210);
      LK.audio.perfectStart();
    } else if (rev > K.startOverRev) {
      me.slideTime = 0.55; // wheelspin: grip gone for a beat
      G.banner = 'Over-revved! Wheelspin!';
      G.bannerTime = 1.3;
      LK.audio.overRev();
    } else if (rev >= 0.38) {
      me.boostTime = 0.4;
      me.boostPower = 0.8;
      G.banner = 'Good start!';
      G.bannerTime = 1.0;
    }
    G.karts.forEach(function (kart) {
      if (kart.isPlayer) return;
      var roll = G.rng();
      if (roll < kart.ai.skill * 0.42) {
        kart.boostTime = 0.7;
        kart.boostPower = 0.84;
        LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 12, 150);
      } else if (roll > 0.94) {
        kart.slideTime = 0.45;
      }
    });
    G.startRev = 0;
  }

  function updateRace(dt) {
    updateCoach(dt);
    G.raceTime += dt;
    var controls = LK.input.controls();
    var me = player();
    if (LK.input.itemPressed() && me.item) LK.useItem(G, me);
    LK.updateKarts(G, dt, controls);
    LK.updateItems(G, dt);

    // Ghost trace: sample the player's lap so a faster lap can
    // become the ghost everyone (you) chases next time. The
    // recording arms at the start line, not at GO: the grid
    // slot sits behind the line, and recording from GO would
    // store a first lap padded with the grid-to-line run and
    // replay it offset from every later lap. The crossing time
    // is interpolated between frames so the first sample sits
    // on the line. Capped so a very slow lap cannot bloat
    // localStorage.
    if (!me.finished && !G.ghostArmed && me.progress > 0) {
      var prevProgress = G.ghostPrevProgress;
      var crossFrac = prevProgress != null && prevProgress <= 0 &&
          me.progress > prevProgress
        ? (0 - prevProgress) / (me.progress - prevProgress) : 1;
      G.ghostArmed = true;
      G.ghostStart = G.raceTime - dt * (1 - crossFrac);
      G.ghostSampleTimer = 0;
    }
    G.ghostPrevProgress = me.progress;
    if (!me.finished && G.ghostArmed) {
      G.ghostSampleTimer -= dt;
      if (G.ghostSampleTimer <= 0 && G.ghostRecording.length < 900) {
        G.ghostSampleTimer = 0.12;
        G.ghostRecording.push([
          Math.round((G.raceTime - G.ghostStart) * 100) / 100,
          Math.round(me.x), Math.round(me.y),
          Math.round(me.angle * 1000) / 1000
        ]);
      }
    }
    // Sector splits: three per lap by track fraction. Only
    // forward crossings close a sector (the line itself is
    // closed by the lap hook). Pressing R does not restart the
    // clock — a reset keeps your progress, so the time it costs
    // counts in the split. Reversing back into a sector or
    // jumping into one mid-way invalidates that sector instead
    // of faking a split: the next forward crossing re-arms
    // cleanly without closing or storing anything.
    G.sectorDeltaTime = Math.max(0, G.sectorDeltaTime - dt);
    if (!me.finished && me.progress > 0) {
      // Sector 1's clock starts at the line, not on the grid,
      // so lap one's split compares fairly with later laps.
      if (!G.sectorArmed) {
        G.sectorArmed = true;
        G.sectorStart = G.ghostStart != null ? G.ghostStart : G.raceTime;
        G.sectorValid = true;
      }
      var len = G.track.length;
      var frac = (((me.progress % len) + len) % len) / len;
      var sectorNow = Math.min(2, Math.floor(frac * 3));
      if (sectorNow !== G.sector) {
        var forward = sectorNow === G.sector + 1;
        if (forward && G.sectorValid && G.raceTime > 2) {
          closeSector(G.sector, G.raceTime);
        }
        G.sector = sectorNow;
        G.sectorStart = G.raceTime;
        G.sectorValid = forward;
      }
    }

    if (G.raceStats && me.speed > (G.raceStats.topSpeed || 0)) {
      G.raceStats.topSpeed = me.speed;
    }

    // Position-change toast: a gain chirps and pops by the standings,
    // a loss shows quietly. Cooldown keeps a tight pack from spamming.
    G.posCooldown = Math.max(0, G.posCooldown - dt);
    G.posToastTime = Math.max(0, G.posToastTime - dt);
    if (me.position !== G.prevPosition && G.raceTime > 2.5 && !me.finished) {
      // The race report counts every place gained, toast or not.
      if (G.prevPosition - me.position > 0 && G.raceStats) {
        G.raceStats.overtakes = (G.raceStats.overtakes || 0) +
          (G.prevPosition - me.position);
      }
      if (G.posCooldown <= 0) {
        var gained = G.prevPosition - me.position;
        G.posToast = (gained > 0 ? '▲ +' + gained + '  ' : '▼ ' + gained + '  ') +
          LK.ordinal(me.position) + ' place!';
        G.posToastGood = gained > 0;
        G.posToastTime = 1.6;
        G.posCooldown = 1.4;
        if (gained > 0) LK.audio.positionUp();
        // The rival in the place just swapped says their piece:
        // passed by you, or the one who just passed you.
        var swapped = G.standings[G.prevPosition - 1];
        if (swapped && !swapped.isPlayer) {
          LK.say(G, swapped, gained > 0 ? 'hit' : 'pass');
        }
      }
      G.prevPosition = me.position;
    }

    // Wrong-way detection against the centreline heading.
    var sample = G.track.samples[me.sampleHint];
    var headingError = Math.abs(LK.angleDelta(me.angle, sample.angle));
    if (me.speed > 90 && headingError > 2.25 && me.surface !== 'grass') {
      G.wrongWayTimer += dt;
    } else {
      G.wrongWayTimer = 0;
    }
    G.wrongWay = G.wrongWayTimer > 0.45;
    if (G.wrongWay) {
      LK.coachTip(G, 'wrongway',
        '🏮 Coach: wrong way — turn around, or press R to reset to the track.');
    }

    // Camera leads the kart and eases out a touch at boost speed.
    var leadX = me.x + me.vx * 0.34;
    var leadY = me.y + me.vy * 0.34 - 16;
    var t = 1 - Math.exp(-4.2 * dt);
    G.camera.x = LK.lerp(G.camera.x, leadX, t);
    G.camera.y = LK.lerp(G.camera.y, leadY, t);
    var targetZoom = me.boostTime > 0 ? 0.92 : 1.0;
    G.camera.zoom = LK.lerp(G.camera.zoom, targetZoom, 1 - Math.exp(-2.4 * dt));
    var b = G.track.bounds;
    G.camera.x = LK.clamp(G.camera.x, b.minX + 420, b.maxX - 420);
    G.camera.y = LK.clamp(G.camera.y, b.minY + 300, b.maxY - 300);

    if (G.finishDelay > 0) {
      G.finishDelay -= dt;
      if (G.finishDelay <= 0) G.mode = 'finish';
    }
  }

  function updateFinish(dt) {
    // The race clock keeps running and rivals keep racing behind
    // the podium, so every finish time in the results table is a
    // real one earned after the player crossed — never a future
    // time shown early. The player kart coasts to a stop.
    G.raceTime += dt;
    LK.updateKarts(G, dt, { steer: 0, gas: false, brake: false, drift: false });
    // Fireworks over the podium while rivals cruise home.
    G.fireworkTimer -= dt;
    if (G.fireworkTimer <= 0) {
      G.fireworkTimer = 0.55 + G.rng() * 0.5;
      var anchor = player();
      LK.spawnBurst(G,
        anchor.x + (G.rng() - 0.5) * 1100,
        anchor.y - 240 - G.rng() * 260,
        ['#ffd23f', '#ff8a5c', '#7fd8ff', '#9be15d', '#ff9ecf'][Math.floor(G.rng() * 5)],
        36, 300);
    }
    // Confetti keeps falling over the podium; rivals cruise home.
    if (G.rng() < 0.5) {
      var me = player();
      G.particles.push({
        x: me.x + (G.rng() - 0.5) * 1400,
        y: me.y - 420,
        vx: (G.rng() - 0.5) * 50, vy: 60 + G.rng() * 80,
        life: 0, maxLife: 3,
        size: 4 + G.rng() * 5,
        colour: ['#ffd23f', '#ff8a5c', '#7fd8ff', '#9be15d', '#ff9ecf'][Math.floor(G.rng() * 5)]
      });
    }
    LK.updateItems(G, dt);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.033, (now - (frame.last || now)) / 1000 || 0.016);
    frame.last = now;
    if (!G.frozen) {
      G.time += dt;
      handlePresses(LK.input.takePresses());
      handleClick(LK.input.takeClick());
      G.bannerTime = Math.max(0, G.bannerTime - dt);
      G.shake = Math.max(0, (G.shake || 0) - dt * 2.2);
      if (G.mode === 'countdown') updateCountdown(dt);
      else if (G.mode === 'race') updateRace(dt);
      else if (G.mode === 'finish') updateFinish(dt);
      else if (G.mode === 'title') LK.updateItems(G, dt);
      var me = player();
      // On the grid the engine note follows the rev needle instead.
      var engineRatio = G.mode === 'countdown'
        ? 0.12 + G.startRev * 0.75
        : (me ? me.speed / LK.KART.boostSpeed : 0);
      LK.audio.updateEngine(engineRatio,
        G.mode === 'race' || G.mode === 'countdown');
    }
    LK.render(ctx, G);
  }

  LK.input.init(canvas);
  LK.newRace(G);
  G.mode = 'title';

  // Deterministic screenshot scenes for the entry's screenshots/.
  var shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) LK.applyShot(G, shot);

  requestAnimationFrame(frame);
})();
