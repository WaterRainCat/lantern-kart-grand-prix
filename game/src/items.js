// items.js — festival items: boxes, the draw table, and every effect.
// Boost Chili (flame boost), Bubble Trap (dropped spinner), Paper
// Plane (homing hit on the kart ahead), Shield Lantern (eats one
// hit), Ink Slick (a lingering puddle that steals all grip), the
// Golden Lantern (brief invincible glow that spins on touch) and
// the Firecracker (tossed ahead; its bang spins the whole ring).
// The draw table tilts by position, so items make comebacks:
// leaders mostly draw defence, trailing racers draw speed and planes.
(function () {
  'use strict';
  var LK = window.LK;

  LK.resetItems = function (G) {
    // Time Trial runs clean: no item boxes, so a medal time is
    // pure driving — drift boosts, the line and the shortcut.
    G.boxes = G.raceMode === 'trial' ? [] : G.track.itemSpots.map(function (spot, i) {
      return { x: spot.x, y: spot.y, active: true, timer: 0, phase: i * 0.7 };
    });
    // Lantern boost pads, live state per race: a flash timer
    // for the chevrons and a per-kart recharge map, so one
    // kart lighting a pad never denies it to the pack behind.
    // Trial runs clean without them (medal targets are tuned
    // for pure driving), exactly like the item boxes above.
    G.pads = G.raceMode === 'trial' ? [] : (G.track.boostPads || []).map(function (pad, i) {
      return { x: pad.x, y: pad.y, angle: pad.angle, phase: i * 1.3,
        flash: 0, recharge: {} };
    });
    G.traps = [];
    G.planes = [];
    G.crackers = [];
    G.particles = [];
  };

  // Position-tilted weights: 1st place defends, 8th place attacks.
  function drawWeights(position) {
    var t = (position - 1) / (LK.RACER_COUNT - 1); // 0 leader, 1 last
    return {
      chili: 14 + 30 * t,
      bubble: 26 - 10 * t,
      plane: 6 + 30 * t,
      shield: 30 - 14 * t,
      slick: 18 - 6 * t,
      // The Golden Lantern is the comeback jackpot: almost never
      // for the leader, a real hope from the back of the field.
      star: 2 + 15 * t,
      // Firecracker: a pack weapon, so it favours the middle
      // and back where rivals are actually bunched in the ring.
      cracker: 8 + 16 * t
    };
  }

  LK.grantItem = function (G, kart) {
    var weights = drawWeights(kart.position || 4);
    var total = 0, key;
    for (key in weights) total += weights[key];
    var roll = G.rng() * total;
    for (var i = 0; i < LK.ITEM_KEYS.length; i++) {
      key = LK.ITEM_KEYS[i];
      roll -= weights[key];
      if (roll <= 0) break;
    }
    kart.item = key;
    kart.itemFlash = 0.9;
    if (kart.isPlayer) {
      LK.audio.itemGet();
      if (LK.coachTip) LK.coachTip(G, 'item',
        '🏮 Coach: Space fires your ' + LK.ITEMS[key].label +
        ' — save it for a rival, a bend, or a straight!');
    }
    LK.spawnBurst(G, kart.x, kart.y, LK.ITEMS[key].colour, 14, 130);
    return key;
  };

  // Apply one hit: a shield lantern pops and saves you, otherwise you
  // spin exactly once (karts.js owns the spin itself).
  LK.hitKart = function (G, kart, sourceLabel, owner) {
    if (kart.spinTime > 0 || kart.finished) return false;
    if (kart.starTime > 0) {
      // Glowing karts shrug hits off entirely — the plane or
      // bubble is spent, the lantern keeps burning.
      LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 14, 160);
      if (kart.isPlayer) { G.banner = 'Golden Lantern shrugs it off!'; G.bannerTime = 1.2; }
      return true;
    }
    if (kart.shield) {
      kart.shield = false;
      kart.shieldPop = 0.5;
      LK.spawnBurst(G, kart.x, kart.y, '#ffc857', 22, 190);
      if (kart.isPlayer) { LK.audio.shieldPop(); G.banner = 'Shield lantern saved you!'; G.bannerTime = 1.6; }
      return true;
    }
    LK.spinKart(G, kart);
    if (owner && owner.isPlayer && !kart.isPlayer && G.raceStats) G.raceStats.hitsCaused++;
    if (kart.isPlayer) {
      LK.audio.hit();
      if (G.shakeEnabled !== false) G.shake = Math.max(G.shake || 0, 0.7);
      G.banner = sourceLabel || 'You spun out!';
      G.bannerTime = 1.6;
    }
    return true;
  };

  // Ink does not spin you — it steals grip for a beat, so the kart
  // slides wide and steering goes vague. A shield lantern still
  // eats it. The puddle stays briefly for one more kart, then dries.
  LK.applySlick = function (G, kart, owner) {
    if (kart.spinTime > 0 || kart.finished || kart.slideTime > 0) return false;
    if (kart.starTime > 0) {
      kart.slickCooldown = 2.5; // glides over the ink, grip intact
      LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 12, 140);
      return true;
    }
    if (kart.shield) {
      kart.shield = false;
      kart.shieldPop = 0.5;
      kart.slickCooldown = 2.5;
      LK.spawnBurst(G, kart.x, kart.y, '#ffc857', 22, 190);
      if (kart.isPlayer) { LK.audio.shieldPop(); G.banner = 'Shield lantern ate the ink!'; G.bannerTime = 1.6; }
      return true;
    }
    kart.slideTime = 1.4;
    kart.slickCooldown = 3.2;
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.driftTier = 0;
    LK.spawnBurst(G, kart.x, kart.y, '#3a2b5c', 20, 170);
    if (owner && owner.isPlayer && !kart.isPlayer && G.raceStats) {
      G.raceStats.hitsCaused++;
      G.raceStats.inkHits++;
    }
    if (kart.isPlayer) {
      LK.audio.splat();
      G.banner = 'Ink slick! No grip!';
      G.bannerTime = 1.6;
    } else if (LK.say) {
      LK.say(G, kart, 'hit');
    }
    return true;
  };

  LK.useItem = function (G, kart) {
    if (!kart.item || kart.spinTime > 0 || kart.finished) return false;
    var key = kart.item;
    kart.item = null;
    if (kart.isPlayer && G.raceStats) {
      G.raceStats.itemsUsed = (G.raceStats.itemsUsed || 0) + 1;
    }
    if (key === 'chili') {
      // Never downgrade a stronger boost already burning (drift
      // tier 2/3): the chili extends the time and keeps the higher
      // power. An expired boost's stale power does not count.
      kart.boostPower = Math.max(kart.boostTime > 0 ? kart.boostPower : 0, 1);
      kart.boostTime = Math.max(kart.boostTime, 1.6);
      LK.spawnBurst(G, kart.x, kart.y, '#ff5a3c', 18, 160);
      if (kart.isPlayer) LK.audio.boost();
    } else if (key === 'bubble' || key === 'slick') {
      var back = 44;
      G.traps.push({
        kind: key,
        x: kart.x - Math.cos(kart.angle) * back,
        y: kart.y - Math.sin(kart.angle) * back,
        owner: kart, age: 0, phase: G.rng() * 6, hits: 0
      });
      if (kart.isPlayer) LK.audio.drop();
    } else if (key === 'plane') {
      var target = LK.kartAhead(G, kart);
      G.planes.push({
        x: kart.x + Math.cos(kart.angle) * 34,
        y: kart.y + Math.sin(kart.angle) * 34,
        angle: kart.angle, speed: 520, owner: kart, target: target, life: 6
      });
      if (kart.isPlayer) LK.audio.plane();
    } else if (key === 'shield') {
      kart.shield = true;
      if (kart.isPlayer) LK.audio.shieldUp();
    } else if (key === 'star') {
      kart.starTime = LK.KART.starTime;
      kart.slideTime = 0; // lighting it also shakes off any ink
      LK.spawnBurst(G, kart.x, kart.y, '#ffd23f', 34, 240);
      LK.spawnBurst(G, kart.x, kart.y, '#fff0aa', 20, 170);
      if (kart.isPlayer) {
        G.banner = '★ GOLDEN LANTERN! ★';
        G.bannerTime = 1.4;
        if (LK.audio.star) LK.audio.star();
      }
    } else if (key === 'cracker') {
      // Tossed ahead with the kart's own momentum: it skids to
      // a stop in the racing line and the fuse does the rest.
      // The pink ring always shows the full blast radius (the
      // inner gold ring counts the fuse down), so everyone in
      // the pink gets a fair chance to brake or steer clear.
      G.crackers = G.crackers || [];
      G.crackers.push({
        x: kart.x + Math.cos(kart.angle) * 40,
        y: kart.y + Math.sin(kart.angle) * 40,
        vx: kart.vx + Math.cos(kart.angle) * LK.KART.crackerThrow,
        vy: kart.vy + Math.sin(kart.angle) * LK.KART.crackerThrow,
        angle: kart.angle, fuse: LK.KART.crackerFuse,
        owner: kart, phase: G.rng() * 6
      });
      if (kart.isPlayer) {
        G.banner = 'Firecracker lit — clear the ring!';
        G.bannerTime = 1.2;
        if (LK.audio.fuse) LK.audio.fuse();
      }
    }
    return true;
  };

  LK.spawnBurst = function (G, x, y, colour, count, speed) {
    for (var i = 0; i < count; i++) {
      var a = G.rng() * Math.PI * 2;
      var v = speed * (0.35 + G.rng() * 0.85);
      G.particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0, maxLife: 0.45 + G.rng() * 0.55,
        size: 3 + G.rng() * 5, colour: colour
      });
    }
  };

  LK.spawnSmoke = function (G, x, y, colour) {
    G.particles.push({
      x: x + (G.rng() - 0.5) * 14, y: y + (G.rng() - 0.5) * 14,
      vx: (G.rng() - 0.5) * 40, vy: (G.rng() - 0.5) * 40,
      life: 0, maxLife: 0.7 + G.rng() * 0.5,
      size: 7 + G.rng() * 8, colour: colour, smoke: true
    });
  };

  LK.updateItems = function (G, dt) {
    // Lantern boost pads: drive over the chevrons facing the
    // way the road runs for a short boost. The trigger is the
    // same oriented rectangle the renderer paints, heading
    // must roughly match the road (no wrong-way boosts), and
    // each kart recharges independently — the leader lighting
    // a pad never denies it to the pack. Same no-downgrade
    // rule as the chili: a stronger boost still burning keeps
    // its power, the pad only stretches the time.
    (G.pads || []).forEach(function (pad) {
      pad.flash = Math.max(0, (pad.flash || 0) - dt);
      var cos = Math.cos(pad.angle), sin = Math.sin(pad.angle);
      G.karts.forEach(function (kart) {
        // The recharge clock always runs — spinning or having
        // finished must not stretch it past padRecharge.
        var wait = pad.recharge[kart.racerIndex] || 0;
        if (wait > 0) {
          wait = Math.max(0, wait - dt);
          pad.recharge[kart.racerIndex] = wait;
          if (wait > 0) return;
        }
        if (kart.finished || kart.spinTime > 0) return;
        if (kart.speed < 80 || kart.surface !== 'asphalt') return;
        if (Math.abs(LK.angleDelta(kart.angle, pad.angle)) > 1.0) return;
        var dx = kart.x - pad.x, dy = kart.y - pad.y;
        var along = dx * cos + dy * sin;
        var lateral = -dx * sin + dy * cos;
        if (Math.abs(along) > LK.KART.padHalfLength ||
            Math.abs(lateral) > LK.KART.padHalfWidth) return;
        pad.recharge[kart.racerIndex] = LK.KART.padRecharge;
        pad.flash = 0.55;
        kart.boostPower = Math.max(kart.boostTime > 0 ? kart.boostPower : 0,
          LK.KART.padBoostPower);
        kart.boostTime = Math.max(kart.boostTime, LK.KART.padBoostTime);
        LK.spawnBurst(G, pad.x, pad.y, '#ffd23f', 16, 170);
        LK.spawnBurst(G, kart.x, kart.y, '#7fd8ff', 10, 130);
        if (kart.isPlayer) {
          if (G.raceStats) G.raceStats.pads = (G.raceStats.pads || 0) + 1;
          if (LK.audio.pad) LK.audio.pad();
          if (LK.coachTip) LK.coachTip(G, 'pad',
            '🏮 Coach: lantern pad! Line up the gold chevrons for a boost.');
        }
      });
    });

    // Boxes: pickup for any kart without an item, then respawn.
    G.boxes.forEach(function (box) {
      if (!box.active) {
        box.timer -= dt;
        if (box.timer <= 0) box.active = true;
        return;
      }
      for (var i = 0; i < G.karts.length; i++) {
        var kart = G.karts[i];
        if (kart.item || kart.finished) continue;
        var dx = kart.x - box.x, dy = kart.y - box.y;
        if (dx * dx + dy * dy < LK.KART.itemBoxRadius * LK.KART.itemBoxRadius) {
          box.active = false;
          box.timer = LK.KART.itemBoxRespawn;
          LK.grantItem(G, kart);
          break;
        }
      }
    });

    // Traps arm after a beat and never bite their owner early.
    // A bubble pops on its victim; an ink slick is a brief hazard,
    // not a roadblock: it dries after 5 s and is spent once it has
    // caught two karts (a shield eating it counts), so one puddle
    // cannot slide half the field lap after lap. The first victim
    // splashes it thin, so it needs 2.2 s to settle before it can
    // catch anyone else — the kart right behind gets through.
    // Each kart also gets a cooldown against chain-slides.
    G.traps = G.traps.filter(function (trap) {
      trap.age += dt;
      if (trap.age < 0.7) return true;
      var slick = trap.kind === 'slick';
      var radius = slick ? 30 : 34;
      if (slick && trap.age < (trap.armAt || 0)) return trap.age < 5;
      for (var i = 0; i < G.karts.length; i++) {
        var kart = G.karts[i];
        if (kart === trap.owner && trap.age < 4) continue;
        if (slick && kart.slickCooldown > 0) continue;
        var dx = kart.x - trap.x, dy = kart.y - trap.y;
        if (dx * dx + dy * dy < radius * radius) {
          if (slick) {
            if (LK.applySlick(G, kart, trap.owner)) {
              trap.hits = (trap.hits || 0) + 1;
              if (trap.hits >= 2) return false;
              trap.armAt = trap.age + 2.2;
              return trap.age < 5;
            }
          } else {
            LK.spawnBurst(G, trap.x, trap.y, '#7fd8ff', 20, 170);
            LK.hitKart(G, kart, 'Bubble trap! You spun once.', trap.owner);
            return false;
          }
        }
      }
      return trap.age < (slick ? 5 : 40);
    });

    // Paper planes home on the kart that was ahead when thrown; if it
    // is gone they fly straight and flutter out.
    G.planes = G.planes.filter(function (plane) {
      plane.life -= dt;
      if (plane.life <= 0) return false;
      var target = plane.target;
      if (target && !target.finished) {
        var want = Math.atan2(target.y - plane.y, target.x - plane.x);
        var turn = LK.clamp(LK.angleDelta(plane.angle, want), -3.4 * dt, 3.4 * dt);
        plane.angle += turn;
      }
      plane.x += Math.cos(plane.angle) * plane.speed * dt;
      plane.y += Math.sin(plane.angle) * plane.speed * dt;
      if (G.rng() < 0.7) LK.spawnSmoke(G, plane.x, plane.y, 'rgba(255,247,230,0.8)');
      for (var i = 0; i < G.karts.length; i++) {
        var kart = G.karts[i];
        if (kart === plane.owner || kart.finished) continue;
        var dx = kart.x - plane.x, dy = kart.y - plane.y;
        if (dx * dx + dy * dy < 36 * 36) {
          LK.spawnBurst(G, plane.x, plane.y, '#fff7e6', 18, 160);
          LK.hitKart(G, kart, 'Paper plane hit! You spun once.', plane.owner);
          return false;
        }
      }
      return true;
    });

    // Firecrackers skid, spark, then bang: every rival still
    // inside the pink ring (crackerRadius, exactly as drawn)
    // spins once (shield and Golden Lantern rules apply
    // through hitKart), the thrower never does.
    G.crackers = (G.crackers || []).filter(function (cracker) {
      cracker.fuse -= dt;
      cracker.x += cracker.vx * dt;
      cracker.y += cracker.vy * dt;
      cracker.vx *= Math.exp(-2.6 * dt);
      cracker.vy *= Math.exp(-2.6 * dt);
      cracker.angle += dt * 7;
      if (G.rng() < 0.85) {
        LK.spawnSmoke(G, cracker.x, cracker.y - 14,
          G.rng() < 0.5 ? 'rgba(255,210,63,0.95)' : 'rgba(255,120,80,0.95)');
      }
      if (cracker.fuse > 0) return true;
      var radius = LK.KART.crackerRadius;
      var caught = 0;
      G.karts.forEach(function (kart) {
        if (kart === cracker.owner || kart.finished) return;
        var dx = kart.x - cracker.x, dy = kart.y - cracker.y;
        if (dx * dx + dy * dy > radius * radius) return;
        var shielded = kart.shield;
        if (LK.hitKart(G, kart, 'Firecracker bang! You spun once.', cracker.owner) &&
            !shielded && kart.starTime <= 0) caught++;
      });
      // The bang itself: three coloured bursts and a gold ring
      // of sparks at exactly the radius that counted.
      ['#ff4d6d', '#ffd23f', '#7fd8ff'].forEach(function (colour) {
        LK.spawnBurst(G, cracker.x, cracker.y, colour, 22, 280);
      });
      for (var ring = 0; ring < 26; ring++) {
        var ra = ring / 26 * Math.PI * 2;
        G.particles.push({
          x: cracker.x + Math.cos(ra) * radius * 0.82,
          y: cracker.y + Math.sin(ra) * radius * 0.82,
          vx: Math.cos(ra) * 120, vy: Math.sin(ra) * 120,
          life: 0, maxLife: 0.5, size: 5, colour: '#ffe98a'
        });
      }
      if (LK.audio.cracker) LK.audio.cracker();
      if (cracker.owner && cracker.owner.isPlayer) {
        if (G.shakeEnabled !== false) G.shake = Math.max(G.shake || 0, 0.45);
        if (caught > 0 && G.raceStats) {
          G.raceStats.crackerHits = (G.raceStats.crackerHits || 0) + caught;
          G.banner = caught > 1
            ? 'Festival bang! ' + caught + ' rivals spun!'
            : 'Festival bang! Rival spun!';
          G.bannerTime = 1.5;
        }
      }
      return false;
    });

    G.particles = G.particles.filter(function (p) {
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt);
      return p.life < p.maxLife;
    });
  };
})();
