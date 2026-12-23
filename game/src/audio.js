// audio.js — all sound is synthesised with WebAudio: a generative
// festival tune (pentatonic plucks over a walking bass), an engine
// whose pitch follows your speed, and one-shot effects for items,
// drifts, bumps and the countdown. Nothing is loaded from disk.
(function () {
  'use strict';
  var LK = window.LK;

  var ctx = null;
  var master = null;
  var musicTimer = null;
  var nextNoteTime = 0;
  var step = 0;
  var engineOsc = null;
  var engineGain = null;
  var lastDriftAt = 0;

  LK.audio = { muted: false };

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = LK.audio.muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, start, duration, type, volume, slideTo) {
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain); gain.connect(master);
    osc.start(start); osc.stop(start + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!ctx) return;
    var length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    var source = ctx.createBufferSource();
    source.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    var gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter); filter.connect(gain); gain.connect(master);
    source.start();
  }

  // The festival tune: a cheerful pentatonic melody written as scale
  // degrees, plucked on a triangle wave, with bass and soft hats.
  var SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  var MELODY = [4, -1, 5, 4, 3, -1, 4, -1, 2, -1, 3, 2, 1, -1, 2, -1,
                4, -1, 5, 7, 5, 4, 3, 4, 2, 3, 1, 2, 0, -1, -1, -1];
  var BASS = [0, -1, 4, -1, 3, -1, 4, -1, 0, -1, 4, -1, 2, -1, 1, -1];

  function scheduleMusic() {
    if (!ctx) return;
    var stepDuration = 0.21;
    while (nextNoteTime < ctx.currentTime + 0.35) {
      var degree = MELODY[step % MELODY.length];
      if (degree >= 0) tone(SCALE[degree], nextNoteTime, 0.34, 'triangle', 0.16);
      var bass = BASS[Math.floor(step / 2) % BASS.length];
      if (step % 2 === 0 && bass >= 0) tone(SCALE[bass] / 2, nextNoteTime, 0.4, 'sine', 0.2);
      if (step % 4 === 2) {
        // Soft shaker on the off-beat, scheduled as filtered noise.
        var when = nextNoteTime;
        setTimeout(function () { noiseBurst(0.05, 0.05, 6000); },
          Math.max(0, (when - ctx.currentTime) * 1000));
      }
      nextNoteTime += stepDuration;
      step++;
    }
  }

  LK.audio.startMusic = function () {
    if (!ensureContext() || musicTimer) return;
    nextNoteTime = ctx.currentTime + 0.06;
    step = 0;
    musicTimer = setInterval(scheduleMusic, 120);
    scheduleMusic();
  };

  LK.audio.setMuted = function (muted) {
    LK.audio.muted = muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
  };

  // Engine: a sawtooth through a lowpass, pitch and loudness tied to
  // speed and throttle. Started on the first user gesture.
  LK.audio.updateEngine = function (speedRatio, racing) {
    if (!ctx) return;
    if (!engineOsc) {
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
      engineOsc.start();
    }
    var targetFreq = 70 + Math.abs(speedRatio) * 240;
    engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
    engineGain.gain.setTargetAtTime(racing ? 0.035 + Math.abs(speedRatio) * 0.05 : 0,
      ctx.currentTime, 0.1);
  };

  function now() { return ctx ? ctx.currentTime : 0; }
  function ready() { return !!ctx && !LK.audio.muted; }

  LK.audio.countBeep = function (final) {
    if (!ready()) return;
    tone(final ? 880 : 440, now(), final ? 0.5 : 0.22, 'square', 0.14);
  };
  LK.audio.itemGet = function () {
    if (!ready()) return;
    tone(659.25, now(), 0.14, 'triangle', 0.18);
    tone(987.77, now() + 0.09, 0.22, 'triangle', 0.18);
  };
  LK.audio.boost = function () {
    if (!ready()) return;
    tone(220, now(), 0.45, 'sawtooth', 0.12, 880);
    noiseBurst(0.4, 0.1, 1800);
  };
  LK.audio.drop = function () { if (ready()) tone(520, now(), 0.25, 'sine', 0.16, 180); };
  LK.audio.plane = function () {
    if (!ready()) return;
    tone(740, now(), 0.4, 'triangle', 0.14, 1180);
    noiseBurst(0.3, 0.05, 3200);
  };
  LK.audio.shieldUp = function () {
    if (!ready()) return;
    tone(523.25, now(), 0.3, 'sine', 0.16);
    tone(783.99, now() + 0.1, 0.4, 'sine', 0.16);
  };
  LK.audio.shieldPop = function () {
    if (!ready()) return;
    noiseBurst(0.25, 0.2, 2400);
    tone(1046.5, now(), 0.3, 'triangle', 0.16, 523.25);
  };
  LK.audio.hit = function () {
    if (!ready()) return;
    noiseBurst(0.3, 0.22, 700);
    tone(330, now(), 0.55, 'square', 0.1, 82);
  };
  LK.audio.bump = function () { if (ready()) noiseBurst(0.12, 0.14, 420); };
  LK.audio.drift = function () {
    if (!ready()) return;
    var t = performance.now();
    if (t - lastDriftAt < 160) return;
    lastDriftAt = t;
    noiseBurst(0.14, 0.045, 2600);
  };
  LK.audio.lap = function () {
    if (!ready()) return;
    tone(783.99, now(), 0.18, 'triangle', 0.18);
    tone(1046.5, now() + 0.12, 0.3, 'triangle', 0.18);
  };
  LK.audio.fanfare = function () {
    if (!ready()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
      tone(freq, now() + i * 0.16, 0.55, 'triangle', 0.2);
    });
  };
  LK.audio.click = function () { if (ready()) tone(660, now(), 0.08, 'triangle', 0.12); };
  LK.audio.splat = function () {
    if (!ready()) return;
    noiseBurst(0.28, 0.2, 500);
    tone(240, now(), 0.35, 'sine', 0.14, 70);
  };
  // Little two-note chirp when the player gains a place.
  LK.audio.positionUp = function () {
    if (!ready()) return;
    tone(783.99, now(), 0.12, 'triangle', 0.13);
    tone(1174.66, now() + 0.08, 0.18, 'triangle', 0.13);
  };
  // Slipstream burst: a rising whoosh as the tow lets go.
  LK.audio.slipstream = function () {
    if (!ready()) return;
    noiseBurst(0.45, 0.13, 2600);
    tone(440, now(), 0.4, 'sine', 0.1, 990);
  };
  // Perfect rocket start: bright arpeggio over the GO beep.
  LK.audio.perfectStart = function () {
    if (!ready()) return;
    [659.25, 880, 1318.5].forEach(function (freq, i) {
      tone(freq, now() + i * 0.07, 0.32, 'triangle', 0.17);
    });
    noiseBurst(0.35, 0.08, 2000);
  };
  // Drift combo: the chirp climbs a scale step per chain link,
  // so a ×4 sounds like the run it is.
  LK.audio.combo = function (links) {
    if (!ready()) return;
    var base = SCALE[Math.min(SCALE.length - 1, 2 + links)];
    tone(base, now(), 0.16, 'triangle', 0.17);
    tone(base * 1.5, now() + 0.07, 0.24, 'triangle', 0.17);
    noiseBurst(0.3, 0.07, 2200);
  };
  // Golden Lantern lit: a little festival fanfare of its own.
  LK.audio.star = function () {
    if (!ready()) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (freq, i) {
      tone(freq, now() + i * 0.08, 0.42, 'triangle', 0.17);
    });
    noiseBurst(0.5, 0.06, 4200);
  };
  // Firecracker fuse: a rising sizzle that sells the danger ring.
  LK.audio.fuse = function () {
    if (!ready()) return;
    noiseBurst(0.7, 0.07, 5200);
    tone(1560, now(), 0.6, 'sine', 0.035, 2340);
  };
  // The bang itself: a low thump under a crackle of pops.
  LK.audio.cracker = function () {
    if (!ready()) return;
    noiseBurst(0.5, 0.26, 650);
    tone(150, now(), 0.45, 'sine', 0.22, 45);
    [0.05, 0.13, 0.22].forEach(function (delay) {
      setTimeout(function () { noiseBurst(0.12, 0.14, 2800); }, delay * 1000);
    });
  };
  // Sector split: green sectors chirp up, red ones dip down.
  LK.audio.sector = function (faster) {
    if (!ready()) return;
    tone(faster ? 1046.5 : 587.33, now(), 0.14, 'triangle', 0.12);
    tone(faster ? 1568 : 440, now() + 0.08, 0.2, 'triangle', 0.12);
  };
  // Lantern boost pad: a bright two-step chime over a whoosh,
  // distinct from the chili's sawtooth so your ears know which
  // boost just lit.
  LK.audio.pad = function () {
    if (!ready()) return;
    tone(1046.5, now(), 0.16, 'triangle', 0.16);
    tone(1568, now() + 0.07, 0.24, 'triangle', 0.16);
    noiseBurst(0.35, 0.09, 2400);
  };
  // Over-revved launch: tyres squealing in place.
  LK.audio.overRev = function () {
    if (!ready()) return;
    noiseBurst(0.55, 0.16, 3400);
    tone(980, now(), 0.5, 'sawtooth', 0.05, 620);
  };
})();
