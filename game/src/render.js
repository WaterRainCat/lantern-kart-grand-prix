// render.js — everything the player sees. The static circuit is
// blitted from track.js's pre-render; karts, items, particles, the
// start gantry and all screens (title, countdown, HUD, pause,
// podium) are drawn fresh each frame with plain canvas shapes.
// No images, no fonts, no network: every pixel is procedural.
(function () {
  'use strict';
  var LK = window.LK;
  var FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(ctx, x, y, w, h, fill) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, x + 3, y + 5, w, h, 16); ctx.fill();
    ctx.fillStyle = fill || 'rgba(23,18,51,0.78)';
    roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,92,0.55)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  }

  function text(ctx, str, x, y, size, colour, align, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour || '#fff7e6';
    ctx.fillText(str, x, y);
  }

  // One line that must fit its pill/panel: shrink the font
  // until it does (long coach tips, big race-report numbers).
  function fitText(ctx, str, x, y, size, colour, align, weight, maxWidth) {
    ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
    var width = ctx.measureText(str).width;
    var fitted = width > maxWidth ? size * maxWidth / width : size;
    text(ctx, str, x, y, fitted, colour, align, weight);
  }

  function outlinedText(ctx, str, x, y, size, colour, align) {
    ctx.font = '900 ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(4, size / 9);
    ctx.strokeStyle = 'rgba(23,18,51,0.85)';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(str, x, y);
  }

  // ---------- the kart itself ----------
  // Drawn nose-first along +x: shadow, four wheels, rounded body,
  // spoiler, seat and a helmeted driver with little cat ears. Drift
  // yaws the body against travel; boost adds a flame; a shield
  // lantern orbits the kart so the state reads before a hit lands.
  LK.drawKart = function (ctx, kart, time, scale) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.scale(scale || 1, scale || 1);
    var driftYaw = kart.drifting ? kart.driftDir * 0.38 : 0;
    // On ink the whole kart fishtails while it slides.
    var slideYaw = kart.slideTime > 0 ? Math.sin(time * 16 + kart.racerIndex * 2) * 0.34 : 0;
    ctx.rotate(kart.angle + driftYaw + slideYaw + kart.steerVisual * 0.06);

    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(3, 7, 34, 22, 0, 0, Math.PI * 2); ctx.fill();

    if (kart.boostTime > 0) {
      var flame = 26 + Math.sin(time * 40 + kart.racerIndex) * 9;
      var grad = ctx.createLinearGradient(-28, 0, -28 - flame - 22, 0);
      grad.addColorStop(0, '#fff3a6');
      grad.addColorStop(0.45, '#ff8a3d');
      grad.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-27, -10);
      ctx.lineTo(-30 - flame - 24, 0);
      ctx.lineTo(-27, 10);
      ctx.closePath(); ctx.fill();
    }

    // Wheels, front pair turned with the steering.
    ctx.fillStyle = '#1c1c26';
    [[19, -21, kart.steerVisual * 0.5], [19, 21, kart.steerVisual * 0.5],
     [-19, -22, 0], [-19, 22, 0]].forEach(function (wheel) {
      ctx.save();
      ctx.translate(wheel[0], wheel[1]);
      ctx.rotate(wheel[2]);
      roundRect(ctx, -10, -6, 20, 12, 5); ctx.fill();
      ctx.fillStyle = '#4a4a58';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1c26';
      ctx.restore();
    });

    // Body: nose cone, side pods, rear deck and spoiler.
    ctx.fillStyle = kart.body;
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.quadraticCurveTo(34, -15, 16, -17);
    ctx.lineTo(-14, -20);
    ctx.quadraticCurveTo(-30, -20, -30, -8);
    ctx.lineTo(-30, 8);
    ctx.quadraticCurveTo(-30, 20, -14, 20);
    ctx.lineTo(16, 17);
    ctx.quadraticCurveTo(34, 15, 36, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = kart.trim;
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.quadraticCurveTo(26, -8, 8, -8);
    ctx.lineTo(8, 8);
    ctx.quadraticCurveTo(26, 8, 34, 0);
    ctx.fill();
    ctx.fillStyle = kart.body;
    roundRect(ctx, -36, -24, 10, 48, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -36, -24, 10, 48, 4); ctx.stroke();
    ctx.fillStyle = kart.trim;
    ctx.fillRect(-36, -24, 10, 7);
    ctx.fillRect(-36, 17, 10, 7);
    // Racing stripe and number roundel.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(-16, 0, 8.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(kart.racerIndex + 1), -16, 0.5, 12, '#23233a', 'center', 900);

    // Seat, driver suit and helmet with cat ears.
    ctx.fillStyle = '#2b2b3d';
    roundRect(ctx, -14, -13, 24, 26, 8); ctx.fill();
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.ellipse(-2, 0, 11, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.helmet;
    ctx.beginPath();
    ctx.moveTo(-12, -13); ctx.lineTo(-16, -22); ctx.lineTo(-5, -16); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, 13); ctx.lineTo(-16, 22); ctx.lineTo(-5, 16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(-3, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#23233a';
    ctx.beginPath(); ctx.ellipse(5, 0, 6, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(7, -4, 2.4, 3.6, 0.3, 0, Math.PI * 2); ctx.fill();
    // Steering wheel.
    ctx.strokeStyle = '#1c1c26';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(13, 0, 7, 0, Math.PI * 2); ctx.stroke();

    ctx.restore();

    // The earned golden kart sheds little gold sparkles as it
    // goes, so the unlock reads at racing speed, not just on
    // the title swatch.
    if (kart.golden) {
      ctx.save();
      ctx.translate(kart.x, kart.y);
      ctx.scale(scale || 1, scale || 1);
      for (var gs = 0; gs < 5; gs++) {
        var ga = time * 2.8 + gs * Math.PI * 2 / 5;
        var gx = Math.cos(ga) * 44, gy = Math.sin(ga) * 34;
        ctx.fillStyle = 'rgba(255,240,170,0.95)';
        ctx.beginPath();
        ctx.moveTo(gx, gy - 6); ctx.lineTo(gx + 2, gy - 2);
        ctx.lineTo(gx + 6, gy); ctx.lineTo(gx + 2, gy + 2);
        ctx.lineTo(gx, gy + 6); ctx.lineTo(gx - 2, gy + 2);
        ctx.lineTo(gx - 6, gy); ctx.lineTo(gx - 2, gy - 2);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // Slipstream tell: pale wind arcs streaming off the nose while
    // this kart holds a rival's tow, so drafting reads at a glance.
    if (kart.drafting) {
      ctx.save();
      ctx.translate(kart.x, kart.y);
      ctx.scale(scale || 1, scale || 1);
      ctx.rotate(kart.angle);
      ctx.strokeStyle = 'rgba(190,235,255,0.85)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      [-26, 0, 26].forEach(function (off, i) {
        var slide = (time * 260 + i * 37) % 26;
        ctx.beginPath();
        ctx.moveTo(60 + slide, off);
        ctx.lineTo(38 + slide, off);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Golden Lantern glow: a pulsing gold aura with orbiting
    // sparkles, unmistakable at racing speed — this kart is
    // invincible and dangerous to touch until it fades.
    if (kart.starTime > 0) {
      var fade = LK.clamp(kart.starTime / 0.6, 0, 1);
      ctx.save();
      ctx.translate(kart.x, kart.y);
      ctx.scale(scale || 1, scale || 1);
      var pulse = 1 + Math.sin(time * 10 + kart.racerIndex) * 0.08;
      var aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 62 * pulse);
      aura.addColorStop(0, 'rgba(255,225,120,' + 0.55 * fade + ')');
      aura.addColorStop(0.65, 'rgba(255,190,60,' + 0.30 * fade + ')');
      aura.addColorStop(1, 'rgba(255,190,60,0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, 62 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,110,' + 0.9 * fade + ')';
      ctx.lineWidth = 3.4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 90;
      ctx.beginPath(); ctx.arc(0, 0, 47, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (var sp = 0; sp < 6; sp++) {
        var sa = time * 3.4 + sp * Math.PI / 3 + kart.racerIndex;
        var sx = Math.cos(sa) * 52, sy = Math.sin(sa) * 52;
        ctx.fillStyle = 'rgba(255,240,170,' + fade + ')';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 2.4, sy - 2.4);
        ctx.lineTo(sx + 7, sy); ctx.lineTo(sx + 2.4, sy + 2.4);
        ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 2.4, sy + 2.4);
        ctx.lineTo(sx - 7, sy); ctx.lineTo(sx - 2.4, sy - 2.4);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // Orbiting shield lantern, drawn unrotated around the kart.
    if (kart.shield || kart.shieldPop > 0) {
      var pop = kart.shieldPop > 0 ? 1 + (0.5 - kart.shieldPop) * 1.6 : 1;
      ctx.save();
      ctx.translate(kart.x, kart.y);
      ctx.scale((scale || 1) * pop, (scale || 1) * pop);
      ctx.strokeStyle = 'rgba(255,200,87,' + (kart.shieldPop > 0 ? kart.shieldPop : 0.55) + ')';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -time * 30;
      ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (kart.shield) {
        var orbit = time * 2.6 + kart.racerIndex;
        var lx = Math.cos(orbit) * 42, ly = Math.sin(orbit) * 42;
        var glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
        glow.addColorStop(0, 'rgba(255,200,87,0.8)');
        glow.addColorStop(1, 'rgba(255,200,87,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(lx, ly, 30, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffc857';
        ctx.beginPath(); ctx.ellipse(lx, ly, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(122,58,0,0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(lx, ly, 5, 12, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  };

  // ---------- items in the world ----------
  // Lantern boost pad: a glowing teal strip painted on the
  // asphalt with gold chevrons streaming the way the road
  // runs — the same oriented rectangle items.js triggers on,
  // so what you line up is exactly what boosts you. A fresh
  // trigger flashes it white-gold.
  function drawBoostPad(ctx, pad, time) {
    var flash = LK.clamp(pad.flash || 0, 0, 0.55) / 0.55;
    var pulse = 0.75 + 0.25 * Math.sin(time * 5 + (pad.phase || 0));
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    var hl = LK.KART.padHalfLength, hw = LK.KART.padHalfWidth;
    var glow = ctx.createRadialGradient(0, 0, 6, 0, 0, hl + 26);
    glow.addColorStop(0, 'rgba(64,224,208,' + (0.34 * pulse + flash * 0.4) + ')');
    glow.addColorStop(1, 'rgba(64,224,208,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, hl + 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash > 0.05 ? 'rgba(255,240,170,0.92)'
      : 'rgba(16,92,96,' + (0.72 + pulse * 0.16) + ')';
    roundRect(ctx, -hl, -hw, hl * 2, hw * 2, 12); ctx.fill();
    ctx.strokeStyle = flash > 0.05 ? '#ffffff' : 'rgba(127,240,224,0.95)';
    ctx.lineWidth = 3;
    roundRect(ctx, -hl, -hw, hl * 2, hw * 2, 12); ctx.stroke();
    // Three chevrons marching forward, wrapping inside the strip.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var i = 0; i < 3; i++) {
      var cx = -hl + 18 + ((i * 30 + time * 64) % 72);
      var fade = 1 - Math.abs(cx) / (hl + 14);
      ctx.strokeStyle = flash > 0.05
        ? 'rgba(146,90,0,' + (0.35 + fade * 0.65) + ')'
        : 'rgba(255,210,63,' + (0.35 + fade * 0.65) + ')';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 11, -hw + 13);
      ctx.lineTo(cx + 9, 0);
      ctx.lineTo(cx - 11, hw - 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawItemBox(ctx, box, time) {
    if (!box.active) return;
    var bob = Math.sin(time * 3 + box.phase) * 5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(box.x, box.y + 16, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(time * 2 + box.phase) * 0.16);
    var glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    glow.addColorStop(0, 'rgba(127,216,255,0.65)');
    glow.addColorStop(1, 'rgba(127,216,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
    var face = ctx.createLinearGradient(-20, -20, 20, 20);
    face.addColorStop(0, '#bdefff');
    face.addColorStop(0.55, '#4db8e8');
    face.addColorStop(1, '#ff9ecf');
    ctx.fillStyle = face;
    roundRect(ctx, -21, -21, 42, 42, 10); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, -21, -21, 42, 42, 10); ctx.stroke();
    outlinedText(ctx, '?', 0, 2, 34, '#ffffff');
    ctx.restore();
  }

  function drawBubbleTrap(ctx, trap, time) {
    var wobble = 1 + Math.sin(time * 5 + trap.phase) * 0.07;
    ctx.save();
    ctx.translate(trap.x, trap.y);
    ctx.scale(wobble, wobble);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(2, 12, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    var bubble = ctx.createRadialGradient(-9, -11, 3, 0, 0, 30);
    bubble.addColorStop(0, 'rgba(255,255,255,0.95)');
    bubble.addColorStop(0.4, 'rgba(160,225,255,0.45)');
    bubble.addColorStop(1, 'rgba(90,170,255,0.35)');
    ctx.fillStyle = bubble;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-10, -12, 6, 3.6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Ink slick: a glossy dark puddle with a rainbow sheen and ink
  // droplets, wide enough to read as a hazard at racing speed.
  function drawInkSlick(ctx, trap, time) {
    var dry = trap.age > 3.5 ? Math.max(0.25, 1 - (trap.age - 3.5) / 1.5) : 1;
    ctx.save();
    ctx.translate(trap.x, trap.y);
    ctx.rotate(trap.phase);
    ctx.globalAlpha = dry;
    ctx.fillStyle = 'rgba(24,16,48,0.88)';
    [[0, 0, 36, 25], [-24, 10, 19, 13], [26, -8, 21, 14], [11, 15, 16, 11]].forEach(function (blob) {
      ctx.beginPath();
      ctx.ellipse(blob[0], blob[1], blob[2], blob[3], 0.4, 0, Math.PI * 2);
      ctx.fill();
    });
    var sheen = ctx.createLinearGradient(-36, -16, 36, 16);
    sheen.addColorStop(0, 'rgba(127,216,255,0.0)');
    sheen.addColorStop(0.45, 'rgba(127,216,255,0.38)');
    sheen.addColorStop(0.62, 'rgba(255,158,207,0.38)');
    sheen.addColorStop(1, 'rgba(255,210,63,0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 25, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-13, -8, 9, 3.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(24,16,48,0.9)';
    [[-45, -15, 4], [47, 11, 5], [32, 24, 3.2], [-36, 23, 3.6]].forEach(function (drop) {
      ctx.beginPath(); ctx.arc(drop[0], drop[1], drop[2], 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function drawPaperPlane(ctx, plane, time) {
    ctx.save();
    ctx.translate(plane.x, plane.y);
    ctx.rotate(plane.angle + Math.sin(time * 14) * 0.08);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(2, 14, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(30, 0); ctx.lineTo(-22, -19); ctx.lineTo(-10, 0); ctx.lineTo(-22, 19);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,90,140,0.6)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.moveTo(30, 0); ctx.lineTo(-10, 0); ctx.lineTo(-22, 19);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.arc(12, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Item icons, shared by the HUD slot and the title legend.
  LK.drawItemIcon = function (ctx, key, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    var s = size / 44;
    ctx.scale(s, s);
    if (key === 'chili') {
      ctx.rotate(0.5);
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.quadraticCurveTo(20, -6, 12, 16);
      ctx.quadraticCurveTo(6, 26, -4, 22);
      ctx.quadraticCurveTo(8, 4, -12, -8);
      ctx.quadraticCurveTo(-16, -14, -6, -16);
      ctx.fill();
      ctx.strokeStyle = '#2f7d4f';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-8, -14); ctx.quadraticCurveTo(-14, -24, -6, -27); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(2, -4, 4, 9, 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (key === 'bubble') {
      var bubble = ctx.createRadialGradient(-7, -9, 3, 0, 0, 24);
      bubble.addColorStop(0, 'rgba(255,255,255,0.95)');
      bubble.addColorStop(1, 'rgba(90,170,255,0.5)');
      ctx.fillStyle = bubble;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(-8, -10, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    } else if (key === 'plane') {
      ctx.rotate(-0.25);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(24, 0); ctx.lineTo(-18, -16); ctx.lineTo(-8, 0); ctx.lineTo(-18, 16);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(70,90,140,0.6)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#e5484d';
      ctx.beginPath(); ctx.arc(9, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else if (key === 'shield') {
      var glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
      glow.addColorStop(0, 'rgba(255,200,87,0.85)');
      glow.addColorStop(1, 'rgba(255,200,87,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc857';
      ctx.beginPath(); ctx.ellipse(0, 1, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(122,58,0,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 1, 6.5, 16, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#7a3a00';
      ctx.fillRect(-7, -19, 14, 5);
      ctx.fillRect(-7, 16, 14, 5);
    } else if (key === 'slick') {
      // Ink bottle tipping a glossy puddle.
      ctx.fillStyle = 'rgba(24,16,48,0.92)';
      ctx.beginPath(); ctx.ellipse(2, 16, 20, 9, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(127,216,255,0.5)';
      ctx.beginPath(); ctx.ellipse(-4, 13, 9, 3.4, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(0.7);
      ctx.fillStyle = '#3a2b5c';
      roundRect(ctx, -11, -24, 22, 26, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      roundRect(ctx, -11, -24, 22, 26, 6); ctx.stroke();
      ctx.fillStyle = '#ffc857';
      ctx.fillRect(-7, -30, 14, 7);
      ctx.fillStyle = '#fff7e6';
      ctx.beginPath(); ctx.arc(0, -11, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (key === 'star') {
      // A golden lantern with a star cut into its glow.
      var halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
      halo.addColorStop(0, 'rgba(255,225,120,0.95)');
      halo.addColorStop(1, 'rgba(255,190,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.ellipse(0, 1, 14, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(146,90,0,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 1, 7, 17, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#92600a';
      ctx.fillRect(-8, -20, 16, 5);
      ctx.fillRect(-8, 17, 16, 5);
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      for (var pt = 0; pt < 10; pt++) {
        var pa = -Math.PI / 2 + pt * Math.PI / 5;
        var pr = pt % 2 ? 4.2 : 9.5;
        var px = Math.cos(pa) * pr, py = 1 + Math.sin(pa) * pr;
        if (pt === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    } else if (key === 'cracker') {
      // A red festival firecracker with a gold band and a
      // sparking fuse, tilted like it was just tossed.
      ctx.rotate(0.55);
      var crackerGlow = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
      crackerGlow.addColorStop(0, 'rgba(255,77,109,0.55)');
      crackerGlow.addColorStop(1, 'rgba(255,77,109,0)');
      ctx.fillStyle = crackerGlow;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e5484d';
      roundRect(ctx, -11, -20, 22, 40, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(90,10,20,0.8)';
      ctx.lineWidth = 2;
      roundRect(ctx, -11, -20, 22, 40, 7); ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-11, -6, 22, 9);
      ctx.fillStyle = '#fff7e6';
      ctx.beginPath(); ctx.arc(0, -1.5, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4a2b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(8, -30, 16, -27); ctx.stroke();
      ctx.fillStyle = '#ffe98a';
      [[17, -27, 4.5], [22, -31, 3], [13, -33, 2.6]].forEach(function (spark) {
        ctx.beginPath(); ctx.arc(spark[0], spark[1], spark[2], 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.restore();
  };

  // A lit firecracker in the world: the red tube skids and
  // spins inside its danger ring. The pink dashed ring is
  // always exactly the blast radius (crackerRadius) — inside
  // it when the fuse ends is a spin, outside it is a story.
  // Only the inner gold ring shrinks, as a fuse countdown; it
  // never marks the edge of the bang.
  function drawFirecracker(ctx, cracker, time) {
    var fuseFrac = LK.clamp(cracker.fuse / LK.KART.crackerFuse, 0, 1);
    var blastR = LK.KART.crackerRadius;
    var fuseR = Math.max(6, blastR * fuseFrac);
    ctx.save();
    ctx.translate(cracker.x, cracker.y);
    ctx.fillStyle = 'rgba(255,77,109,' + (0.10 + 0.13 * (1 - fuseFrac)) + ')';
    ctx.beginPath(); ctx.arc(0, 0, blastR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,77,109,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -time * 70;
    ctx.beginPath(); ctx.arc(0, 0, blastR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,233,138,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, fuseR, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(2, 12, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(cracker.angle || 0);
    ctx.fillStyle = '#e5484d';
    roundRect(ctx, -24, -11, 48, 22, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(90,10,20,0.85)';
    ctx.lineWidth = 2.2;
    roundRect(ctx, -24, -11, 48, 22, 8); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-6, -11, 11, 22);
    ctx.fillStyle = '#fff7e6';
    ctx.beginPath(); ctx.arc(-0.5, 0, 4.4, 0, Math.PI * 2); ctx.fill();
    // Fuse sparks spraying off the lit end.
    for (var s = 0; s < 7; s++) {
      var sa = time * 13 + s * 1.7 + (cracker.phase || 0);
      ctx.fillStyle = s % 2 ? '#ffe98a' : '#ff8a3d';
      ctx.beginPath();
      ctx.arc(27 + Math.cos(sa) * 9, Math.sin(sa) * 9, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- world ----------
  function drawGantry(ctx, G, time) {
    var start = G.track.samples[0];
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.angle);
    var half = G.track.halfWidth + 26;
    [-half, half].forEach(function (y) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(4, y + 6, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c2e4a';
      ctx.beginPath(); ctx.arc(0, y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc857';
      ctx.beginPath(); ctx.ellipse(0, y, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    });
    // Banner strung across the road: karts pass underneath it.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(ctx, -21, -half + 8, 46, half * 2, 8); ctx.fill();
    var banner = ctx.createLinearGradient(0, -half, 0, half);
    banner.addColorStop(0, '#8a2f5e');
    banner.addColorStop(0.5, '#c94f7c');
    banner.addColorStop(1, '#8a2f5e');
    ctx.fillStyle = banner;
    roundRect(ctx, -24, -half, 48, half * 2, 8); ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    roundRect(ctx, -24, -half, 48, half * 2, 8); ctx.stroke();
    for (var i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#1c1c26' : '#ffffff';
      ctx.fillRect(-24, -half + i * (half * 2 / 8), 9, half * 2 / 8);
      ctx.fillStyle = i % 2 ? '#ffffff' : '#1c1c26';
      ctx.fillRect(15, -half + i * (half * 2 / 8), 9, half * 2 / 8);
    }
    ctx.save();
    ctx.rotate(Math.PI / 2);
    outlinedText(ctx, 'FINISH', 0, 1, 30, '#fff7e6');
    ctx.restore();
    // Bunting flags fluttering along the banner.
    for (var f = 0; f < 9; f++) {
      var fy = -half + 18 + f * ((half * 2 - 36) / 8);
      var sway = Math.sin(time * 4 + f) * 3;
      ctx.fillStyle = ['#ffd23f', '#7fd8ff', '#ff8a5c', '#9be15d'][f % 4];
      ctx.beginPath();
      ctx.moveTo(24, fy - 8);
      ctx.lineTo(24, fy + 8);
      ctx.lineTo(40 + sway, fy);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Where the stored best-lap ghost is at this lap time, or
  // null when there is no ghost or it has already finished its
  // lap. Samples are [lapTime, x, y, angle] from the start
  // line; interpolate so the ghost glides instead of stepping
  // between samples. On lap one the player starts behind the
  // line, so the ghost stays hidden until the kart crosses it
  // and then runs on time-since-the-line — never a free head
  // start over the grid-to-line run.
  function ghostPose(G, player) {
    if (!G.ghost || !player || G.mode !== 'race') return null;
    var elapsed;
    if (player.lap <= 1) {
      if (!G.ghostArmed || G.ghostStart == null || player.progress <= 0) {
        return null;
      }
      elapsed = G.raceTime - G.ghostStart;
    } else {
      elapsed = G.raceTime - player.lapStart;
    }
    var samples = G.ghost.samples;
    if (elapsed < 0 || elapsed > G.ghost.time || !samples.length) return null;
    var lo = 0, hi = samples.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (samples[mid][0] <= elapsed) lo = mid; else hi = mid - 1;
    }
    var a = samples[lo];
    var b = samples[Math.min(samples.length - 1, lo + 1)];
    var span = Math.max(0.001, b[0] - a[0]);
    var t = LK.clamp((elapsed - a[0]) / span, 0, 1);
    return {
      x: LK.lerp(a[1], b[1], t),
      y: LK.lerp(a[2], b[2], t),
      angle: a[3] + LK.angleDelta(a[3], b[3]) * t
    };
  }

  // Warm headlight cones ahead of every kart for the final-lap
  // nightfall. Drawn once in the world pass and again after the
  // screen-space dusk tint, so the beams stay visible instead
  // of being dimmed under the very darkness they cut through.
  function drawHeadlightCones(ctx, G, alpha) {
    G.karts.forEach(function (kart) {
      ctx.save();
      ctx.translate(kart.x, kart.y);
      ctx.rotate(kart.angle);
      var beam = ctx.createLinearGradient(24, 0, 220, 0);
      beam.addColorStop(0, 'rgba(255,233,138,' + alpha + ')');
      beam.addColorStop(1, 'rgba(255,233,138,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(26, -13);
      ctx.lineTo(220, -62);
      ctx.lineTo(220, 62);
      ctx.lineTo(26, 13);
      ctx.closePath(); ctx.fill();
      var core = ctx.createLinearGradient(24, 0, 155, 0);
      core.addColorStop(0, 'rgba(255,247,214,' + alpha * 0.75 + ')');
      core.addColorStop(1, 'rgba(255,247,214,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.moveTo(26, -7);
      ctx.lineTo(155, -30);
      ctx.lineTo(155, 30);
      ctx.lineTo(26, 7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  }

  LK.drawWorld = function (ctx, G) {
    var cam = G.camera;
    ctx.fillStyle = G.track.palette.grassA;
    ctx.fillRect(0, 0, LK.VIEW_W, LK.VIEW_H);
    ctx.save();
    // Screen shake (V toggles it): a short decaying jitter on
    // hits and bangs, deterministic from the clock so frozen
    // screenshot scenes (shake = 0) never move.
    var shakeAmp = (G.shakeEnabled === false ? 0 : (G.shake || 0)) * 13;
    ctx.translate(LK.VIEW_W / 2 + Math.sin(G.time * 83) * shakeAmp,
      LK.VIEW_H / 2 + Math.cos(G.time * 97) * shakeAmp * 0.7);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    ctx.drawImage(G.track.canvas, G.track.bounds.minX, G.track.bounds.minY);

    (G.pads || []).forEach(function (pad) { drawBoostPad(ctx, pad, G.time); });
    G.boxes.forEach(function (box) { drawItemBox(ctx, box, G.time); });
    G.traps.forEach(function (trap) {
      if (trap.kind === 'slick') drawInkSlick(ctx, trap, G.time);
      else drawBubbleTrap(ctx, trap, G.time);
    });
    (G.crackers || []).forEach(function (cracker) {
      drawFirecracker(ctx, cracker, G.time);
    });

    // Particles under the karts, then karts in y order for depth.
    G.particles.forEach(function (p) {
      var alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = p.smoke ? alpha * 0.55 : alpha;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.smoke ? 1 + p.life : 1), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    var me = G.karts.find(function (k) { return k.isPlayer; });
    var nightfall = me && me.lap >= LK.TOTAL_LAPS && G.mode !== 'title';
    // Final-lap headlights: warm cones ahead of every kart as
    // the festival night falls (a second pass after the
    // screen-space dusk tint, below, keeps them glowing).
    if (nightfall) drawHeadlightCones(ctx, G, 0.55);
    // The best-lap ghost: your own kart, translucent and
    // ringed, replaying the stored trace at lap time. It never
    // collides — it is a pace to chase, not a rival.
    var ghost = ghostPose(G, me);
    if (ghost && me) {
      ctx.save();
      ctx.globalAlpha = 0.58;
      LK.drawKart(ctx, {
        x: ghost.x, y: ghost.y, angle: ghost.angle, steerVisual: 0,
        body: me.body, trim: '#ffffff', helmet: me.helmet,
        racerIndex: 0, boostTime: 0, drifting: false, driftDir: 0,
        shield: false, shieldPop: 0, starTime: 0, slideTime: 0,
        drafting: false
      }, G.time, 1);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(191,227,255,0.85)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -G.time * 36;
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 14px ' + FONT;
      var ghostLabel = '👻 GHOST ' + LK.formatTime(G.ghost.time);
      var ghostW = ctx.measureText(ghostLabel).width + 18;
      ctx.fillStyle = 'rgba(20,52,80,0.78)';
      roundRect(ctx, ghost.x - ghostW / 2, ghost.y - 74, ghostW, 22, 11); ctx.fill();
      text(ctx, ghostLabel, ghost.x, ghost.y - 62, 14, '#bfe3ff', 'center', 900);
      ctx.restore();
    }

    var sorted = G.karts.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (kart) { LK.drawKart(ctx, kart, G.time, 1); });
    G.planes.forEach(function (plane) { drawPaperPlane(ctx, plane, G.time); });
    drawGantry(ctx, G, G.time);

    // Name tags and the player's bouncing marker, in world space so
    // they track the karts at any zoom. Hidden on the title backdrop
    // and behind the podium, where they only clutter the overlay.
    if (G.mode === 'title' || G.mode === 'finish') { ctx.restore(); return; }
    G.karts.forEach(function (kart) {
      if (kart.isPlayer) {
        var bounce = Math.sin(G.time * 5) * 5;
        ctx.fillStyle = '#ffd23f';
        ctx.strokeStyle = 'rgba(23,18,51,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(kart.x - 13, kart.y - 58 + bounce);
        ctx.lineTo(kart.x + 13, kart.y - 58 + bounce);
        ctx.lineTo(kart.x, kart.y - 40 + bounce);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        text(ctx, 'YOU', kart.x, kart.y - 72 + bounce, 17, '#ffd23f', 'center', 900);
      } else {
        // Stagger tag heights by racer so a packed grid or a tight
        // pack does not stack every name on the same line. The
        // personality rides under the name — Miso the Drifter,
        // Plum the Gambler — so the field reads at a glance.
        // On the packed countdown grid the trait line would
        // stack tags into each other; the standings carry it
        // there, and the tags grow once the race is running.
        var showTrait = kart.trait && G.mode === 'race';
        var tagY = kart.y - (showTrait ? 58 : 52) - (kart.racerIndex % 2) * 19;
        ctx.font = '700 13.5px ' + FONT;
        var nameW = ctx.measureText(kart.name).width;
        ctx.font = '700 10.5px ' + FONT;
        var traitW = showTrait ? ctx.measureText(kart.trait).width : 0;
        var w = Math.max(nameW, traitW) + 24;
        ctx.fillStyle = 'rgba(23,18,51,0.62)';
        roundRect(ctx, kart.x - w / 2, tagY - (showTrait ? 17 : 10), w,
          showTrait ? 33 : 19, 9); ctx.fill();
        ctx.fillStyle = kart.body;
        ctx.beginPath();
        ctx.arc(kart.x - w / 2 + 10, tagY - (showTrait ? 7 : 0), 4.6, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, kart.name, kart.x + 5, tagY - (showTrait ? 7 : 0),
          13.5, '#fff7e6', 'center');
        if (showTrait) {
          text(ctx, kart.trait, kart.x + 5, tagY + 8, 10.5,
            'rgba(255,214,242,0.92)', 'center', 700);
        }
        // Speech bubble: a rival's one-liner on a pass, a hit
        // or the finish, fading out over its last half second.
        if (kart.speechTime > 0 && kart.speech) {
          ctx.save();
          ctx.globalAlpha = LK.clamp(kart.speechTime / 0.5, 0, 1);
          ctx.font = '800 14px ' + FONT;
          var speechW = ctx.measureText(kart.speech).width + 24;
          var bubbleY = tagY - (showTrait ? 17 : 10) - 30;
          ctx.fillStyle = 'rgba(255,247,230,0.96)';
          roundRect(ctx, kart.x - speechW / 2, bubbleY - 14, speechW, 28, 14);
          ctx.fill();
          ctx.strokeStyle = kart.body;
          ctx.lineWidth = 2.4;
          roundRect(ctx, kart.x - speechW / 2, bubbleY - 14, speechW, 28, 14);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,247,230,0.96)';
          ctx.beginPath();
          ctx.moveTo(kart.x - 6, bubbleY + 13);
          ctx.lineTo(kart.x + 6, bubbleY + 13);
          ctx.lineTo(kart.x, bubbleY + 23);
          ctx.closePath(); ctx.fill();
          text(ctx, kart.speech, kart.x, bubbleY + 1, 14, '#23233a', 'center', 800);
          ctx.restore();
        }
      }
    });
    ctx.restore();

    // Weather, screen-space and deterministic from the clock:
    // snowfall on the bamboo ridge, drifting petals at the harbour,
    // fireflies in the pines. Pure atmosphere — grip is unchanged.
    (function drawWeather() {
      var kind = G.track.weather;
      var count = kind === 'snow' ? 130 : kind === 'petals' ? 46 : 60;
      for (var i = 0; i < count; i++) {
        var seedA = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
        var seedB = Math.abs(Math.sin(i * 311.7) * 12543.123) % 1;
        var speed = kind === 'snow' ? 46 + seedB * 60 : kind === 'petals' ? 26 + seedB * 30 : 9 + seedB * 12;
        var wx = (seedA * 1400 + G.time * (kind === 'fireflies' ? Math.sin(G.time * 0.7 + i) * 14 : 22 + seedB * 26)) % 1360 - 40;
        var wy = (seedB * 820 + G.time * speed) % 800 - 40;
        if (kind === 'snow') {
          ctx.globalAlpha = 0.55 + seedA * 0.45;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(wx + Math.sin(G.time * 1.6 + i * 1.7) * 16, wy, 1.8 + seedB * 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'petals') {
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = i % 3 ? '#ffd6f2' : '#ffb3c7';
          ctx.save();
          ctx.translate(wx + Math.sin(G.time * 2 + i) * 20, wy);
          ctx.rotate(G.time * 1.8 + i);
          ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else {
          var glow = 0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.4 + i * 2.3));
          ctx.globalAlpha = glow * 0.9;
          ctx.fillStyle = '#ffe98a';
          ctx.beginPath(); ctx.arc(wx, wy, 2.4, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = glow * 0.22;
          ctx.beginPath(); ctx.arc(wx, wy, 7.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    })();

    // Festival nightfall: on the final lap the light drains
    // toward dusk as you run — lanterns and headlights take
    // over. Pure atmosphere; grip and pace are unchanged.
    var meNow = G.karts.find(function (k) { return k.isPlayer; });
    if (meNow && meNow.lap >= LK.TOTAL_LAPS && G.mode !== 'title') {
      var lenNow = G.track.length;
      var lapFrac = LK.clamp((((meNow.progress % lenNow) + lenNow) % lenNow) / lenNow, 0, 1);
      var dusk = 0.26 + lapFrac * 0.24;
      var duskGrad = ctx.createLinearGradient(0, 0, 0, LK.VIEW_H);
      duskGrad.addColorStop(0, 'rgba(18,16,64,' + dusk + ')');
      duskGrad.addColorStop(0.55, 'rgba(38,20,78,' + dusk * 0.72 + ')');
      duskGrad.addColorStop(1, 'rgba(64,24,72,' + dusk * 0.9 + ')');
      ctx.fillStyle = duskGrad;
      ctx.fillRect(0, 0, LK.VIEW_W, LK.VIEW_H);
      // Stars pricking through as it darkens.
      ctx.fillStyle = 'rgba(255,247,230,0.8)';
      for (var star = 0; star < 42; star++) {
        var sx = (Math.abs(Math.sin(star * 91.7) * 43758.5) % 1) * LK.VIEW_W;
        var sy = (Math.abs(Math.sin(star * 47.3) * 12543.1) % 1) * 300;
        ctx.globalAlpha = 0.25 + lapFrac * 0.6 *
          (0.5 + 0.5 * Math.sin(G.time * 2.4 + star * 1.9));
        ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Headlights again, over the dusk: re-apply the camera
      // transform (shake included) and add the beams back with
      // a lighter composite so they read as light, not paint.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(LK.VIEW_W / 2 + Math.sin(G.time * 83) * shakeAmp,
        LK.VIEW_H / 2 + Math.cos(G.time * 97) * shakeAmp * 0.7);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      drawHeadlightCones(ctx, G, 0.34);
      ctx.restore();
    }

    // Boost speed-lines vignette.
    var player = G.karts.find(function (k) { return k.isPlayer; });
    if (player && player.boostTime > 0 && G.mode === 'race') {
      var vignette = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
      vignette.addColorStop(0, 'rgba(255,140,60,0)');
      vignette.addColorStop(1, 'rgba(255,110,40,0.30)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, LK.VIEW_W, LK.VIEW_H);
    }
  };

  // ---------- HUD ----------
  function drawMinimap(ctx, G, x, y, w, h) {
    panel(ctx, x, y, w, h, 'rgba(23,18,51,0.66)');
    var b = G.track.bounds;
    var scale = Math.min((w - 26) / (b.maxX - b.minX), (h - 26) / (b.maxY - b.minY));
    var ox = x + w / 2 - (b.minX + b.maxX) / 2 * scale;
    var oy = y + h / 2 - (b.minY + b.maxY) / 2 * scale;
    function mapX(wx) { return ox + wx * scale; }
    function mapY(wy) { return oy + wy * scale; }
    ctx.strokeStyle = 'rgba(255,247,230,0.92)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    G.track.samples.forEach(function (s, i) {
      if (i === 0) ctx.moveTo(mapX(s.x), mapY(s.y));
      else ctx.lineTo(mapX(s.x), mapY(s.y));
    });
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#4a4a58';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Dirt shortcut dashed ON TOP of the paved loop, dark-outlined
    // amber so it reads at minimap size instead of hiding under it.
    if (G.track.shortcut) {
      [['rgba(23,18,51,0.9)', 6], ['#ffb84d', 3.2]].forEach(function (pass) {
        ctx.strokeStyle = pass[0];
        ctx.lineWidth = pass[1];
        ctx.lineCap = 'round';
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        G.track.shortcut.samples.forEach(function (s, i) {
          if (i === 0) ctx.moveTo(mapX(s.x), mapY(s.y));
          else ctx.lineTo(mapX(s.x), mapY(s.y));
        });
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }
    // Start tick.
    var start = G.track.samples[0];
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(mapX(start.x) - 2, mapY(start.y) - 7, 4, 14);
    // Boost pads as gold diamonds: plan the line that strings
    // pads, boxes and the shortcut together.
    (G.pads || []).forEach(function (pad) {
      ctx.fillStyle = '#ffd23f';
      ctx.strokeStyle = 'rgba(23,18,51,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mapX(pad.x), mapY(pad.y) - 4.6);
      ctx.lineTo(mapX(pad.x) + 4.6, mapY(pad.y));
      ctx.lineTo(mapX(pad.x), mapY(pad.y) + 4.6);
      ctx.lineTo(mapX(pad.x) - 4.6, mapY(pad.y));
      ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    // Live item boxes (cyan) and dropped hazards (magenta), so a
    // glance at the map plans the next box or dodge.
    (G.boxes || []).forEach(function (box) {
      if (!box.active) return;
      ctx.fillStyle = '#7fd8ff';
      ctx.beginPath(); ctx.arc(mapX(box.x), mapY(box.y), 3, 0, Math.PI * 2); ctx.fill();
    });
    (G.traps || []).forEach(function (trap) {
      ctx.fillStyle = trap.kind === 'slick' ? '#c9a7ff' : '#ff9ecf';
      ctx.beginPath(); ctx.arc(mapX(trap.x), mapY(trap.y), 3.4, 0, Math.PI * 2); ctx.fill();
    });
    // A lit firecracker blinks red on the map until it bangs.
    (G.crackers || []).forEach(function (cracker) {
      ctx.fillStyle = Math.sin(G.time * 16) > 0 ? '#ff4d6d' : '#ffe98a';
      ctx.beginPath(); ctx.arc(mapX(cracker.x), mapY(cracker.y), 4.4, 0, Math.PI * 2); ctx.fill();
    });
    G.karts.forEach(function (kart) {
      ctx.fillStyle = kart.body;
      ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
      ctx.lineWidth = kart.isPlayer ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.arc(mapX(kart.x), mapY(kart.y), kart.isPlayer ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    });
  }

  LK.drawHud = function (ctx, G) {
    var player = G.karts.find(function (k) { return k.isPlayer; });

    // Lap, clock, best and last lap (with delta), top left.
    panel(ctx, 18, 16, 276, 118);
    text(ctx, 'LAP ' + Math.min(player.lap, LK.TOTAL_LAPS) + ' / ' + LK.TOTAL_LAPS, 36, 40, 34, '#ffd23f', 'left', 900);
    text(ctx, 'TIME  ' + LK.formatTime(G.raceTime), 36, 70, 20, '#fff7e6');
    text(ctx, 'BEST  ' + LK.formatTime(player.bestLap), 158, 70, 20, '#bfe3ff');
    if (player.lastLap != null) {
      var delta = player.bestLap != null ? player.lastLap - player.bestLap : 0;
      var deltaText = delta <= 0.005 ? '  ★ best!'
        : '  +' + delta.toFixed(1) + 's';
      text(ctx, 'LAST  ' + LK.formatTime(player.lastLap) + deltaText, 36, 98, 19,
        delta <= 0.005 ? '#9be15d' : '#ffd6f2');
    } else {
      text(ctx, 'LAST  --:--.-', 36, 98, 19, 'rgba(255,247,230,0.55)');
    }
    // Lap progress pips.
    for (var lap = 0; lap < LK.TOTAL_LAPS; lap++) {
      ctx.fillStyle = lap < player.lap - 1 ? '#9be15d'
        : lap === player.lap - 1 ? '#ffd23f' : 'rgba(255,247,230,0.3)';
      ctx.beginPath(); ctx.arc(240 + lap * 17, 40, 6, 0, Math.PI * 2); ctx.fill();
    }

    // Festival Cup round + your points, under the lap panel.
    if (G.cup) {
      panel(ctx, 18, 144, 276, 40, 'rgba(66,42,110,0.82)');
      text(ctx, '★ CUP ROUND ' + (G.cup.round + 1) + ' / ' + LK.TRACK_DEFS.length +
        '  ·  ' + (G.cup.points[0] || 0) + ' pts',
        156, 165, 17, '#ffd6f2', 'center', 900);
    }

    // Sector splits + ghost pace, under the cup pill (or the
    // lap panel in a single race): three sector pips, the last
    // split against your stored best sector, and the ghost
    // lap you are chasing. Green is time found, pink is lost.
    var sectorY = G.cup ? 192 : 144;
    panel(ctx, 18, sectorY, 276, 46, 'rgba(20,52,80,0.82)');
    for (var sec = 0; sec < 3; sec++) {
      var secX = 48 + sec * 44;
      ctx.fillStyle = sec === (G.sector || 0) ? '#ffd23f'
        : sec < (G.sector || 0) ? '#9be15d' : 'rgba(255,247,230,0.3)';
      roundRect(ctx, secX - 17, sectorY + 9, 34, 12, 6); ctx.fill();
      text(ctx, 'S' + (sec + 1), secX, sectorY + 34, 12.5,
        sec === (G.sector || 0) ? '#ffd23f' : 'rgba(255,247,230,0.8)',
        'center', 900);
    }
    var splitText = 'warming up';
    var splitColour = 'rgba(255,247,230,0.75)';
    if (G.sectorDelta != null && G.sectorDeltaTime > 0) {
      splitText = 'S' + (G.sectorDeltaSector + 1) + ' ' +
        (G.sectorDelta < 0 ? '−' : '+') +
        Math.abs(G.sectorDelta).toFixed(2) + 's vs best';
      splitColour = G.sectorDelta < 0 ? '#9be15d' : '#ff9ecf';
    } else if (G.ghost) {
      splitText = 'ghost lap ' + LK.formatTime(G.ghost.time);
      splitColour = '#bfe3ff';
    }
    text(ctx, splitText, 282, sectorY + 17, 14.5, splitColour, 'right', 900);
    text(ctx, G.ghost ? '👻 chase ghost' : 'no ghost yet',
      282, sectorY + 35, 12.5, 'rgba(191,227,255,0.85)', 'right', 700);

    // Time Trial panel, top right: medal targets, your stored
    // best total, and live gold pace (projected from progress:
    // ahead of gold pace is green, behind it pink).
    if (G.raceMode === 'trial') {
      var targets = LK.MEDALS[G.track.def.id];
      panel(ctx, 992, 16, 270, 206, 'rgba(66,42,110,0.88)');
      outlinedText(ctx, '⏱ TIME TRIAL', 1127, 46, 30, '#ffd6f2');
      LK.MEDAL_ORDER.forEach(function (medal, i) {
        var my = 86 + i * 30;
        ctx.fillStyle = LK.MEDAL_COLOUR[medal];
        ctx.beginPath(); ctx.arc(1026, my, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(23,18,51,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, '★', 1026, my + 1, 13, '#23233a', 'center', 900);
        text(ctx, LK.MEDAL_LABEL[medal], 1048, my + 1, 18, '#fff7e6', 'left', 800);
        text(ctx, LK.formatTime(targets[medal]), 1244, my + 1, 19,
          LK.MEDAL_COLOUR[medal], 'right', 900);
      });
      var totalProgress = LK.TOTAL_LAPS * G.track.length;
      var goldPace = targets.gold * LK.clamp(player.progress / totalProgress, 0, 1);
      var paceDelta = G.raceTime - goldPace;
      text(ctx, player.progress > 0
        ? (paceDelta <= 0 ? '▲ ' + Math.abs(paceDelta).toFixed(1) + 's ahead of gold pace'
          : '▼ ' + paceDelta.toFixed(1) + 's behind gold pace')
        : 'chase the ghost, beat the clock',
        1127, 182, 15.5,
        player.progress <= 0 ? 'rgba(255,247,230,0.85)'
          : paceDelta <= 0 ? '#9be15d' : '#ff9ecf', 'center', 900);
      text(ctx, G.trialBest != null
        ? 'your best ' + LK.formatTime(G.trialBest) +
          (LK.medalFor(G.track.def.id, G.trialBest)
            ? ' · ' + LK.MEDAL_LABEL[LK.medalFor(G.track.def.id, G.trialBest)] + ' medal'
            : '')
        : 'no trial time yet — set one!',
        1127, 204, 14, 'rgba(255,247,230,0.85)', 'center', 700);
    } else {
    // Position and live standings, top right.
    panel(ctx, 992, 16, 270, 206);
    outlinedText(ctx, LK.ordinal(player.position), 1062, 54, 52, '#ffd23f');
    text(ctx, 'of ' + LK.RACER_COUNT, 1148, 60, 22, '#fff7e6', 'left');
    (G.standings || []).forEach(function (kart, i) {
      var ry = 100 + i * 15.5;
      if (kart.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,63,0.22)';
        roundRect(ctx, 1004, ry - 7.5, 246, 15, 7); ctx.fill();
      }
      ctx.fillStyle = kart.body;
      ctx.beginPath(); ctx.arc(1018, ry, 5, 0, Math.PI * 2); ctx.fill();
      text(ctx, (i + 1) + '  ' + kart.name +
        (kart.trait ? ' · ' + kart.trait : ''), 1030, ry + 0.5, 13.5,
        kart.isPlayer ? '#ffd23f' : '#e8e2f5', 'left', kart.isPlayer ? 900 : 600);
      if (kart.finished) {
        text(ctx, 'FINISH', 1244, ry + 0.5, 12, '#9be15d', 'right', 900);
      } else if (!kart.isPlayer) {
        // Live gap to you in seconds at racing pace: negative is
        // ahead of you, positive behind — who to chase, who to cover.
        var gap = (player.progress - kart.progress) / 360;
        text(ctx, (gap > 0 ? '+' : '') + gap.toFixed(1) + 's', 1244, ry + 0.5, 13,
          gap > 0 ? 'rgba(155,225,93,0.95)' : 'rgba(255,158,207,0.95)', 'right', 700);
      }
    });
    }

    // Minimap, bottom left.
    drawMinimap(ctx, G, 18, 512, 252, 192);

    // Item slot and speedometer, bottom right.
    panel(ctx, 1036, 556, 226, 148);
    var slotX = 1092, slotY = 622;
    ctx.fillStyle = 'rgba(255,247,230,0.12)';
    roundRect(ctx, slotX - 38, slotY - 38, 76, 76, 16); ctx.fill();
    ctx.strokeStyle = player.item ? LK.ITEMS[player.item].colour : 'rgba(255,247,230,0.4)';
    ctx.lineWidth = 3.4;
    roundRect(ctx, slotX - 38, slotY - 38, 76, 76, 16); ctx.stroke();
    if (player.item) {
      var pulse = 1 + Math.sin(G.time * 6) * 0.06 + player.itemFlash * 0.25;
      LK.drawItemIcon(ctx, player.item, slotX, slotY, 58 * pulse);
      // Long names ("Golden Lantern", "Shield Lantern") at full
      // size run edge-to-edge against the panel's left border
      // when centred on the slot; shrink them a touch and nudge
      // the centre right so the label sits inside the panel.
      var itemLabel = LK.ITEMS[player.item].label;
      var longLabel = itemLabel.length > 12;
      text(ctx, itemLabel, slotX + (longLabel ? 8 : 0), slotY + 52,
        longLabel ? 13.5 : 15, '#fff7e6', 'center', 900);
    } else if (G.raceMode === 'trial') {
      outlinedText(ctx, '⏱', slotX, slotY + 2, 40, 'rgba(255,214,242,0.8)');
      text(ctx, 'pure driving!', slotX, slotY + 52, 14, 'rgba(255,247,230,0.75)', 'center', 600);
    } else {
      outlinedText(ctx, '?', slotX, slotY + 2, 40, 'rgba(255,247,230,0.45)');
      text(ctx, 'grab a box!', slotX, slotY + 52, 14, 'rgba(255,247,230,0.75)', 'center', 600);
    }
    var kmh = Math.round(Math.abs(player.speed) * 0.32);
    text(ctx, String(kmh), 1218, 606, 46, player.boostTime > 0 ? '#ff8a3d' : '#fff7e6', 'center', 900);
    text(ctx, 'km/h', 1218, 640, 16, 'rgba(255,247,230,0.8)', 'center', 600);
    // Drift charge meter under the speed (three tiers, MAX last).
    if (player.drifting || player.driftTier > 0) {
      ctx.fillStyle = 'rgba(255,247,230,0.2)';
      roundRect(ctx, 1168, 662, 100, 10, 5); ctx.fill();
      var charge = LK.clamp(player.driftCharge / (LK.KART.driftChargeTime * 3), 0, 1);
      ctx.fillStyle = player.driftTier === 3 ? '#ff9ecf'
        : player.driftTier === 2 ? '#ff8a3d'
        : player.driftTier === 1 ? '#7fd8ff' : '#ffffff';
      roundRect(ctx, 1168, 662, 100 * charge, 10, 5); ctx.fill();
      // Tier ticks so the next boost level is always in sight.
      ctx.fillStyle = 'rgba(23,18,51,0.75)';
      [1 / 3, 2 / 3].forEach(function (frac) {
        ctx.fillRect(1168 + 100 * frac - 1, 662, 2, 10);
      });
      text(ctx, player.driftTier === 3 ? 'DRIFT MAX!' : 'DRIFT', 1218, 686, 12,
        player.driftTier === 3 ? '#ff9ecf' : '#fff7e6', 'center', 900);
    }
    // Drift combo counter: chain links and the window left to
    // defend them, stacked above the slipstream pill. A lone
    // first link (×1) is only a hint to chain another drift, so
    // it stays muted; the pill turns loud from ×2 up.
    if (player.combo >= 1 && player.comboTimer > 0) {
      panel(ctx, 530, 574, 220, 44,
        player.combo >= 3 ? 'rgba(120,72,10,0.92)'
          : player.combo >= 2 ? 'rgba(66,42,110,0.88)' : 'rgba(66,42,110,0.5)');
      text(ctx, player.combo >= 2 ? 'DRIFT COMBO ×' + player.combo + '!' : 'DRIFT COMBO — chain it!',
        640, 588, 14,
        player.combo >= 3 ? '#ffd23f'
          : player.combo >= 2 ? '#ffd6f2' : 'rgba(255,214,242,0.72)', 'center', 900);
      ctx.fillStyle = 'rgba(255,247,230,0.2)';
      roundRect(ctx, 552, 600, 176, 9, 4); ctx.fill();
      ctx.fillStyle = player.combo >= 3 ? '#ffd23f'
        : player.combo >= 2 ? '#ff9ecf' : 'rgba(255,158,207,0.55)';
      roundRect(ctx, 552, 600,
        176 * LK.clamp(player.comboTimer / LK.KART.comboWindow, 0, 1), 9, 4); ctx.fill();
    }
    // Golden Lantern countdown over the item panel.
    if (player.starTime > 0) {
      panel(ctx, 1036, 510, 226, 38, 'rgba(120,72,10,0.92)');
      text(ctx, '★ GOLDEN ' + player.starTime.toFixed(1) + 's — touch to spin!',
        1149, 530, 14.5, '#ffd23f', 'center', 900);
    }

    // Slipstream charge: a centre pill that fills while you hold
    // a rival's tow, clear of the item slot and controls reminder.
    if (player.drafting || player.slipCharge > 0.05) {
      panel(ctx, 530, 626, 220, 44, 'rgba(20,52,80,0.85)');
      text(ctx, 'SLIPSTREAM', 640, 640, 13, '#bfefff', 'center', 900);
      ctx.fillStyle = 'rgba(255,247,230,0.2)';
      roundRect(ctx, 552, 652, 176, 9, 4); ctx.fill();
      var tow = LK.clamp(player.slipCharge / LK.KART.slipChargeTime, 0, 1);
      ctx.fillStyle = '#7fd8ff';
      roundRect(ctx, 552, 652, 176 * tow, 9, 4); ctx.fill();
    }

    // Position-change toast beside the standings.
    if (G.posToastTime > 0 && G.posToast) {
      var pop = 1 + Math.max(0, G.posToastTime - 1.35) * 0.9;
      ctx.save();
      ctx.translate(1127, 300);
      ctx.scale(pop, pop);
      ctx.globalAlpha = LK.clamp(G.posToastTime, 0, 1);
      panel(ctx, -118, -21, 236, 42,
        G.posToastGood ? 'rgba(38,92,52,0.88)' : 'rgba(110,42,52,0.88)');
      text(ctx, G.posToast, 0, 1, 21, '#ffffff', 'center', 900);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Centre banner (lap calls, item hits, wrong way).
    if (G.bannerTime > 0 && G.banner) {
      var alpha = LK.clamp(G.bannerTime, 0, 1);
      ctx.globalAlpha = alpha;
      outlinedText(ctx, G.banner, 640, 118, 40, '#ffd23f');
      ctx.globalAlpha = 1;
    }
    if (G.wrongWay) {
      outlinedText(ctx, 'WRONG WAY!', 640, 176, 36, '#ff6b6b');
    }

    // Coach tip pill: one contextual line for a first race,
    // above the combo/slipstream pills and clear of the
    // standings. Fades over its last half second.
    if (G.coachTime > 0 && G.coachText) {
      ctx.save();
      ctx.globalAlpha = LK.clamp(G.coachTime / 0.5, 0, 1);
      panel(ctx, 300, 512, 680, 42, 'rgba(38,64,44,0.92)');
      ctx.strokeStyle = 'rgba(155,225,93,0.75)';
      ctx.lineWidth = 2.2;
      roundRect(ctx, 300, 512, 680, 42, 14); ctx.stroke();
      fitText(ctx, G.coachText, 640, 534, 16.5, '#eafff3', 'center', 800, 632);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Controls reminder on its own pill, so a kart passing under
    // the bottom edge never swallows the text; pause/mute buttons.
    ctx.fillStyle = 'rgba(23,18,51,0.72)';
    roundRect(ctx, 286, 682, 708, 30, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,92,0.4)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, 286, 682, 708, 30, 15); ctx.stroke();
    text(ctx, 'Arrows/WASD drive · Space item · Shift drift · R reset · P pause · M mute · V shake',
      640, 698, 15.5, 'rgba(255,247,230,0.92)', 'center', 600);
    panel(ctx, 1170, 232, 76, 40, 'rgba(23,18,51,0.6)');
    text(ctx, G.mode === 'pause' ? '▶' : '❚❚', 1208, 253, 20, '#fff7e6', 'center', 900);
    panel(ctx, 1082, 232, 76, 40, 'rgba(23,18,51,0.6)');
    text(ctx, LK.audio.muted ? 'MUTED' : 'SOUND', 1120, 253, 14, '#fff7e6', 'center', 900);
  };

  LK.hudButtons = [
    { id: 'mute', x: 1082, y: 232, w: 76, h: 40 },
    { id: 'pause', x: 1170, y: 232, w: 76, h: 40 }
  ];

  // ---------- title / select screen ----------
  LK.TITLE_LAYOUT = {
    swatchY: 238, swatchSize: 62, swatchGap: 92,
    cardY: 330, cardW: 392, cardH: 146, cardX: [40, 444, 848],
    modeButtons: [
      { id: 'single', label: 'SINGLE RACE', x: 122, y: 488, w: 210, h: 40 },
      { id: 'cup', label: '★ FESTIVAL CUP · 3 CIRCUITS', x: 344, y: 488, w: 300, h: 40 },
      { id: 'trial', label: '⏱ TIME TRIAL', x: 656, y: 488, w: 230, h: 40 },
      { id: 'difficulty', label: 'DIFFICULTY', x: 898, y: 488, w: 260, h: 40 }
    ],
    startButton: { x: 460, y: 538, w: 360, h: 60 }
  };

  function drawTrackCard(ctx, G, def, track, x, y, selected) {
    var L = LK.TITLE_LAYOUT;
    panel(ctx, x, y, L.cardW, L.cardH, selected ? 'rgba(66,42,110,0.92)' : 'rgba(23,18,51,0.78)');
    if (selected) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 4;
      roundRect(ctx, x, y, L.cardW, L.cardH, 16); ctx.stroke();
    }
    // Mini circuit outline from the real samples.
    var b = track.bounds;
    var scale = Math.min(128 / (b.maxX - b.minX), 116 / (b.maxY - b.minY));
    var ox = x + 76 - (b.minX + b.maxX) / 2 * scale;
    var oy = y + L.cardH / 2 - (b.minY + b.maxY) / 2 * scale;
    ctx.strokeStyle = '#fff7e6';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach(function (s, i) {
      if (i === 0) ctx.moveTo(ox + s.x * scale, oy + s.y * scale);
      else ctx.lineTo(ox + s.x * scale, oy + s.y * scale);
    });
    ctx.closePath(); ctx.stroke();
    if (track.shortcut) {
      [['rgba(23,18,51,0.9)', 6], ['#ffb84d', 3.4]].forEach(function (pass) {
        ctx.strokeStyle = pass[0];
        ctx.lineWidth = pass[1];
        ctx.lineCap = 'round';
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        track.shortcut.samples.forEach(function (s, i) {
          if (i === 0) ctx.moveTo(ox + s.x * scale, oy + s.y * scale);
          else ctx.lineTo(ox + s.x * scale, oy + s.y * scale);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }
    // Circuit name wraps onto two lines in the narrower card.
    var nameWords = def.name.split(' ');
    var nameLine1 = nameWords.slice(0, 2).join(' ');
    var nameLine2 = nameWords.slice(2).join(' ');
    text(ctx, nameLine1, x + 152, y + 34, 24, selected ? '#ffd23f' : '#fff7e6', 'left', 900);
    if (nameLine2) text(ctx, nameLine2, x + 152, y + 62, 24, selected ? '#ffd23f' : '#fff7e6', 'left', 900);
    // Wrap the tagline by hand into short lines.
    var words = def.tagline.split(' ');
    var line = '', lines = [];
    words.forEach(function (word) {
      if ((line + ' ' + word).length > 27) { lines.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    });
    lines.push(line);
    lines.slice(0, 3).forEach(function (ln, i) {
      text(ctx, ln, x + 152, y + 92 + i * 20, 15.5, 'rgba(255,247,230,0.88)', 'left', 600);
    });
    if (def.shortcut) {
      text(ctx, '★ dirt shortcut', x + 20, y + L.cardH - 16, 15, '#d9a45c', 'left', 900);
    }
    if (def.weather === 'snow') {
      text(ctx, '❄ snowfall', x + 20, y + L.cardH - 16, 15, '#bfe3ff', 'left', 900);
    }
    // Time Trial medal earned here (top-right of the card), and
    // in trial mode the gold target to beat on this circuit.
    var earnedMedal = G.trialMedals && G.trialMedals[def.id];
    if (earnedMedal) {
      ctx.fillStyle = LK.MEDAL_COLOUR[earnedMedal];
      ctx.beginPath(); ctx.arc(x + L.cardW - 30, y + 30, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(23,18,51,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, '★', x + L.cardW - 30, y + 31, 17, '#23233a', 'center', 900);
    }
    if (G.raceMode === 'trial') {
      text(ctx, '⏱ gold ' + LK.formatTime(LK.MEDALS[def.id].gold),
        x + L.cardW - 18, y + L.cardH - 16, 15, '#ffd23f', 'right', 900);
    }
  }

  LK.drawTitle = function (ctx, G) {
    // The chosen circuit, zoomed out, as the living backdrop.
    var b = G.track.bounds;
    var zoom = Math.max(LK.VIEW_W / (b.maxX - b.minX), LK.VIEW_H / (b.maxY - b.minY)) * 1.02;
    var saved = G.camera;
    G.camera = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, zoom: zoom };
    LK.drawWorld(ctx, G);
    G.camera = saved;
    var shade = ctx.createLinearGradient(0, 0, 0, LK.VIEW_H);
    shade.addColorStop(0, 'rgba(16,10,40,0.72)');
    shade.addColorStop(0.45, 'rgba(16,10,40,0.45)');
    shade.addColorStop(1, 'rgba(16,10,40,0.78)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, LK.VIEW_W, LK.VIEW_H);

    outlinedText(ctx, 'LANTERN KART', 640, 60, 68, '#ffd23f');
    outlinedText(ctx, 'GRAND PRIX', 640, 122, 50, '#ff8a5c');
    text(ctx, G.raceMode === 'trial'
      ? '⏱ Time Trial: solo against your ghost — five clean laps for a gold medal!'
      : 'Eight karts, five laps, three festival circuits. Grab a box, drift the bends, cross first!',
      640, 164, 20, '#fff7e6', 'center', 600);
    // Saved profile: races, wins, cups and achievement stars.
    if (G.profile && G.profile.races > 0) {
      text(ctx, '★ ' + G.profile.achievements.length + ' / ' + LK.ACHIEVEMENTS.length +
        ' achievements · ' + G.profile.wins + ' wins · ' + G.profile.cups + ' cups · ' +
        G.profile.races + ' races',
        1252, 34, 17, '#ffd6f2', 'right', 800);
    }

    var L = LK.TITLE_LAYOUT;
    text(ctx, 'YOUR KART', 640, L.swatchY - 52, 16, 'rgba(255,247,230,0.85)', 'center', 900);
    var totalW = LK.PLAYER_COLOURS.length * L.swatchGap;
    LK.PLAYER_COLOURS.forEach(function (colour, i) {
      var cx = 640 - totalW / 2 + L.swatchGap / 2 + i * L.swatchGap;
      var selected = i === G.colourIndex;
      ctx.fillStyle = selected ? 'rgba(255,210,63,0.28)' : 'rgba(23,18,51,0.55)';
      roundRect(ctx, cx - 40, L.swatchY - 40, 80, 80, 16); ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3.4;
        roundRect(ctx, cx - 40, L.swatchY - 40, 80, 80, 16); ctx.stroke();
      }
      var preview = {
        x: cx, y: L.swatchY, angle: -Math.PI / 2, steerVisual: 0,
        body: colour.body, trim: colour.trim, helmet: colour.helmet,
        golden: !!colour.locked,
        racerIndex: 0, boostTime: 0, drifting: false, driftDir: 0,
        shield: false, shieldPop: 0, starTime: 0, slideTime: 0, drafting: false
      };
      LK.drawKart(ctx, preview, G.time, 0.92);
      // The golden kart wears its lock until the achievements
      // are earned — a goal on the title screen, not a secret.
      if (colour.locked && !(LK.goldenUnlocked && LK.goldenUnlocked())) {
        ctx.fillStyle = 'rgba(16,10,40,0.45)';
        roundRect(ctx, cx - 40, L.swatchY - 40, 80, 80, 16); ctx.fill();
        text(ctx, '🔒', cx, L.swatchY - 8, 26, '#ffffff', 'center', 900);
        text(ctx, LK.GOLDEN_UNLOCK_ACHIEVEMENTS + ' ★ to unlock',
          cx, L.swatchY + 22, 12.5, '#ffd23f', 'center', 900);
      }
    });
    var pickedColour = LK.PLAYER_COLOURS[G.colourIndex];
    var colourLabel = pickedColour.label;
    if (pickedColour.locked && !(LK.goldenUnlocked && LK.goldenUnlocked())) {
      colourLabel += ' — locked: earn ' + LK.GOLDEN_UNLOCK_ACHIEVEMENTS +
        ' achievements (you have ' +
        (G.profile ? G.profile.achievements.length : 0) + ')';
    }
    text(ctx, colourLabel, 640, L.swatchY + 58, 18, '#ffd23f', 'center', 900);

    LK.TRACK_DEFS.forEach(function (def, i) {
      drawTrackCard(ctx, G, def, G.tracks[i], L.cardX[i], L.cardY,
        i === G.trackIndex && !G.cupMode);
    });

    // Mode toggle: one circuit, or the three-circuit Festival
    // Cup — plus the difficulty cycler (Chill / Festival /
    // Grand Prix), which always shows its current setting.
    L.modeButtons.forEach(function (button) {
      var isDiff = button.id === 'difficulty';
      var active = isDiff ||
        (button.id === 'trial' ? G.raceMode === 'trial'
          : button.id === 'cup' ? !!G.cupMode && G.raceMode !== 'trial'
          : !G.cupMode && G.raceMode !== 'trial');
      ctx.fillStyle = active ? 'rgba(138,47,94,0.95)' : 'rgba(23,18,51,0.72)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 20); ctx.fill();
      ctx.strokeStyle = active ? '#ffd23f' : 'rgba(255,190,92,0.5)';
      ctx.lineWidth = active ? 3.2 : 2;
      roundRect(ctx, button.x, button.y, button.w, button.h, 20); ctx.stroke();
      // The difficulty cycler names itself: a bare "FESTIVAL ▸"
      // reads as a mode, not as the difficulty setting it is.
      // Smaller type so "DIFFICULTY · GRAND PRIX ▸" fits the
      // same 260 px button as the other mode toggles.
      var label = isDiff
        ? 'DIFFICULTY · ' + LK.DIFFICULTIES[G.difficultyIndex == null ? 1 : G.difficultyIndex].label.toUpperCase() + ' ▸'
        : button.label;
      text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1,
        isDiff ? 15.5 : 18, active ? '#ffffff' : 'rgba(255,247,230,0.85)', 'center', 900);
    });

    var btn = L.startButton;
    var pulse = 1 + Math.sin(G.time * 4) * 0.015;
    ctx.save();
    ctx.translate(btn.x + btn.w / 2, btn.y + btn.h / 2);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e5484d';
    roundRect(ctx, -btn.w / 2, -btn.h / 2, btn.w, btn.h, 18); ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3.4;
    roundRect(ctx, -btn.w / 2, -btn.h / 2, btn.w, btn.h, 18); ctx.stroke();
    outlinedText(ctx, G.raceMode === 'trial' ? 'START TRIAL  ▶'
      : G.cupMode ? 'START CUP  ▶' : 'START RACE  ▶', 0, 2, 32, '#ffffff');
    ctx.restore();

    // Item legend so the tools read before the first box.
    var legendGap = 178;
    var legendX = 640 - (LK.ITEM_KEYS.length * legendGap) / 2;
    LK.ITEM_KEYS.forEach(function (key, i) {
      var lx = legendX + i * legendGap + 22;
      LK.drawItemIcon(ctx, key, lx, 634, 34);
      text(ctx, LK.ITEMS[key].label, lx + 25, 634, 13.5, '#fff7e6', 'left', 800);
    });
    text(ctx, 'Arrows / WASD drive · Space item · Shift drift · C cup · T trial · 1/2/3 difficulty · P pause · M mute · V shake · H coach ' +
      (G.coachEnabled ? 'on' : 'off') + ' · Enter start',
      640, 678, 15.5, 'rgba(255,247,230,0.85)', 'center', 600);
  };

  // ---------- countdown, pause, finish ----------
  LK.drawCountdown = function (ctx, G) {
    var remain = G.countdown; // 3.6 → 0, GO shown briefly after
    var number = Math.ceil(remain - 0.6);
    // Three lantern lights across the top.
    for (var i = 0; i < 3; i++) {
      var lx = 640 + (i - 1) * 92;
      var lit = remain <= 3.6 - i * 1.0;
      var go = remain <= 0.6;
      ctx.fillStyle = 'rgba(23,18,51,0.8)';
      ctx.beginPath(); ctx.arc(lx, 92, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,92,0.7)';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (lit) {
        var colour = go ? '#9be15d' : '#ff5a3c';
        var glow = ctx.createRadialGradient(lx, 92, 4, lx, 92, 44);
        glow.addColorStop(0, colour);
        glow.addColorStop(1, 'rgba(255,90,60,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(lx, 92, 44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = colour;
        ctx.beginPath(); ctx.ellipse(lx, 92, 19, 23, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (remain > 0.6) {
      var frac = remain - Math.floor(remain);
      var scale = 1 + frac * 0.35;
      ctx.save();
      ctx.translate(640, 300);
      ctx.scale(scale, scale);
      outlinedText(ctx, String(Math.max(1, number)), 0, 0, 150, '#ffd23f');
      ctx.restore();
      // Rocket-start rev meter: feather ↑ so the needle sits in
      // the green sweet zone at GO; the red end spins your wheels.
      var meterX = 440, meterW = 400, meterY = 578;
      panel(ctx, meterX - 18, meterY - 34, meterW + 36, 80, 'rgba(23,18,51,0.82)');
      text(ctx, 'ROCKET START — needle in the green at GO!',
        640, meterY - 16, 16, '#ffd6f2', 'center', 900);
      ctx.fillStyle = 'rgba(255,247,230,0.18)';
      roundRect(ctx, meterX, meterY, meterW, 20, 10); ctx.fill();
      ctx.fillStyle = 'rgba(155,225,93,0.85)';
      ctx.fillRect(meterX + meterW * LK.KART.startSweetLo, meterY,
        meterW * (LK.KART.startSweetHi - LK.KART.startSweetLo), 20);
      ctx.fillStyle = 'rgba(255,90,60,0.9)';
      ctx.fillRect(meterX + meterW * LK.KART.startOverRev, meterY,
        meterW * (1 - LK.KART.startOverRev), 20);
      var needleX = meterX + meterW * LK.clamp(G.startRev || 0, 0, 1);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(23,18,51,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(needleX - 8, meterY - 6);
      ctx.lineTo(needleX + 8, meterY - 6);
      ctx.lineTo(needleX, meterY + 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(needleX - 2, meterY, 4, 20);
      outlinedText(ctx, G.raceMode === 'trial'
        ? '⏱ TIME TRIAL  ·  ' + G.track.name + '  ·  ' + LK.TOTAL_LAPS +
          ' laps  ·  gold ' + LK.formatTime(LK.MEDALS[G.track.def.id].gold) +
          '  ·  solo + ghost'
        : (G.cup ? '★ CUP ROUND ' + (G.cup.round + 1) + ' / ' +
          LK.TRACK_DEFS.length + '  ·  ' : '') +
          G.track.name + '  ·  ' + LK.TOTAL_LAPS + ' laps  ·  8 karts  ·  ⚑ ' +
          LK.DIFFICULTIES[G.difficultyIndex == null ? 1 : G.difficultyIndex].label,
        640, 650, 23, '#fff7e6');
    } else {
      outlinedText(ctx, 'GO!', 640, 300, 150, '#9be15d');
    }
  };

  LK.PAUSE_BUTTONS = [
    { id: 'resume', label: 'Resume race', x: 490, y: 300, w: 300, h: 58 },
    { id: 'restart', label: 'Restart race', x: 490, y: 374, w: 300, h: 58 },
    { id: 'title', label: 'Back to title', x: 490, y: 448, w: 300, h: 58 }
  ];

  LK.drawPause = function (ctx, G) {
    ctx.fillStyle = 'rgba(16,10,40,0.62)';
    ctx.fillRect(0, 0, LK.VIEW_W, LK.VIEW_H);
    panel(ctx, 400, 132, 480, 486, 'rgba(23,18,51,0.92)');
    outlinedText(ctx, 'PAUSED', 640, 228, 52, '#ffd23f');
    text(ctx, G.track.name + ' · Lap ' +
      Math.min(G.karts.find(function (k) { return k.isPlayer; }).lap, LK.TOTAL_LAPS) +
      ' of ' + LK.TOTAL_LAPS + ' · ⚑ ' +
      LK.DIFFICULTIES[G.difficultyIndex == null ? 1 : G.difficultyIndex].label,
      640, 272, 19, 'rgba(255,247,230,0.9)', 'center', 600);
    LK.PAUSE_BUTTONS.forEach(function (button) {
      ctx.fillStyle = 'rgba(255,247,230,0.12)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,92,0.65)';
      ctx.lineWidth = 2.4;
      roundRect(ctx, button.x, button.y, button.w, button.h, 14); ctx.stroke();
      text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1,
        25, '#fff7e6', 'center', 800);
    });
    text(ctx, 'Arrows/WASD drive · Space item · Shift drift (hold for MAX tier)',
      640, 530, 15, 'rgba(255,247,230,0.8)', 'center', 600);
    // The systems a new racer meets mid-race, in one breath:
    // ghost pace, sector splits, rival personalities, toggles.
    // A Time Trial is solo, so its line talks medals, not rivals.
    text(ctx, '👻 Your best lap replays as a ghost · S1–S3 splits vs your best sectors',
      640, 554, 13.5, 'rgba(191,227,255,0.9)', 'center', 700);
    text(ctx, G.raceMode === 'trial'
      ? '⏱ Solo against the clock — gold pace is on the panel, chase that ghost'
      : 'Rivals race their personalities — Drifter, Gambler, Guardian, Rookie…',
      640, 574, 13.5, 'rgba(255,214,242,0.9)', 'center', 700);
    text(ctx, 'M sound ' + (LK.audio.muted ? 'off' : 'on') +
      ' · V shake ' + (G.shakeEnabled === false ? 'off' : 'on') +
      ' · H coach ' + (G.coachEnabled ? 'on' : 'off') +
      ' · Gold chevrons = boost pads',
      640, 594, 13.5, 'rgba(255,247,230,0.8)', 'center', 700);
  };

  // Results text for one kart: a real finish time once crossed,
  // otherwise the estimated gap still to run and the current lap —
  // never the shared race clock dressed up as a finish time.
  function resultText(G, kart) {
    if (kart.finishTime != null) return LK.formatTime(kart.finishTime);
    var remaining = Math.max(0, LK.TOTAL_LAPS * G.track.length - kart.progress);
    var gap = remaining / 360; // seconds at a typical racing pace
    return '+' + gap.toFixed(1) + 's · Lap ' + Math.min(kart.lap, LK.TOTAL_LAPS);
  }

  LK.FINISH_BUTTONS = [
    { id: 'again', label: 'Race again', x: 300, y: 618, w: 260, h: 58 },
    { id: 'title', label: 'Title screen', x: 720, y: 618, w: 260, h: 58 }
  ];

  // Your race report, under the results/medal table: the
  // lap-by-lap strip (best lap starred) and the numbers that
  // tell the story of the race — top speed, overtakes, items
  // fired, pads hit. Trial swaps in drift numbers, since a
  // solo run has no one to overtake and no pads to hit.
  function drawRaceReport(ctx, G, player, x, y, w) {
    var stats = G.raceStats || {};
    ctx.strokeStyle = 'rgba(255,190,92,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
    text(ctx, 'YOUR RACE REPORT', x, y + 17, 14, '#ffd23f', 'left', 900);
    var kmh = Math.round((stats.topSpeed || 0) * 0.32);
    text(ctx, kmh > 0 ? 'top ' + kmh + ' km/h' : '', x + w, y + 17, 14,
      'rgba(255,247,230,0.85)', 'right', 800);
    var laps = player.lapTimes || [];
    var best = null;
    laps.forEach(function (t) { if (best == null || t < best) best = t; });
    var gap = 6;
    var boxW = (w - gap * (LK.TOTAL_LAPS - 1)) / LK.TOTAL_LAPS;
    for (var i = 0; i < LK.TOTAL_LAPS; i++) {
      var bx = x + i * (boxW + gap);
      var isBest = laps[i] != null && laps[i] === best;
      ctx.fillStyle = isBest ? 'rgba(255,210,63,0.28)' : 'rgba(255,247,230,0.10)';
      roundRect(ctx, bx, y + 25, boxW, 36, 9); ctx.fill();
      if (isBest) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 2;
        roundRect(ctx, bx, y + 25, boxW, 36, 9); ctx.stroke();
      }
      text(ctx, 'L' + (i + 1) + (isBest ? ' ★' : ''), bx + boxW / 2, y + 37,
        11.5, isBest ? '#ffd23f' : 'rgba(255,247,230,0.7)', 'center', 900);
      text(ctx, laps[i] != null ? LK.formatTime(laps[i]) : '--:--.-',
        bx + boxW / 2, y + 53, 14.5,
        isBest ? '#ffffff' : 'rgba(255,247,230,0.92)', 'center', 800);
    }
    var line = G.raceMode === 'trial'
      ? (stats.driftBoosts || 0) + ' drift boosts · best combo ×' +
        Math.max(1, stats.maxCombo || 1) + ' · ' +
        (stats.spins ? stats.spins + ' spin' + (stats.spins > 1 ? 's' : '') : 'clean run')
      : '▲ ' + (stats.overtakes || 0) + ' overtakes · ' +
        (stats.itemsUsed || 0) + ' items · ' + (stats.pads || 0) + ' pads · ' +
        (stats.driftBoosts || 0) + ' drift boosts';
    fitText(ctx, line, x + w / 2, y + 78, 15, 'rgba(255,214,242,0.95)',
      'center', 800, w - 4);
  }

  LK.drawFinish = function (ctx, G) {
    ctx.fillStyle = 'rgba(16,10,40,0.58)';
    ctx.fillRect(0, 0, LK.VIEW_W, LK.VIEW_H);
    var player = G.karts.find(function (k) { return k.isPlayer; });
    var cupFinal = G.cup && G.cup.round >= LK.TRACK_DEFS.length - 1;
    var champion = cupFinal && LK.cupChampion ? LK.cupChampion() : null;
    var trial = G.raceMode === 'trial' ? G.trialResult : null;
    var headline = trial
      ? (trial.medal
        ? '★ ' + LK.MEDAL_LABEL[trial.medal].toUpperCase() + ' MEDAL! ★'
        : '⏱ TIME TRIAL — ' +
          (player.finishTime - LK.MEDALS[G.track.def.id].bronze).toFixed(1) +
          's from bronze')
      : champion
      ? (champion.isPlayer ? '★ CUP CHAMPION! ★' : champion.name + ' wins the Festival Cup')
      : G.cup ? 'Cup round ' + (G.cup.round + 1) + ' — ' + LK.ordinal(player.position) + ' place!'
      : player.position === 1 ? 'YOU WIN THE GRAND PRIX!'
      : player.position <= 3 ? 'On the podium — ' + LK.ordinal(player.position) + ' place!'
      : 'Finished ' + LK.ordinal(player.position) + ' of ' + LK.RACER_COUNT;
    outlinedText(ctx, headline, 640, 58, 50, '#ffd23f');
    text(ctx, G.track.name + ' · your time ' + LK.formatTime(player.finishTime) +
      ' · best lap ' + LK.formatTime(player.bestLap) +
      (G.bestLapStored ? ' · track best ' + LK.formatTime(G.bestLapStored) : ''),
      640, 104, 20, '#fff7e6', 'center', 600);
    if (G.newAchievements && G.newAchievements.length) {
      text(ctx, '★ Unlocked: ' + G.newAchievements.map(function (a) { return a.label; }).join('  ·  '),
        640, 132, 18, '#ffd6f2', 'center', 900);
    }

    if (cupFinal && champion) {
      // The podium below is this race's top three; the champion is
      // decided on total cup points and may not be standing on it.
      text(ctx, 'Podium: this race’s top three · Cup champion: ' + champion.name +
        ' (' + (G.cup.points[champion.racerIndex] || 0) + ' pts)',
        436, 168, 18, 'rgba(255,247,230,0.92)', 'center', 700);
    }

    // Podium: 2nd, 1st, 3rd blocks with the karts parked on top.
    var order = [1, 0, 2];
    var heights = [132, 188, 100];
    var baseY = 576;
    order.forEach(function (placeIndex, column) {
      var kart = G.standings[placeIndex];
      if (!kart) return;
      var bx = 150 + column * 196;
      var bh = heights[column];
      var grad = ctx.createLinearGradient(bx, baseY - bh, bx, baseY);
      grad.addColorStop(0, ['#c0c8d8', '#ffd23f', '#d99a5c'][column]);
      grad.addColorStop(1, ['#8a94a8', '#d9a41f', '#a9713f'][column]);
      ctx.fillStyle = grad;
      roundRect(ctx, bx, baseY - bh, 184, bh, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(23,18,51,0.5)';
      ctx.lineWidth = 2.4;
      roundRect(ctx, bx, baseY - bh, 184, bh, 10); ctx.stroke();
      outlinedText(ctx, String(placeIndex + 1), bx + 92, baseY - bh / 2, 64, '#ffffff');
      // The winner's kart bounces on its block under a golden
      // trophy; the other two sit still and applaud politely.
      var bounce = placeIndex === 0 ? Math.abs(Math.sin(G.time * 3.2)) * 13 : 0;
      var parked = {
        x: bx + 92, y: baseY - bh - 44 - bounce, angle: -Math.PI / 2, steerVisual: 0,
        body: kart.body, trim: kart.trim, helmet: kart.helmet, golden: !!kart.golden,
        racerIndex: kart.racerIndex, boostTime: 0, drifting: false, driftDir: 0,
        shield: false, shieldPop: 0, starTime: placeIndex === 0 ? 2 : 0
      };
      LK.drawKart(ctx, parked, G.time, 1.25);
      if (placeIndex === 0) {
        var tx = bx + 92, ty = baseY - bh - 172 - bounce * 0.6;
        ctx.save();
        ctx.translate(tx, ty);
        var trophyGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
        trophyGlow.addColorStop(0, 'rgba(255,225,120,0.75)');
        trophyGlow.addColorStop(1, 'rgba(255,190,60,0)');
        ctx.fillStyle = trophyGlow;
        ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d9a41f';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(-26, -8, 13, Math.PI * 0.4, Math.PI * 1.45); ctx.stroke();
        ctx.beginPath(); ctx.arc(26, -8, 13, -Math.PI * 0.45, Math.PI * 0.6); ctx.stroke();
        var cupGrad = ctx.createLinearGradient(-24, -26, 24, 22);
        cupGrad.addColorStop(0, '#ffe98a');
        cupGrad.addColorStop(0.55, '#ffd23f');
        cupGrad.addColorStop(1, '#d9a41f');
        ctx.fillStyle = cupGrad;
        ctx.beginPath();
        ctx.moveTo(-24, -26); ctx.lineTo(24, -26);
        ctx.quadraticCurveTo(23, 12, 6, 18);
        ctx.lineTo(6, 28); ctx.lineTo(16, 28); ctx.lineTo(16, 36);
        ctx.lineTo(-16, 36); ctx.lineTo(-16, 28); ctx.lineTo(-6, 28);
        ctx.lineTo(-6, 18);
        ctx.quadraticCurveTo(-23, 12, -24, -26);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(146,90,0,0.8)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#fff7d6';
        ctx.beginPath();
        for (var tp = 0; tp < 10; tp++) {
          var ta = -Math.PI / 2 + tp * Math.PI / 5;
          var tr = tp % 2 ? 4.6 : 10.5;
          var tpx = Math.cos(ta) * tr, tpy = -6 + Math.sin(ta) * tr;
          if (tp === 0) ctx.moveTo(tpx, tpy); else ctx.lineTo(tpx, tpy);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      text(ctx, kart.name, bx + 92, baseY - bh - (placeIndex === 0 ? 122 : 104), 24,
        kart.isPlayer ? '#ffd23f' : '#fff7e6', 'center', 900);
      text(ctx, resultText(G, kart),
        bx + 92, baseY + 24, 18, 'rgba(255,247,230,0.9)', 'center', 600);
    });

    if (trial) {
      // Medal table: targets, your total, the gap to gold (or
      // the margin under it) and your stored best on this
      // circuit — the whole chase on one panel.
      var medalTargets = LK.MEDALS[G.track.def.id];
      panel(ctx, 772, 150, 430, 426, 'rgba(66,42,110,0.92)');
      text(ctx, '⏱ TIME TRIAL MEDALS', 796, 190, 24, '#ffd6f2', 'left', 900);
      LK.MEDAL_ORDER.forEach(function (medal, i) {
        var my = 238 + i * 50;
        var earned = trial.medal === medal;
        if (earned) {
          ctx.fillStyle = 'rgba(255,210,63,0.22)';
          roundRect(ctx, 788, my - 24, 398, 48, 12); ctx.fill();
        }
        ctx.fillStyle = LK.MEDAL_COLOUR[medal];
        ctx.beginPath(); ctx.arc(830, my, 17, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(23,18,51,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, '★', 830, my + 1, 19, '#23233a', 'center', 900);
        text(ctx, LK.MEDAL_LABEL[medal] + (earned ? ' — yours!' : ''),
          862, my + 1, 23, earned ? '#ffd23f' : '#fff7e6', 'left', 900);
        text(ctx, LK.formatTime(medalTargets[medal]), 1178, my + 1, 23,
          LK.MEDAL_COLOUR[medal], 'right', 900);
      });
      var goldGap = trial.time - medalTargets.gold;
      text(ctx, 'Your time  ' + LK.formatTime(trial.time) +
        (trial.newBest ? '  ★ new best!' : ''),
        987, 398, 24, '#ffffff', 'center', 900);
      text(ctx, goldGap <= 0
        ? Math.abs(goldGap).toFixed(1) + 's under gold — festival legend!'
        : goldGap.toFixed(1) + 's from gold — chase that ghost!',
        987, 430, 19, goldGap <= 0 ? '#9be15d' : '#ffd6f2', 'center', 800);
      text(ctx, 'Your best here: ' + LK.formatTime(trial.best) +
        ' · best lap ' + LK.formatTime(player.bestLap),
        987, 458, 17, 'rgba(255,247,230,0.88)', 'center', 700);
      drawRaceReport(ctx, G, player, 788, 488, 398);
    } else {
    // Full results table. In the cup it carries championship points
    // (this race's haul and the running total) and sorts by total
    // points in every round, so the championship leader reads first.
    panel(ctx, 772, 150, 430, 426, 'rgba(23,18,51,0.88)');
    text(ctx, cupFinal ? '★ FINAL CUP STANDINGS'
      : G.cup ? '★ CUP STANDINGS · ROUND ' + (G.cup.round + 1) + ' / ' + LK.TRACK_DEFS.length
      : 'RESULTS', 796, 184, 22, '#ffd23f', 'left', 900);
    text(ctx, G.cup ? 'PTS' : 'TIME', 1178, 184, 16, 'rgba(255,247,230,0.7)', 'right', 800);
    var tableRows = G.standings.slice();
    if (G.cup && LK.cupRowCompare) tableRows.sort(LK.cupRowCompare(G.cup));
    tableRows.forEach(function (kart, i) {
      var ry = 216 + i * 35;
      if (kart.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,63,0.2)';
        roundRect(ctx, 788, ry - 17, 398, 34, 10); ctx.fill();
      }
      text(ctx, String(i + 1), 812, ry, 24, i === 0 ? '#ffd23f' : '#fff7e6', 'center', 900);
      ctx.fillStyle = kart.body;
      ctx.beginPath(); ctx.arc(846, ry, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, kart.name + (kart.isPlayer ? ' (you)' : '') +
        (kart.trait && !kart.isPlayer ? ' · ' + kart.trait : ''), 868, ry, 20,
        kart.isPlayer ? '#ffd23f' : '#fff7e6', 'left', 800);
      if (G.cup) {
        var haul = G.cup.lastPoints ? (G.cup.lastPoints[kart.racerIndex] || 0) : 0;
        text(ctx, '+' + haul + '  →  ' + (G.cup.points[kart.racerIndex] || 0),
          1178, ry, 20, kart.isPlayer ? '#ffd6f2' : 'rgba(255,247,230,0.92)', 'right', 800);
      } else {
        text(ctx, resultText(G, kart),
          1178, ry, 20, 'rgba(255,247,230,0.92)', 'right', 600);
      }
    });
    drawRaceReport(ctx, G, player, 788, 488, 398);
    }

    LK.FINISH_BUTTONS.forEach(function (button) {
      ctx.fillStyle = button.id === 'again' ? '#e5484d' : 'rgba(255,247,230,0.14)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 15); ctx.fill();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2.6;
      roundRect(ctx, button.x, button.y, button.w, button.h, 15); ctx.stroke();
      var label = button.label;
      if (button.id === 'again' && trial) label = 'Run it again ▶';
      if (button.id === 'again' && G.cup) {
        label = G.cup.round < LK.TRACK_DEFS.length - 1
          ? 'Next: ' + LK.TRACK_DEFS[G.cup.round + 1].name.split(' ').slice(0, 2).join(' ') + ' ▶'
          : 'Race the cup again';
      }
      text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1,
        23, '#ffffff', 'center', 900);
    });
  };

  // One entry point: main.js sets G.mode, render paints it.
  LK.render = function (ctx, G) {
    if (G.mode === 'title') {
      LK.drawTitle(ctx, G);
      return;
    }
    LK.drawWorld(ctx, G);
    if (G.mode === 'countdown') {
      LK.drawHud(ctx, G);
      LK.drawCountdown(ctx, G);
    } else if (G.mode === 'race') {
      LK.drawHud(ctx, G);
    } else if (G.mode === 'pause') {
      LK.drawHud(ctx, G);
      LK.drawPause(ctx, G);
    } else if (G.mode === 'finish') {
      LK.drawFinish(ctx, G);
    }
  };
})();
