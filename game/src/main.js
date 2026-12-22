// main.js — the state machine that ties the festival together:
// title/select → countdown on the grid → five laps against seven
// rivals → podium, with pause, restart and best-lap storage. It owns
// the game state object G that every other module reads.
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
    karts: [], boxes: [], traps: [], planes: [], particles: [],
    standings: [],
    rng: LK.makeRng(987654321),
    time: 0, raceTime: 0, countdown: 0, lastBeep: 99,
    camera: { x: 0, y: 0, zoom: 1 },
    banner: '', bannerTime: 0,
    wrongWay: false, wrongWayTimer: 0,
    finishDelay: 0, bestLapStored: null,
    pauseReturn: 'race', // where Resume goes: race or countdown
    frozen: false,
    onPlayerFinish: null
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

  function storeBestLap(seconds) {
    try {
      var current = storedBestLap();
      if (current == null || seconds < current) {
        window.localStorage.setItem('lantern-kart-best-' + G.track.def.id, String(seconds));
      }
    } catch (err) { /* private mode: the podium still shows the lap */ }
    G.bestLapStored = storedBestLap();
  }

  // Fresh grid, fresh boxes, countdown armed. Used by the title
  // screen (as a backdrop), every race start and the shot scenes.
  LK.newRace = function (state) {
    state.track = state.tracks[state.trackIndex];
    state.karts = LK.createKarts(state);
    LK.resetItems(state);
    LK.updateRanking(state);
    state.raceTime = 0;
    state.countdown = 3.6;
    state.lastBeep = 99;
    state.banner = '';
    state.bannerTime = 0;
    state.wrongWay = false;
    state.wrongWayTimer = 0;
    state.finishDelay = 0;
    state.bestLapStored = storedBestLap();
    var focus = LK.pointAt(state.track, -110, 0);
    state.camera = { x: focus.x + 60, y: focus.y - 70, zoom: 0.8 };
    state.onPlayerFinish = function () {
      state.finishDelay = 1.4;
      state.banner = 'FINISH!';
      state.bannerTime = 1.4;
      LK.audio.fanfare();
      var me = player();
      if (me.bestLap != null) storeBestLap(me.bestLap);
    };
  };

  function startRace() {
    G.rng = LK.makeRng((Date.now() % 2147483647) >>> 0);
    LK.newRace(G);
    G.mode = 'countdown';
    LK.audio.startMusic();
    LK.audio.click();
  }

  function toTitle() {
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
        LK.audio.startMusic();
        LK.audio.click();
        LK.newRace(G);
        return;
      }
    }
    if (hit(L.startButton, click)) startRace();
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
        if (button.id === 'restart') startRace();
        if (button.id === 'title') toTitle();
      });
    } else if (G.mode === 'finish') {
      LK.FINISH_BUTTONS.forEach(function (button) {
        if (!hit(button, click)) return;
        if (button.id === 'again') startRace();
        if (button.id === 'title') toTitle();
      });
    }
  }

  function handlePresses(presses) {
    presses.forEach(function (code) {
      if (code === 'KeyM') {
        LK.audio.setMuted(!LK.audio.muted);
        return;
      }
      if (G.mode === 'title') {
        if (code === 'Enter' || code === 'Space') startRace();
        if (code === 'ArrowLeft' || code === 'KeyA') {
          G.colourIndex = (G.colourIndex + LK.PLAYER_COLOURS.length - 1) % LK.PLAYER_COLOURS.length;
          LK.newRace(G);
        }
        if (code === 'ArrowRight' || code === 'KeyD') {
          G.colourIndex = (G.colourIndex + 1) % LK.PLAYER_COLOURS.length;
          LK.newRace(G);
        }
        if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyW' || code === 'KeyS' || code === 'Tab') {
          G.trackIndex = (G.trackIndex + 1) % LK.TRACK_DEFS.length;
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
        if (code === 'KeyR') startRace();
        if (code === 'KeyT') toTitle();
      } else if (G.mode === 'finish') {
        if (code === 'Enter' || code === 'KeyR') startRace();
        if (code === 'KeyT' || code === 'Escape') toTitle();
      }
    });
  }

  function updateCountdown(dt) {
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
    // Engines revving on the grid.
    G.karts.forEach(function (kart, i) {
      kart.steerVisual = Math.sin(G.time * 22 + i * 2) * 0.08;
    });
    if (G.countdown <= 0.6) {
      G.mode = 'race';
      G.raceTime = 0;
      G.banner = 'GO!';
      G.bannerTime = 0.9;
      LK.audio.countBeep(true);
    }
  }

  function updateRace(dt) {
    G.raceTime += dt;
    var controls = LK.input.controls();
    var me = player();
    if (LK.input.itemPressed() && me.item) LK.useItem(G, me);
    LK.updateKarts(G, dt, controls);
    LK.updateItems(G, dt);

    // Wrong-way detection against the centreline heading.
    var sample = G.track.samples[me.sampleHint];
    var headingError = Math.abs(LK.angleDelta(me.angle, sample.angle));
    if (me.speed > 90 && headingError > 2.25 && me.surface !== 'grass') {
      G.wrongWayTimer += dt;
    } else {
      G.wrongWayTimer = 0;
    }
    G.wrongWay = G.wrongWayTimer > 0.45;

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
      if (G.mode === 'countdown') updateCountdown(dt);
      else if (G.mode === 'race') updateRace(dt);
      else if (G.mode === 'finish') updateFinish(dt);
      else if (G.mode === 'title') LK.updateItems(G, dt);
      var me = player();
      LK.audio.updateEngine(me ? me.speed / LK.KART.boostSpeed : 0,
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
