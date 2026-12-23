// track.js — the three festival circuits and everything geometric.
// A track is a closed Catmull-Rom spline through hand-placed control
// points, resampled evenly. Progress, laps, AI steering, the minimap
// and off-road slowdown all read from those samples, so they can never
// disagree with the painted road. The static scenery is pre-rendered
// once to an offscreen canvas; the race only blits it.
(function () {
  'use strict';
  var LK = window.LK;

  LK.TRACK_DEFS = [
    {
      id: 'harbour',
      name: 'Lantern Harbour Loop',
      tagline: 'Sunset S-curves past the harbour lanterns. Learn the racing line.',
      width: 156,
      startPoint: [980, 1320],
      points: [
        [520, 1320], [980, 1320], [1420, 1270], [1760, 1140], [1990, 890],
        [2060, 610], [1910, 380], [1600, 295], [1350, 435], [1120, 330],
        [900, 175], [615, 220], [420, 435], [525, 705], [375, 955], [385, 1185]
      ],
      shortcut: null,
      palette: {
        grassA: '#79b657', grassB: '#6cab4e', patch: '#8ac46a',
        asphalt: '#4a4a58', asphaltEdge: '#f7f3e8', curbA: '#e5484d', curbB: '#fff7e6',
        centre: '#ffe9a8', water: '#2e8fb8', sand: '#f2d492', tree: '#2f7d4f',
        treeDark: '#256b41', trunk: '#7a4a2b', lantern: '#ffb84d', sky: '#ffd9a0'
      },
      ponds: [[1050, 760, 300, 190], [2050, 1400, 360, 150]],
      weather: 'petals', theme: 'harbour',
      // Boost pads on the straights: home straight, the fast
      // eastern run, the harbour bend exit, and the run home.
      pads: [0.04, 0.40, 0.60, 0.94],
      seed: 1234
    },
    {
      id: 'pine',
      name: 'Moonlit Pine Shortcut',
      tagline: 'A night hairpin with a dirt shortcut through the pines.',
      width: 150,
      startPoint: [1010, 1320],
      points: [
        [470, 1320], [1010, 1320], [1460, 1240], [1705, 1095], [2055, 800],
        [1705, 500], [1500, 280], [1050, 345], [760, 210], [470, 335],
        [360, 660], [485, 985], [405, 1180]
      ],
      // Dirt chord across the eastern hairpin: much shorter than the
      // paved loop, but narrow and capped at dirt speed.
      shortcut: { points: [[1705, 1095], [1652, 800], [1705, 500]], width: 78 },
      palette: {
        grassA: '#2e5d4b', grassB: '#28523f', patch: '#386b55',
        asphalt: '#3c3f52', asphaltEdge: '#dfe8ff', curbA: '#7fd8ff', curbB: '#fff7e6',
        centre: '#bfe3ff', water: '#1d4e6e', sand: '#8a7a5c', tree: '#1d4d38',
        treeDark: '#163d2c', trunk: '#5c3a22', lantern: '#ffd23f', sky: '#bfe3ff'
      },
      ponds: [[1010, 800, 330, 210]],
      weather: 'fireflies', theme: 'pine',
      // The 0.34 pad sits on the paved hairpin exit: dirt
      // shortcut takers miss it, which is part of the gamble.
      // The 0.47 pad is on the top straight, clear of the 0.52
      // item-box row (the two used to overlap).
      pads: [0.13, 0.34, 0.47, 0.80],
      seed: 987
    },
    {
      id: 'bamboo',
      name: 'Snowfall Bamboo Ridge',
      tagline: 'A snowy chicane through the bamboo. Brake early, drift the ridge.',
      width: 150,
      startPoint: [1000, 1340],
      // Long home straight, a fast eastern climb, then the ridge
      // chicane across the top (left-right-left) and a tight western
      // hairpin home. No shortcut: the chicane is the gamble.
      points: [
        [500, 1340], [1000, 1340], [1500, 1280], [1850, 1120], [2050, 850],
        [1880, 580], [1550, 470], [1280, 620], [1020, 430], [760, 560],
        [520, 380], [360, 640], [430, 950], [360, 1180]
      ],
      shortcut: null,
      palette: {
        grassA: '#dfe9f2', grassB: '#cfdfec', patch: '#eef5fa',
        asphalt: '#4b5568', asphaltEdge: '#ffffff', curbA: '#e5484d', curbB: '#fff7e6',
        centre: '#bfe3ff', water: '#a8d4e6', sand: '#cfe0ea', tree: '#2e8b6e',
        treeDark: '#1f6b52', trunk: '#4a7a5c', lantern: '#ff9ecf', sky: '#bfe3ff'
      },
      ponds: [[1180, 920, 300, 180], [620, 820, 190, 130]],
      weather: 'snow', theme: 'snow',
      pads: [0.04, 0.32, 0.72, 0.94],
      seed: 4242
    }
  ];

  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }

  // Resample the spline to roughly even spacing (~13 px) and record
  // heading, normal and cumulative distance for every sample.
  function sampleSpline(points) {
    var raw = [];
    var n = points.length;
    for (var i = 0; i < n; i++) {
      var p0 = points[(i - 1 + n) % n], p1 = points[i];
      var p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      for (var s = 0; s < 40; s++) raw.push(catmullRom(p0, p1, p2, p3, s / 40));
    }
    var samples = [];
    var acc = 0, last = raw[0];
    samples.push({ x: raw[0][0], y: raw[0][1], dist: 0 });
    for (var j = 1; j <= raw.length; j++) {
      var p = raw[j % raw.length];
      var d = Math.hypot(p[0] - last[0], p[1] - last[1]);
      acc += d;
      if (acc >= 13 && j < raw.length) {
        samples.push({ x: p[0], y: p[1], dist: 0 });
        acc = 0; last = p;
      }
    }
    var total = 0;
    for (var k = 0; k < samples.length; k++) {
      var a = samples[k], b = samples[(k + 1) % samples.length];
      a.dist = total;
      total += Math.hypot(b.x - a.x, b.y - a.y);
      var prev = samples[(k - 1 + samples.length) % samples.length];
      a.angle = Math.atan2(b.y - prev.y, b.x - prev.x);
      a.nx = -Math.sin(a.angle); a.ny = Math.cos(a.angle);
    }
    return { samples: samples, length: total };
  }

  function samplePolyline(points, spacing) {
    var out = [{ x: points[0][0], y: points[0][1], dist: 0 }];
    var total = 0;
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i];
      var segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      var steps = Math.max(1, Math.round(segLen / spacing));
      for (var s = 1; s <= steps; s++) {
        var t = s / steps;
        out.push({ x: LK.lerp(a[0], b[0], t), y: LK.lerp(a[1], b[1], t), dist: total + segLen * t });
      }
      total += segLen;
    }
    return { samples: out, length: total };
  }

  // Nearest centreline sample to (x, y). With a hint index only a
  // window around it is searched (the race calls this every frame for
  // eight karts); without one the whole loop is scanned.
  LK.nearestOnTrack = function (track, x, y, hint) {
    var samples = track.samples, n = samples.length;
    var best = -1, bestD2 = Infinity;
    var i, s, dx, dy, d2;
    if (hint == null || hint < 0) {
      for (i = 0; i < n; i++) {
        s = samples[i]; dx = x - s.x; dy = y - s.y; d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
    } else {
      for (var off = -22; off <= 22; off++) {
        i = (hint + off + n * 2) % n;
        s = samples[i]; dx = x - s.x; dy = y - s.y; d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
    }
    s = samples[best];
    return {
      index: best,
      dist: Math.sqrt(bestD2),
      lateral: (x - s.x) * s.nx + (y - s.y) * s.ny,
      along: s.dist
    };
  };

  // Point at a distance along the lap (wrapping), offset sideways.
  LK.pointAt = function (track, along, lateral) {
    var len = track.length;
    var d = ((along % len) + len) % len;
    var samples = track.samples;
    var lo = 0, hi = samples.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (samples[mid].dist <= d) lo = mid; else hi = mid - 1;
    }
    var a = samples[lo], b = samples[(lo + 1) % samples.length];
    var seg = ((b.dist - a.dist) + len) % len || 1;
    var t = LK.clamp((d - a.dist) / seg, 0, 1);
    var x = LK.lerp(a.x, b.x, t), y = LK.lerp(a.y, b.y, t);
    var angle = a.angle + LK.angleDelta(a.angle, b.angle) * t;
    return {
      x: x - Math.sin(angle) * lateral,
      y: y + Math.cos(angle) * lateral,
      angle: angle
    };
  };

  // Which surface is under a point, and how far along the lap it is.
  // The dirt shortcut reports progress interpolated between its entry
  // and exit, so taking it still counts laps correctly.
  LK.surfaceAt = function (track, x, y, hint) {
    var near = LK.nearestOnTrack(track, x, y, hint);
    var result = { surface: 'grass', near: near, along: near.along };
    if (near.dist <= track.halfWidth) result.surface = 'asphalt';
    if (track.shortcut) {
      var sc = track.shortcut, bestD2 = Infinity, bestT = 0;
      for (var i = 0; i < sc.samples.length; i++) {
        var s = sc.samples[i];
        var dx = x - s.x, dy = y - s.y, d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestT = s.dist / sc.length; }
      }
      if (Math.sqrt(bestD2) <= sc.halfWidth && result.surface !== 'asphalt') {
        var span = ((sc.toAlong - sc.fromAlong) + track.length) % track.length;
        result.surface = 'dirt';
        result.along = (sc.fromAlong + span * bestT) % track.length;
        result.shortcutT = bestT;
        // Keep the sampler hint travelling with the kart, or it would
        // still be pointing at the entry when the kart exits.
        var n = track.samples.length;
        var spanIndex = ((sc.toIndex - sc.fromIndex) + n) % n;
        result.near = {
          index: Math.round(sc.fromIndex + spanIndex * bestT) % n,
          dist: near.dist, lateral: near.lateral, along: result.along
        };
      }
    }
    return result;
  };

  LK.buildTrack = function (def) {
    var sampled = sampleSpline(def.points);
    // Rotate the sample ring so sample zero — the finish line and
    // grid — sits mid-straight, not on the spline's first control
    // point where the road is already bending.
    var startIndex = 0, startD2 = Infinity;
    sampled.samples.forEach(function (s, i) {
      var dx = s.x - def.startPoint[0], dy = s.y - def.startPoint[1];
      if (dx * dx + dy * dy < startD2) { startD2 = dx * dx + dy * dy; startIndex = i; }
    });
    sampled.samples = sampled.samples.slice(startIndex).concat(sampled.samples.slice(0, startIndex));
    var dist = 0;
    sampled.samples.forEach(function (s, i) {
      s.dist = dist;
      var next = sampled.samples[(i + 1) % sampled.samples.length];
      dist += Math.hypot(next.x - s.x, next.y - s.y);
    });
    sampled.length = dist;
    var track = {
      def: def, name: def.name, width: def.width, halfWidth: def.width / 2,
      samples: sampled.samples, length: sampled.length, palette: def.palette,
      weather: def.weather || 'petals', theme: def.theme || 'harbour'
    };
    if (def.shortcut) {
      var line = samplePolyline(def.shortcut.points, 13);
      var from = LK.nearestOnTrack(track, def.shortcut.points[0][0], def.shortcut.points[0][1]);
      var lastPt = def.shortcut.points[def.shortcut.points.length - 1];
      var to = LK.nearestOnTrack(track, lastPt[0], lastPt[1]);
      track.shortcut = {
        samples: line.samples, length: line.length,
        halfWidth: def.shortcut.width / 2,
        fromAlong: from.along, toAlong: to.along,
        fromIndex: from.index, toIndex: to.index
      };
    }
    // Item box rows: three across the road, four times a lap, plus one
    // tempting box halfway down the shortcut.
    track.itemSpots = [];
    [0.07, 0.3, 0.52, 0.74].forEach(function (frac) {
      [-0.62, 0, 0.62].forEach(function (lat) {
        var p = LK.pointAt(track, track.length * frac, lat * track.halfWidth);
        track.itemSpots.push({ x: p.x, y: p.y });
      });
    });
    if (track.shortcut) {
      var mid = track.shortcut.samples[Math.floor(track.shortcut.samples.length / 2)];
      track.itemSpots.push({ x: mid.x, y: mid.y });
    }
    // Lantern boost pads (config.js): four chevron strips per
    // circuit at hand-picked straight fractions, alternating
    // sides of the racing line so hitting every one is a line
    // choice, not a freebie. Angle is the road heading there,
    // so the trigger rectangle and the painted chevrons agree.
    track.boostPads = (def.pads || []).map(function (frac, i) {
      var lateral = [-0.42, 0.40, -0.40, 0.42][i % 4] * track.halfWidth;
      var p = LK.pointAt(track, track.length * frac, lateral);
      return { x: p.x, y: p.y, angle: p.angle, frac: frac, lateral: lateral };
    });
    // Starting grid: four rows of two, staggered, behind the line.
    track.gridSlots = [];
    for (var row = 0; row < 4; row++) {
      for (var col = 0; col < 2; col++) {
        var slot = LK.pointAt(track, -64 - row * 82 - col * 34, (col === 0 ? -1 : 1) * track.halfWidth * 0.48);
        track.gridSlots.push(slot);
      }
    }
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    track.samples.forEach(function (s) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
      minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
    });
    track.bounds = { minX: minX - 430, minY: minY - 400, maxX: maxX + 430, maxY: maxY + 400 };
    track.canvas = prerenderTrack(track);
    return track;
  };

  function strokeSamples(ctx, samples, width, colour, closed) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (var i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
    if (closed) ctx.closePath();
    ctx.stroke();
  }

  // A bamboo cluster for the snowy ridge: green stalks with node
  // rings and a dusting of snow on the leaves.
  function drawBamboo(ctx, pal, x, y, r, rng) {
    ctx.fillStyle = 'rgba(70,100,140,0.20)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.4, r, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    for (var i = 0; i < 7; i++) {
      var a = (i / 7) * Math.PI * 2 + rng() * 0.6;
      var bx = x + Math.cos(a) * r * 0.55, by = y + Math.sin(a) * r * 0.55;
      ctx.strokeStyle = i % 2 ? pal.tree : pal.treeDark;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by + r * 0.5); ctx.lineTo(bx + (rng() - 0.5) * 8, by - r * 0.55); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx - 3, by); ctx.lineTo(bx + 3, by); ctx.stroke();
      ctx.fillStyle = pal.tree;
      ctx.beginPath(); ctx.ellipse(bx, by - r * 0.6, r * 0.34, r * 0.2, a, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(bx - 2, by - r * 0.68, r * 0.24, r * 0.12, a, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawTree(ctx, pal, x, y, r, rng, snowy) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.35, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.trunk;
    ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, Math.PI * 2); ctx.fill();
    var blobs = 5;
    for (var i = 0; i < blobs; i++) {
      var a = (i / blobs) * Math.PI * 2 + rng() * 0.7;
      var bx = x + Math.cos(a) * r * 0.45, by = y + Math.sin(a) * r * 0.45;
      ctx.fillStyle = i % 2 ? pal.tree : pal.treeDark;
      ctx.beginPath(); ctx.arc(bx, by, r * (0.52 + rng() * 0.2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = pal.tree;
    ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.2, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = snowy ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * (snowy ? 0.42 : 0.28), 0, Math.PI * 2); ctx.fill();
    if (snowy) {
      ctx.beginPath(); ctx.arc(x + r * 0.25, y - r * 0.1, r * 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawLanternPost(ctx, pal, x, y, rng) {
    var glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
    glow.addColorStop(0, 'rgba(255,190,92,0.55)');
    glow.addColorStop(1, 'rgba(255,190,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2f1d';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    var warm = ['#ffb84d', '#ff8a5c', '#ffd23f', '#ff7d9c'][Math.floor(rng() * 4)];
    ctx.fillStyle = warm;
    ctx.beginPath(); ctx.ellipse(x, y, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(122,58,0,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff7e6';
    ctx.beginPath(); ctx.arc(x - 3, y - 4, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Paint the whole circuit once: grass, ponds, dirt shortcut, curbs,
  // asphalt, centre dashes, chequered finish, grid slots, item pads,
  // lanterns, trees, flowers and the start-line grandstand.
  function prerenderTrack(track) {
    var def = track.def, pal = track.palette;
    var b = track.bounds;
    var canvas = document.createElement('canvas');
    canvas.width = Math.ceil(b.maxX - b.minX);
    canvas.height = Math.ceil(b.maxY - b.minY);
    var ctx = canvas.getContext('2d');
    ctx.translate(-b.minX, -b.minY);
    var rng = LK.makeRng(def.seed);

    ctx.fillStyle = pal.grassA;
    ctx.fillRect(b.minX, b.minY, canvas.width, canvas.height);
    // Mown stripes and soft meadow patches.
    ctx.save();
    ctx.translate((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
    ctx.rotate(0.5);
    for (var stripe = -14; stripe < 14; stripe++) {
      if (stripe % 2 === 0) continue;
      ctx.fillStyle = pal.grassB;
      ctx.fillRect(stripe * 190, -2200, 190, 4400);
    }
    ctx.restore();
    for (var patch = 0; patch < 90; patch++) {
      var px = b.minX + rng() * canvas.width, py = b.minY + rng() * canvas.height;
      ctx.fillStyle = pal.patch;
      ctx.globalAlpha = 0.25 + rng() * 0.3;
      ctx.beginPath();
      ctx.ellipse(px, py, 60 + rng() * 170, 40 + rng() * 100, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ponds with sandy rims and a few sparkle ripples.
    def.ponds.forEach(function (pond) {
      ctx.fillStyle = pal.sand;
      ctx.beginPath(); ctx.ellipse(pond[0], pond[1], pond[2] + 26, pond[3] + 22, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.water;
      ctx.beginPath(); ctx.ellipse(pond[0], pond[1], pond[2], pond[3], 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      for (var r = 0; r < 7; r++) {
        var rx = pond[0] + (rng() - 0.5) * pond[2] * 1.3;
        var ry = pond[1] + (rng() - 0.5) * pond[3] * 1.2;
        ctx.beginPath(); ctx.arc(rx, ry, 14 + rng() * 26, 0.2, 2.4); ctx.stroke();
      }
    });

    // Dirt shortcut under the asphalt joins.
    if (track.shortcut) {
      strokeSamples(ctx, track.shortcut.samples, track.shortcut.halfWidth * 2 + 14, '#8a6a45', false);
      strokeSamples(ctx, track.shortcut.samples, track.shortcut.halfWidth * 2, '#b08954', false);
      ctx.fillStyle = 'rgba(90,64,36,0.5)';
      track.shortcut.samples.forEach(function (s, i) {
        if (i % 2) return;
        ctx.beginPath();
        ctx.arc(s.x + (rng() - 0.5) * 56, s.y + (rng() - 0.5) * 56, 3 + rng() * 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Road shadow, alternating curbs, asphalt, edge lines, dashes.
    strokeSamples(ctx, track.samples, track.width + 30, 'rgba(0,0,0,0.20)', true);
    for (var ci = 0; ci < track.samples.length; ci++) {
      var cs = track.samples[ci], cn = track.samples[(ci + 1) % track.samples.length];
      ctx.strokeStyle = Math.floor(ci / 3) % 2 ? pal.curbA : pal.curbB;
      ctx.lineWidth = track.width + 18;
      ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(cs.x, cs.y); ctx.lineTo(cn.x, cn.y); ctx.stroke();
    }
    strokeSamples(ctx, track.samples, track.width, pal.asphalt, true);
    [-1, 1].forEach(function (side) {
      ctx.strokeStyle = pal.asphaltEdge;
      ctx.lineWidth = 5;
      ctx.beginPath();
      track.samples.forEach(function (s, i) {
        var ex = s.x + s.nx * side * (track.halfWidth - 7);
        var ey = s.y + s.ny * side * (track.halfWidth - 7);
        if (i === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
      });
      ctx.closePath(); ctx.stroke();
    });
    ctx.strokeStyle = pal.centre;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    track.samples.forEach(function (s, i) {
      if (i % 6 >= 3) return;
      var n2 = track.samples[(i + 1) % track.samples.length];
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(n2.x, n2.y); ctx.stroke();
    });

    // Chequered finish line across the road at sample zero.
    var start = track.samples[0];
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.angle);
    var cell = track.width / 8;
    for (var row = 0; row < 3; row++) {
      for (var col = 0; col < 8; col++) {
        ctx.fillStyle = (row + col) % 2 ? '#1c1c26' : '#ffffff';
        ctx.fillRect(-cell * 0.75 + row * cell * 0.5, -track.halfWidth + col * cell, cell * 0.5, cell);
      }
    }
    ctx.restore();

    // Painted grid slots so the start reads as a grid at a glance.
    track.gridSlots.forEach(function (slot) {
      ctx.save();
      ctx.translate(slot.x, slot.y);
      ctx.rotate(slot.angle);
      ctx.strokeStyle = 'rgba(255,247,230,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeRect(-30, -24, 60, 48);
      ctx.restore();
    });

    // Glowing pads under item boxes.
    track.itemSpots.forEach(function (spot) {
      var pad = ctx.createRadialGradient(spot.x, spot.y, 4, spot.x, spot.y, 44);
      pad.addColorStop(0, 'rgba(127,216,255,0.75)');
      pad.addColorStop(1, 'rgba(127,216,255,0)');
      ctx.fillStyle = pad;
      ctx.beginPath(); ctx.arc(spot.x, spot.y, 44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(spot.x, spot.y, 30, 0, Math.PI * 2); ctx.stroke();
    });

    // Grandstand and festival tents beside the start straight.
    var stand = LK.pointAt(track, -150, track.halfWidth + 120);
    ctx.save();
    ctx.translate(stand.x, stand.y);
    ctx.rotate(stand.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(-168, -52, 336, 116);
    ctx.fillStyle = '#8a4a6e';
    ctx.fillRect(-170, -62, 340, 112);
    for (var tier = 0; tier < 4; tier++) {
      ctx.fillStyle = ['#a85a84', '#96507a', '#a85a84', '#8a4a6e'][tier];
      ctx.fillRect(-170, -62 + tier * 28, 340, 26);
      for (var seat = 0; seat < 34; seat++) {
        ctx.fillStyle = ['#ffd23f', '#ff8a5c', '#7fd8ff', '#fff7e6', '#9be15d'][Math.floor(rng() * 5)];
        ctx.beginPath();
        ctx.arc(-160 + seat * 9.6 + rng() * 4, -48 + tier * 28 + rng() * 6, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#5c2e4a';
    ctx.fillRect(-178, -78, 356, 18);
    ctx.restore();

    // Trees and rocks scattered clear of the road, lanterns lining it.
    var placed = 0, guard = 0;
    while (placed < 150 && guard++ < 1400) {
      var tx = b.minX + 60 + rng() * (canvas.width - 120);
      var ty = b.minY + 60 + rng() * (canvas.height - 120);
      var near = LK.nearestOnTrack(track, tx, ty);
      if (near.dist < track.halfWidth + 62) continue;
      if (track.shortcut && LK.surfaceAt(track, tx, ty).surface === 'dirt') continue;
      if (def.theme === 'snow' && rng() < 0.55) drawBamboo(ctx, pal, tx, ty, 30 + rng() * 26, rng);
      else if (rng() < 0.82) drawTree(ctx, pal, tx, ty, 26 + rng() * 30, rng, def.theme === 'snow');
      else {
        ctx.fillStyle = '#9aa3ad';
        ctx.beginPath(); ctx.ellipse(tx, ty, 16 + rng() * 16, 12 + rng() * 10, rng() * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(tx - 5, ty - 5, 8, 5, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      placed++;
    }
    for (var li = 0; li < track.samples.length; li += 9) {
      var ls = track.samples[li];
      var side = (li / 9) % 2 ? 1 : -1;
      drawLanternPost(ctx, pal,
        ls.x + ls.nx * side * (track.halfWidth + 34),
        ls.y + ls.ny * side * (track.halfWidth + 34), rng);
    }
    if (track.shortcut) {
      track.shortcut.samples.forEach(function (s, i) {
        if (i % 9) return;
        drawLanternPost(ctx, pal, s.x + track.shortcut.halfWidth + 24, s.y, rng);
        drawLanternPost(ctx, pal, s.x - track.shortcut.halfWidth - 24, s.y, rng);
      });
    }
    // Flower confetti on the grass; snow sparkle on the ridge.
    var flecks = def.theme === 'snow'
      ? ['#ffffff', '#cfe8ff', '#ffe9f4', '#ffffff']
      : ['#ffd6f2', '#fff3a6', '#ffffff', '#ffb3c7'];
    for (var f = 0; f < 420; f++) {
      var fx = b.minX + rng() * canvas.width, fy = b.minY + rng() * canvas.height;
      if (LK.nearestOnTrack(track, fx, fy).dist < track.halfWidth + 8) continue;
      ctx.fillStyle = flecks[Math.floor(rng() * 4)];
      ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    return canvas;
  };
})();
