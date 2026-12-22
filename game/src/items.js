// items.js — festival items: boxes, the draw table, and every effect.
// Boost Chili (flame boost), Bubble Trap (dropped spinner), Paper
// Plane (homing hit on the kart ahead) and Shield Lantern (eats one
// hit). The draw table tilts by position, so items make comebacks:
// leaders mostly draw defence, trailing racers draw speed and planes.
(function () {
  'use strict';
  var LK = window.LK;

  LK.resetItems = function (G) {
    G.boxes = G.track.itemSpots.map(function (spot, i) {
      return { x: spot.x, y: spot.y, active: true, timer: 0, phase: i * 0.7 };
    });
    G.traps = [];
    G.planes = [];
    G.particles = [];
  };

  // Position-tilted weights: 1st place defends, 8th place attacks.
  function drawWeights(position) {
    var t = (position - 1) / (LK.RACER_COUNT - 1); // 0 leader, 1 last
    return {
      chili: 16 + 34 * t,
      bubble: 34 - 14 * t,
      plane: 6 + 34 * t,
      shield: 34 - 16 * t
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
    if (kart.isPlayer) LK.audio.itemGet();
    LK.spawnBurst(G, kart.x, kart.y, LK.ITEMS[key].colour, 14, 130);
    return key;
  };

  // Apply one hit: a shield lantern pops and saves you, otherwise you
  // spin exactly once (karts.js owns the spin itself).
  LK.hitKart = function (G, kart, sourceLabel) {
    if (kart.spinTime > 0 || kart.finished) return false;
    if (kart.shield) {
      kart.shield = false;
      kart.shieldPop = 0.5;
      LK.spawnBurst(G, kart.x, kart.y, '#ffc857', 22, 190);
      if (kart.isPlayer) { LK.audio.shieldPop(); G.banner = 'Shield lantern saved you!'; G.bannerTime = 1.6; }
      return true;
    }
    LK.spinKart(G, kart);
    if (kart.isPlayer) {
      LK.audio.hit();
      G.banner = sourceLabel || 'You spun out!';
      G.bannerTime = 1.6;
    }
    return true;
  };

  LK.useItem = function (G, kart) {
    if (!kart.item || kart.spinTime > 0 || kart.finished) return false;
    var key = kart.item;
    kart.item = null;
    if (key === 'chili') {
      kart.boostTime = Math.max(kart.boostTime, 1.6);
      kart.boostPower = 1;
      LK.spawnBurst(G, kart.x, kart.y, '#ff5a3c', 18, 160);
      if (kart.isPlayer) LK.audio.boost();
    } else if (key === 'bubble') {
      var back = 44;
      G.traps.push({
        x: kart.x - Math.cos(kart.angle) * back,
        y: kart.y - Math.sin(kart.angle) * back,
        owner: kart, age: 0, phase: G.rng() * 6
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

    // Bubble traps arm after a beat and never bite their owner early.
    G.traps = G.traps.filter(function (trap) {
      trap.age += dt;
      if (trap.age < 0.7) return true;
      for (var i = 0; i < G.karts.length; i++) {
        var kart = G.karts[i];
        if (kart === trap.owner && trap.age < 4) continue;
        var dx = kart.x - trap.x, dy = kart.y - trap.y;
        if (dx * dx + dy * dy < 34 * 34) {
          LK.spawnBurst(G, trap.x, trap.y, '#7fd8ff', 20, 170);
          LK.hitKart(G, kart, 'Bubble trap! You spun once.');
          return false;
        }
      }
      return trap.age < 40;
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
          LK.hitKart(G, kart, 'Paper plane hit! You spun once.');
          return false;
        }
      }
      return true;
    });

    G.particles = G.particles.filter(function (p) {
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt);
      return p.life < p.maxLife;
    });
  };
})();
