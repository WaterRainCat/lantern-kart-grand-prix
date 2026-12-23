// karts.js — the eight karts: player handling, rival AI, drift,
// spins, collisions, laps and live ranking. Velocity is kept as a
// vector split into forward and sideways parts; grip bleeds the
// sideways part away, and drifting lowers grip so the kart slides
// with intent and charges a boost while it does.
(function () {
  'use strict';
  var LK = window.LK;

  // Grid order: rivals fill the front rows, the player starts 5th so
  // there is a field to chase and items matter from lap one.
  var GRID_ORDER = [1, 2, 3, 4, 0, 5, 6, 7];

  LK.createKarts = function (G) {
    // Time Trial is solo: just you, the ghost and the clock,
    // from pole slot so the empty grid reads as a time attack.
    var grid = G.raceMode === 'trial' ? [0] : GRID_ORDER;
    return grid.map(function (racerIndex, slotIndex) {
      var racer = LK.RACERS[racerIndex];
      var slot = G.track.gridSlots[slotIndex];
      var row = Math.floor(slotIndex / 2), col = slotIndex % 2;
      var startAlong = -64 - row * 82 - col * 34;
      var colours = racerIndex === 0 ? LK.PLAYER_COLOURS[G.colourIndex] : racer;
      return {
        racerIndex: racerIndex,
        name: racer.name,
        trait: racer.trait || '',
        isPlayer: racerIndex === 0,
        golden: !!colours.locked, // the earned golden kart sparkles
        body: colours.body, trim: colours.trim, helmet: colours.helmet,
        x: slot.x, y: slot.y, angle: slot.angle,
        vx: 0, vy: 0, speed: 0, steerVisual: 0,
        sampleHint: LK.nearestOnTrack(G.track, slot.x, slot.y).index,
        prevAlong: ((startAlong % G.track.length) + G.track.length) % G.track.length,
        progress: startAlong,
        lap: 1, lapStart: 0, lastLap: null, bestLap: null,
        lapTimes: [], // every completed lap, for the race report
        position: slotIndex + 1,
        item: null, itemFlash: 0, shield: false, shieldPop: 0,
        boostTime: 0, boostPower: 0,
        spinTime: 0, spinAngle: 0,
        slideTime: 0, slickCooldown: 0,
        drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
        combo: 0, comboTimer: 0, starTime: 0, starGrace: 0,
        slipCharge: 0, slipCooldown: 0, drafting: false,
        surface: 'asphalt', prevSurface: 'asphalt',
        finished: false, finishTime: null, resetCount: 0,
        bumpCooldown: 0, exhaustTimer: 0,
        speech: '', speechTime: 0, speechCooldown: 0,
        ai: {
          skill: racer.skill,
          // Personality (config.js): style numbers, never pace.
          // Miso drifts at every bend, Plum always takes the
          // dirt, Basil guards the line, Yuki sits on items.
          lineAmp: racer.lineAmp == null ? 38 : racer.lineAmp,
          driftEager: racer.drift == null ? 0.5 : racer.drift,
          itemPatience: racer.items == null ? 1 : racer.items,
          guard: racer.guard == null ? 34 : racer.guard,
          offsetPhase: G.rng() * Math.PI * 2,
          offsetFreq: 0.25 + G.rng() * 0.3,
          reaction: 0.15 + G.rng() * 0.45,
          itemDelay: 0,
          shortcutFan: G.rng() < (racer.shortcut == null ? 0.45 : racer.shortcut),
          wobble: (G.rng() - 0.5) * 2 * (racer.wobble == null ? 0.01 : racer.wobble),
          progressMark: -9999,
          stuckTimer: 0
        }
      };
    });
  };

  // Rival speech bubbles (config.js QUIPS): one short line over
  // the kart on a pass, a hit or the finish. Throttled twice —
  // per kart, and one bubble at a time across the field — so a
  // busy pack never turns into a chat room. The global throttle
  // outlasts the bubble itself (2.3 s vs 2.2 s shown) and no
  // kind is exempt, finish included, so two bubbles can never
  // overlap. Returns whether the line was actually shown.
  LK.say = function (G, kart, kind) {
    if (!kart || kart.isPlayer || G.raceMode === 'trial') return false;
    var lines = LK.QUIPS[kart.racerIndex] && LK.QUIPS[kart.racerIndex][kind];
    if (!lines || !lines.length) return false;
    if (kart.speechTime > 0 || kart.speechCooldown > 0) return false;
    if ((G.speechGlobal || 0) > 0) return false;
    kart.speech = lines[Math.floor(G.rng() * lines.length)];
    kart.speechTime = 2.2;
    kart.speechCooldown = 8;
    G.speechGlobal = 2.3;
    return true;
  };

  // A hit spins the kart exactly one full turn, then control returns.
  LK.spinKart = function (G, kart) {
    kart.spinTime = LK.KART.spinTime;
    kart.spinAngle = 0;
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.driftTier = 0;
    kart.combo = 0;
    kart.comboTimer = 0;
    kart.boostTime = 0;
    if (kart.isPlayer && G.raceStats) G.raceStats.spins++;
    LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 16, 150);
    LK.say(G, kart, 'hit');
  };

  LK.kartAhead = function (G, kart) {
    var best = null;
    G.karts.forEach(function (other) {
      if (other === kart || other.finished) return;
      if (other.progress > kart.progress && (!best || other.progress < best.progress)) best = other;
    });
    return best;
  };

  function kartBehind(G, kart) {
    var best = null;
    G.karts.forEach(function (other) {
      if (other === kart || other.finished) return;
      if (other.progress < kart.progress && (!best || other.progress > best.progress)) best = other;
    });
    return best;
  }

  // How sharply the road bends over the next stretch, for AI braking.
  function curvatureAhead(track, along, span) {
    var a = LK.pointAt(track, along, 0).angle;
    var b = LK.pointAt(track, along + span, 0).angle;
    return Math.abs(LK.angleDelta(a, b));
  }

  function aiControls(G, kart, dt) {
    var ai = kart.ai;
    // Steer by where the kart physically is (the sampler's along),
    // not by credited progress: after a rejected corner-cut jump
    // the two diverge, and aiming from progress puts the target
    // behind the kart, which then circles until the stuck-reset.
    var along = kart.prevAlong;
    // Personality shows in the line itself: Sora threads the
    // centreline, Yuki wanders wide, Plum hunts the edges.
    var offset = Math.sin(G.raceTime * ai.offsetFreq + ai.offsetPhase) * ai.lineAmp;
    // Step aside for a kart directly ahead instead of ramming it;
    // guardians and chargers step wider, rookies barely move.
    var ahead = LK.kartAhead(G, kart);
    if (ahead && ahead.progress - kart.progress < 90) {
      offset += (kart.x < ahead.x ? -ai.guard : ai.guard);
    }

    var target;
    var sc = G.track.shortcut;
    var onShortcut = false;
    if (sc && ai.shortcutFan && along > sc.fromAlong - 320 && along < sc.toAlong - 40) {
      // Aim down the dirt chord through gate points: an entry gate
      // inside the mouth, a lookahead sample mid-chord, and an exit
      // gate past the rejoin so the kart never aims back at itself.
      var bestI = 0, bestD2 = Infinity;
      sc.samples.forEach(function (s, i) {
        var dx = kart.x - s.x, dy = kart.y - s.y, d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestI = i; }
      });
      var bestD = Math.sqrt(bestD2);
      // Missed the mouth and already deep into the paved hairpin:
      // stay paved this lap instead of cutting grass back to dirt.
      var missedMouth = kart.surface !== 'dirt' &&
        along > sc.fromAlong + 260 && bestD > 115;
      if (!missedMouth) {
        if (bestI >= sc.samples.length - 10) {
          target = LK.pointAt(G.track, sc.toAlong + 180, 0);
        } else if (kart.surface !== 'dirt' && bestI < 8) {
          var gate = sc.samples[Math.min(sc.samples.length - 1, 11)];
          target = { x: gate.x, y: gate.y };
        } else {
          var aim = sc.samples[Math.min(sc.samples.length - 1, bestI + 14)];
          target = { x: aim.x, y: aim.y };
        }
        onShortcut = kart.surface === 'dirt';
      }
    }
    if (!target) {
      // On grass, aim back at the centreline close ahead instead of
      // chasing a far racing-line point across the infield.
      var recovering = kart.surface === 'grass';
      var lookahead = recovering ? 95 : 130 + Math.max(0, kart.speed) * 0.42;
      target = LK.pointAt(G.track, along + lookahead, recovering ? 0 : offset);
    }
    var want = Math.atan2(target.y - kart.y, target.x - kart.x) + ai.wobble;
    var headingError = Math.abs(LK.angleDelta(kart.angle, want));
    var steer = LK.clamp(LK.angleDelta(kart.angle, want) * 2.4, -1, 1);

    // Rubber-banding keeps the pack honest but beatable: rivals far
    // behind the player gain a little, runaway leaders ease off.
    // The title-screen difficulty widens or narrows that pull and
    // scales rival pace; Festival is the original balance.
    var diff = LK.DIFFICULTIES[G.difficultyIndex == null ? 1 : G.difficultyIndex] ||
      LK.DIFFICULTIES[1];
    ai.diff = diff;
    var player = G.karts.find(function (k) { return k.isPlayer; });
    var gap = player.progress - kart.progress;
    var rubber = LK.clamp(1 + gap / 3900, diff.rubberLo, diff.rubberHi);
    ai.rubber = rubber;
    var bend = curvatureAhead(G.track, along + 60, 240);
    var curveFactor = LK.clamp(1.2 - bend * 0.34, 0.58, 1.03);
    var targetSpeed = LK.KART.maxSpeed * 1.03 * ai.skill * diff.skillMul * rubber * curveFactor;
    if (onShortcut) targetSpeed = Math.min(targetSpeed, LK.KART.dirtMaxSpeed * 1.02);
    // Bad heading (shortcut gate, a spin, a bump onto the grass):
    // lift off until the nose points at the target. Turning radius
    // shrinks with speed, so slowing is what stops the circling
    // that used to end in a stuck-reset.
    if (headingError > 0.6) {
      targetSpeed *= LK.clamp(1.26 - headingError * 0.5, 0.34, 1);
    }
    if (kart.surface === 'grass') targetSpeed = Math.min(targetSpeed, LK.KART.grassMaxSpeed + 30);

    var controls = {
      steer: steer,
      gas: kart.speed < targetSpeed,
      brake: kart.speed > targetSpeed + 46,
      // Drift eagerness is personality: Miso throws the kart
      // sideways early and often, Sora and Yuki keep it tidy.
      drift: Math.abs(steer) > 0.92 - ai.driftEager * 0.28 &&
        kart.speed > 300 - ai.driftEager * 70 && bend > 0.72 - ai.driftEager * 0.34
    };

    // Item brain: shield at once, plane when someone is in range,
    // bubble when chased, chili on a straight.
    if (kart.item) {
      ai.itemDelay -= dt;
      var behind = kartBehind(G, kart);
      var use = false;
      if (kart.item === 'shield') use = true;
      else if (kart.item === 'plane') use = ahead && ahead.progress - kart.progress < 850;
      else if (kart.item === 'bubble' || kart.item === 'slick') use = (behind && kart.progress - behind.progress < 260) || ai.itemDelay < -3;
      else if (kart.item === 'chili') use = bend < 0.35 || ai.itemDelay < -2;
      // Golden Lantern: light it when there is someone to hunt
      // down, or on a straight where the glow is pure pace.
      else if (kart.item === 'star') use = (ahead && ahead.progress - kart.progress < 700) || bend < 0.3;
      // Firecracker: lob it when a rival is close enough ahead
      // to still be in the ring when the fuse burns down, or
      // when the pack is bunched right behind.
      else if (kart.item === 'cracker') {
        use = (ahead && ahead.progress - kart.progress > 90 &&
               ahead.progress - kart.progress < 430) ||
              (behind && kart.progress - behind.progress < 150) || ai.itemDelay < -3;
      }
      if (use && ai.itemDelay <= 0) {
        LK.useItem(G, kart);
        ai.itemDelay = (1 + G.rng() * 2) * ai.itemPatience;
      }
    } else {
      // Item patience is personality too: Pudding the Trickster
      // fires almost at once, Yuki the Rookie forgets the slot.
      ai.itemDelay = (0.8 + G.rng() * 2.2) * ai.itemPatience;
    }
    return controls;
  }

  function driveKart(G, kart, controls, dt) {
    var K = LK.KART;
    var cos = Math.cos(kart.angle), sin = Math.sin(kart.angle);
    var forward = kart.vx * cos + kart.vy * sin;
    var sideways = -kart.vx * sin + kart.vy * cos;
    kart.speed = forward;

    if (kart.spinTime > 0) {
      // Exactly one full turn over the spin, easing out at the end.
      var before = 1 - kart.spinTime / K.spinTime;
      kart.spinTime = Math.max(0, kart.spinTime - dt);
      var after = 1 - kart.spinTime / K.spinTime;
      var ease = function (t) { return 1 - Math.pow(1 - t, 2); };
      kart.spinAngle = Math.PI * 2 * ease(after);
      kart.angle += Math.PI * 2 * (ease(after) - ease(before));
      forward = Math.max(0, forward - 420 * dt);
      sideways *= Math.exp(-4 * dt);
    } else {
      var speedFactor = LK.clamp(Math.abs(forward) / 150, 0, 1);
      var reverseSign = forward < -8 ? -1 : 1;

      // Ink slide: grip and steering authority collapse for a beat.
      // The kart keeps its momentum and slides wide — recoverable,
      // but the racing line is gone until the tyres bite again.
      var sliding = kart.slideTime > 0;
      if (sliding && G.rng() < 0.7) {
        LK.spawnSmoke(G, kart.x - cos * 18, kart.y - sin * 18, 'rgba(58,43,92,0.75)');
      }

      // Drift: hold Shift while steering at speed. Charge builds in
      // tiers (white, blue, orange smoke); releasing fires the boost.
      var wantDrift = !sliding && controls.drift && Math.abs(controls.steer) > 0.25 && forward > 185;
      if (wantDrift && !kart.drifting) {
        kart.drifting = true;
        kart.driftDir = controls.steer > 0 ? 1 : -1;
        kart.driftCharge = 0;
      }
      if (kart.drifting) {
        if (!controls.drift || forward < 130) {
          if (kart.driftTier > 0) {
            // Tier table (time, power): 1 blue, 2 orange, 3 the
            // rainbow MAX tier for a long held drift. Power grows
            // gently so tier 3 rewards nerve without breaking away.
            var tiers = [[0, 0], [0.95, 1.0], [1.4, 1.28], [1.85, 1.36]];
            // Same no-downgrade rule as the chili: releasing a low
            // tier while a stronger boost still burns keeps the
            // stronger power; stale power from an expired boost
            // does not count.
            kart.boostPower = Math.max(kart.boostTime > 0 ? kart.boostPower : 0,
              tiers[kart.driftTier][1]);
            kart.boostTime = Math.max(kart.boostTime, tiers[kart.driftTier][0]);
            // Drift combo: another boost released inside the
            // window extends the chain and stretches this boost
            // a little. The window restarts on every link, so a
            // twisty circuit can keep a combo alive all lap —
            // one spin or one lazy straight and it is gone.
            kart.combo = kart.comboTimer > 0 ? (kart.combo || 0) + 1 : 1;
            kart.comboTimer = K.comboWindow;
            if (kart.combo > 1) {
              kart.boostTime += Math.min(K.comboBonusCap,
                K.comboBonusPerLink * (kart.combo - 1));
              LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 10 + kart.combo * 4, 190);
            }
            if (kart.isPlayer && G.raceStats) {
              G.raceStats.driftBoosts++;
              G.raceStats.maxCombo = Math.max(G.raceStats.maxCombo || 0, kart.combo);
              if (kart.combo >= 2) {
                G.banner = 'Drift combo ×' + kart.combo + '!';
                G.bannerTime = Math.max(G.bannerTime || 0, 1.1);
              }
            }
            LK.spawnBurst(G, kart.x, kart.y,
              kart.driftTier > 2 ? '#ff9ecf' : kart.driftTier > 1 ? '#ff8a3d' : '#7fd8ff', 16, 150);
            if (kart.isPlayer) {
              if (kart.combo >= 2 && LK.audio.combo) LK.audio.combo(kart.combo);
              else LK.audio.boost();
            }
          }
          kart.drifting = false;
          kart.driftCharge = 0;
          kart.driftTier = 0;
        } else {
          kart.driftCharge += dt;
          var tierBefore = kart.driftTier;
          kart.driftTier = kart.driftCharge >= K.driftChargeTime * 3 ? 3
            : kart.driftCharge >= K.driftChargeTime * 2 ? 2
            : (kart.driftCharge >= K.driftChargeTime ? 1 : 0);
          if (kart.isPlayer && tierBefore < 1 && kart.driftTier >= 1 && LK.coachTip) {
            LK.coachTip(G, 'drift',
              '🏮 Coach: release Shift to fire the drift boost — hold longer for MAX!');
          }
          var driftSteer = kart.driftDir * (0.72 + 0.38 * controls.steer * kart.driftDir);
          kart.angle += driftSteer * K.steerRate * K.driftSteerBonus * speedFactor * dt;
          // Tier 3 smoke cycles rainbow hues so MAX reads instantly.
          var rainbow = ['rgba(255,110,160,0.9)', 'rgba(255,190,80,0.9)',
            'rgba(150,230,140,0.9)', 'rgba(120,200,255,0.9)', 'rgba(200,150,255,0.9)'];
          var smokeColour = kart.driftTier === 3
            ? rainbow[Math.floor(G.time * 9 + kart.racerIndex) % rainbow.length]
            : kart.driftTier === 2 ? 'rgba(255,150,60,0.85)'
            : kart.driftTier === 1 ? 'rgba(127,216,255,0.85)' : 'rgba(255,255,255,0.8)';
          LK.spawnSmoke(G, kart.x - cos * 22, kart.y - sin * 22, smokeColour);
          if (kart.isPlayer) LK.audio.drift();
        }
      }
      if (!kart.drifting) {
        kart.angle += controls.steer * K.steerRate * speedFactor * reverseSign * dt *
          (sliding ? 0.45 : 1);
      }
      kart.steerVisual = LK.lerp(kart.steerVisual, controls.steer, 1 - Math.exp(-10 * dt));

      // Surface caps: grass is slow, the dirt shortcut is medium,
      // asphalt is home. Boost overrides the cap while it burns.
      var cap = kart.surface === 'grass' ? K.grassMaxSpeed
        : kart.surface === 'dirt' ? K.dirtMaxSpeed : K.maxSpeed;
      if (!kart.isPlayer) {
        // Rubber-banding must reach the cap, not just the throttle
        // target, or a trailing rival can never actually catch up.
        // Difficulty scales the cap the same way it scales pace.
        var skillMul = kart.ai.diff ? kart.ai.diff.skillMul : 1;
        cap *= (kart.ai.skill * skillMul + 0.06) *
          LK.clamp(kart.ai.rubber || 1, 0.95, 1.10);
      }
      if (kart.starTime > 0) {
        // The Golden Lantern holds boost pace for its whole glow,
        // whatever else is burning — and sheds gold sparks.
        cap = Math.max(cap, K.boostSpeed * K.starPower);
        if (forward < cap) forward = Math.min(cap, forward + 560 * dt);
        if (G.rng() < 0.9) {
          LK.spawnSmoke(G, kart.x + (G.rng() - 0.5) * 52, kart.y + (G.rng() - 0.5) * 52,
            G.rng() < 0.5 ? 'rgba(255,210,63,0.95)' : 'rgba(255,240,170,0.95)');
        }
      }
      if (kart.boostTime > 0) {
        kart.boostTime = Math.max(0, kart.boostTime - dt);
        cap = Math.max(cap, K.boostSpeed * kart.boostPower);
        if (forward < cap) forward = Math.min(cap, forward + 620 * dt);
        if (G.rng() < 0.85) {
          LK.spawnSmoke(G, kart.x - cos * 30, kart.y - sin * 30,
            G.rng() < 0.5 ? 'rgba(255,120,50,0.9)' : 'rgba(255,210,63,0.9)');
        }
      }
      if (controls.gas) forward += K.accel * dt * (forward < 0 ? 2.2 : 1);
      if (controls.brake) {
        if (forward > 24) forward -= K.brakeDecel * dt;
        else forward = Math.max(-K.reverseSpeed, forward - K.accel * 0.8 * dt);
      }
      if (!controls.gas && !controls.brake) {
        forward -= Math.sign(forward) * Math.min(Math.abs(forward), K.coastDecel * dt);
      }
      if (forward > cap) forward = Math.max(cap, forward - 380 * dt);
      var grip = kart.drifting ? K.driftGrip : K.grip;
      if (sliding) grip *= 0.16;
      sideways *= Math.exp(-grip * dt);
    }

    cos = Math.cos(kart.angle); sin = Math.sin(kart.angle);
    kart.vx = cos * forward - sin * sideways;
    kart.vy = sin * forward + cos * sideways;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    kart.speed = forward;
    kart.itemFlash = Math.max(0, kart.itemFlash - dt);
    kart.shieldPop = Math.max(0, kart.shieldPop - dt);
    kart.slideTime = Math.max(0, kart.slideTime - dt);
    kart.starTime = Math.max(0, (kart.starTime || 0) - dt);
    kart.starGrace = Math.max(0, (kart.starGrace || 0) - dt);
    if (kart.comboTimer > 0) {
      kart.comboTimer = Math.max(0, kart.comboTimer - dt);
      if (kart.comboTimer <= 0) kart.combo = 0;
    }
    kart.slickCooldown = Math.max(0, kart.slickCooldown - dt);
    kart.bumpCooldown = Math.max(0, kart.bumpCooldown - dt);
    kart.speechTime = Math.max(0, (kart.speechTime || 0) - dt);
    kart.speechCooldown = Math.max(0, (kart.speechCooldown || 0) - dt);

    // Exhaust puffs while accelerating hard.
    kart.exhaustTimer -= dt;
    if (controls.gas && forward > 60 && kart.exhaustTimer <= 0) {
      kart.exhaustTimer = 0.09;
      LK.spawnSmoke(G, kart.x - cos * 28, kart.y - sin * 28, 'rgba(240,240,245,0.55)');
    }
  }

  // Track progress, laps and the finish, from the surface sampler.
  function updateProgress(G, kart) {
    var found = LK.surfaceAt(G.track, kart.x, kart.y, kart.sampleHint);
    kart.sampleHint = found.near.index;
    var prevSurface = kart.prevSurface || kart.surface;
    kart.surface = found.surface;
    var len = G.track.length;
    var delta = found.along - kart.prevAlong;
    if (delta > len / 2) delta -= len;
    if (delta < -len / 2) delta += len;
    // Cap the per-frame credit: cutting across the infield toward a
    // later stretch of road must not teleport progress forward. The
    // dirt shortcut is the one legitimate exception — its along is
    // interpolated over a paved span longer than the chord, so the
    // grass→dirt entry and dirt→asphalt exit each jump hundreds of
    // px in one frame. Being inside the dirt corridor (this frame
    // or last) is the legality gate for that jump; a grass cut to
    // a later stretch of asphalt still earns nothing.
    var inDirtCorridor = found.surface === 'dirt' || prevSurface === 'dirt';
    if ((delta >= -30 && delta <= 55) ||
        (inDirtCorridor && delta >= -650 && delta <= 650)) {
      kart.progress += delta;
    }
    kart.prevAlong = found.along;
    kart.prevSurface = found.surface;
    if (kart.isPlayer && found.surface === 'dirt' && G.raceStats) G.raceStats.shortcut = true;

    var lapNow = Math.floor(kart.progress / len) + 1;
    if (lapNow > kart.lap && !kart.finished) {
      kart.lastLap = G.raceTime - kart.lapStart;
      // The race report's lap strip reads these; capped at the
      // race length so a post-finish cruise never appends.
      if (!kart.lapTimes) kart.lapTimes = [];
      if (kart.lapTimes.length < LK.TOTAL_LAPS) kart.lapTimes.push(kart.lastLap);
      if (kart.bestLap == null || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
      kart.lapStart = G.raceTime;
      kart.lap = lapNow;
      if (kart.isPlayer) {
        // Ghost recording + sector bookkeeping live in main.js;
        // it needs the completed lap time before the next lap's
        // recording starts overwriting the trace.
        if (G.onPlayerLap) G.onPlayerLap(kart.lastLap);
        // A longer banner from the lap hook (ghost beaten)
        // outranks the plain lap call for this crossing.
        if (lapNow <= LK.TOTAL_LAPS && !(G.bannerTime > 1.9)) {
          G.banner = lapNow === LK.TOTAL_LAPS
            ? 'Final lap — festival nightfall, headlights on!'
            : 'Lap ' + lapNow + ' of ' + LK.TOTAL_LAPS;
          G.bannerTime = 1.8;
          LK.audio.lap();
        }
      }
    }
    if (!kart.finished && kart.progress >= LK.TOTAL_LAPS * len) {
      kart.finished = true;
      kart.finishTime = G.raceTime;
      LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 34, 230);
      LK.say(G, kart, 'finish');
      if (kart.isPlayer && G.onPlayerFinish) G.onPlayerFinish();
    }
  }

  function collideKarts(G) {
    var minDist = LK.KART.radius * 2;
    for (var i = 0; i < G.karts.length; i++) {
      for (var j = i + 1; j < G.karts.length; j++) {
        var a = G.karts[i], b = G.karts[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 === 0) continue;
        var d = Math.sqrt(d2);
        // Golden Lantern contact: the glowing kart spins whoever
        // it touches (a shield lantern pops instead, two glowing
        // karts just bounce). hitKart owns those rules.
        if ((a.starTime > 0) !== (b.starTime > 0)) {
          var glowing = a.starTime > 0 ? a : b;
          var victim = glowing === a ? b : a;
          var shielded = victim.shield;
          // Escape window: a victim already spinning (from any
          // hit) cannot be hit again, so without grace a glowing
          // kart parked on them would re-spin them the frame the
          // first spin ends — a double penalty with no way out.
          // Touching a spinning victim therefore (re)arms the
          // same grace a popped shield gets; it only starts
          // counting down once the spin is over and contact
          // alone no longer refreshes it.
          if (victim.spinTime > 0 && !victim.finished) {
            victim.starGrace = Math.max(victim.starGrace || 0, 1.4);
          } else if (victim.starGrace <= 0 && LK.hitKart && LK.hitKart(G, victim,
              glowing.isPlayer ? '' : 'Golden Lantern! You spun once.', glowing)) {
            victim.starGrace = 1.4;
            if (glowing.isPlayer && !shielded && G.raceStats) {
              G.raceStats.starHits = (G.raceStats.starHits || 0) + 1;
              G.banner = 'Golden touch! ' + victim.name + ' spun!';
              G.bannerTime = 1.4;
            }
            if (victim.isPlayer || glowing.isPlayer) LK.audio.bump();
          }
        }
        var push = (minDist - d) / 2;
        var nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        // Trade a little momentum along the bump axis; nobody spins
        // from a mere touch, hits are the items' job.
        var rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          var impulse = -rel * 0.55;
          a.vx -= nx * impulse; a.vy -= ny * impulse;
          b.vx += nx * impulse; b.vy += ny * impulse;
          if ((a.isPlayer || b.isPlayer) && G.karts[0].bumpCooldown <= 0) {
            LK.audio.bump();
            if (G.shakeEnabled !== false) G.shake = Math.max(G.shake || 0, 0.35);
            G.karts.forEach(function (k) { if (k.isPlayer) k.bumpCooldown = 0.25; });
          }
          LK.spawnBurst(G, (a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 5, 90);
        }
      }
    }
  }

  // Put a kart back on the centreline at its current progress, facing
  // the right way. Rivals use it automatically if they get stuck
  // circling; the player presses R.
  LK.resetKartToTrack = function (G, kart) {
    var len = G.track.length;
    var along = ((kart.progress % len) + len) % len;
    var point = LK.pointAt(G.track, along, 0);
    kart.x = point.x; kart.y = point.y; kart.angle = point.angle;
    kart.vx = Math.cos(point.angle) * 140;
    kart.vy = Math.sin(point.angle) * 140;
    kart.speed = 140;
    kart.prevAlong = along;
    kart.prevSurface = 'asphalt';
    kart.surface = 'asphalt';
    kart.resetCount = (kart.resetCount || 0) + 1;
    kart.sampleHint = LK.nearestOnTrack(G.track, kart.x, kart.y).index;
    kart.spinTime = 0;
    kart.slideTime = 0;
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.driftTier = 0;
    kart.combo = 0;
    kart.comboTimer = 0;
    kart.slipCharge = 0;
    kart.drafting = false;
    kart.ai.progressMark = kart.progress;
    kart.ai.stuckTimer = 0;
    LK.spawnBurst(G, kart.x, kart.y, '#ffffff', 14, 130);
    if (kart.isPlayer) {
      G.banner = 'Back on track!';
      G.bannerTime = 1.2;
    }
  };

  LK.updateRanking = function (G) {
    var sorted = G.karts.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach(function (kart, i) { kart.position = i + 1; });
    G.standings = sorted;
    return sorted;
  };

  // Slipstream: tuck in close behind a rival at speed and the tow
  // charges; hold it for slipChargeTime and you burst out with a
  // short boost. Geometry is strict — directly behind, similar
  // heading, not on grass — so it rewards lining up an overtake
  // rather than merely being near someone. A per-kart cooldown
  // after each burst stops draft chains from deciding the race.
  function updateSlipstream(G, kart, dt) {
    var K = LK.KART;
    kart.slipCooldown = Math.max(0, (kart.slipCooldown || 0) - dt);
    var towing = false;
    if (kart.slipCooldown <= 0 && kart.spinTime <= 0 && !kart.finished &&
        kart.speed > 210 && kart.surface !== 'grass') {
      var cos = Math.cos(kart.angle), sin = Math.sin(kart.angle);
      for (var i = 0; i < G.karts.length; i++) {
        var other = G.karts[i];
        if (other === kart || other.finished) continue;
        var dx = other.x - kart.x, dy = other.y - kart.y;
        var dist = Math.hypot(dx, dy);
        if (dist < 52 || dist > K.slipRange) continue;
        // Rival must be ahead of the nose and roughly in line.
        var aheadDot = (dx * cos + dy * sin) / dist;
        var sideDot = Math.abs(-dx * sin + dy * cos);
        if (aheadDot > 0.86 && sideDot < 46 &&
            Math.abs(LK.angleDelta(kart.angle, other.angle)) < 0.7) {
          towing = true;
          break;
        }
      }
    }
    if (towing && !kart.drafting && kart.isPlayer && LK.coachTip) {
      LK.coachTip(G, 'slipstream',
        '🏮 Coach: you are in the tow — hold the line, then burst past!');
    }
    kart.drafting = towing;
    if (!towing) {
      kart.slipCharge = Math.max(0, (kart.slipCharge || 0) - dt * 1.6);
      return;
    }
    kart.slipCharge = (kart.slipCharge || 0) + dt;
    // Wind streaks streaming past the kart while the tow builds.
    if (G.rng() < 0.8) {
      LK.spawnSmoke(G,
        kart.x + Math.cos(kart.angle) * 30 + (G.rng() - 0.5) * 44,
        kart.y + Math.sin(kart.angle) * 30 + (G.rng() - 0.5) * 44,
        'rgba(190,235,255,0.85)');
    }
    if (kart.slipCharge >= K.slipChargeTime) {
      kart.slipCharge = 0;
      kart.slipCooldown = K.slipCooldown;
      kart.drafting = false;
      // Same no-downgrade rule as the chili / drift release: a
      // stronger boost still burning keeps its power, but stale
      // power from an expired boost (e.g. a MAX drift) must not
      // resurrect. Power first, then time — gating on boostTime
      // only works before the new boost time is written.
      kart.boostPower = Math.max(kart.boostTime > 0 ? kart.boostPower : 0,
        K.slipBoostPower);
      kart.boostTime = Math.max(kart.boostTime, K.slipBoostTime);
      LK.spawnBurst(G, kart.x, kart.y, '#bfefff', 18, 170);
      if (kart.isPlayer) {
        if (G.raceStats) G.raceStats.slipstreams = (G.raceStats.slipstreams || 0) + 1;
        G.banner = 'Slipstream burst!';
        G.bannerTime = Math.max(G.bannerTime, 1.1);
        LK.audio.slipstream();
      }
    }
  }

  LK.updateKarts = function (G, dt, playerControls) {
    G.speechGlobal = Math.max(0, (G.speechGlobal || 0) - dt);
    G.karts.forEach(function (kart) {
      var controls;
      if (kart.isPlayer) {
        controls = playerControls;
      } else if (G.raceTime < kart.ai.reaction && !kart.finished) {
        controls = { steer: 0, gas: false, brake: false, drift: false };
      } else {
        controls = aiControls(G, kart, dt);
        if (kart.finished) controls.gas = kart.speed < 150;
      }
      driveKart(G, kart, controls, dt);
      updateProgress(G, kart);
      updateSlipstream(G, kart, dt);
      if (!kart.isPlayer && !kart.finished) {
        if (kart.progress > kart.ai.progressMark + 40) {
          kart.ai.progressMark = kart.progress;
          kart.ai.stuckTimer = 0;
        } else if (kart.spinTime > 0) {
          // Being spun by an item is not being stuck; two hits in
          // a row used to trip the reset while recovering fine.
          kart.ai.stuckTimer = 0;
          kart.ai.progressMark = kart.progress;
        } else {
          kart.ai.stuckTimer += dt;
          if (kart.ai.stuckTimer > 3.5) LK.resetKartToTrack(G, kart);
        }
      }
    });
    collideKarts(G);
    LK.updateRanking(G);
  };
})();
