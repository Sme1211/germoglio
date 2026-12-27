// Sei giochi di movimento. k è la partita (vedi giochi.js): misure in unità, il lato corto dello schermo vale 360.
const DAY = ['#8cc7dc', '#6fae8c', '#3f8558'], NIGHT = ['#0c1a22', '#12281f', '#183526'];
const PETALS = ['#c97a95', '#d9a441', '#9a82bd', '#ece3cf', '#7fa9c4', '#d08a5a']; // gli stessi colori di fiore0..5 e farfalla0..5

export function lucciole(k) {
  k.time(45);
  let bugs = [], next = 0, jump = 0, wide = 0;
  const stars = Array.from({ length: 40 }, () => [Math.random(), Math.random() * 0.6, Math.random() * 1.4 + 0.6]);
  return {
    vede: () => ({ bugs }),
    update(dt) {
      jump = Math.max(0, jump - dt); wide = Math.max(0, wide - dt);
      if ((next -= dt) <= 0) {
        const hurry = 1 - k.left / 45;
        next = 0.75 - hurry * 0.42;
        const gold = Math.random() < 0.12, moth = !gold && Math.random() < 0.14;
        bugs.push({ x: k.rand(36, k.W - 36), y: k.rand(80, k.H * 0.72), vx: k.rand(-26, 26), vy: k.rand(-18, 18), t: 0, life: (gold ? 1.3 : 2.5) - hurry * 0.8, gold, moth });
      }
      for (const b of bugs) { b.t += dt; b.x += b.vx * dt + Math.sin(b.t * 5) * 0.4; b.y += b.vy * dt + Math.cos(b.t * 4) * 0.4; }
      bugs = bugs.filter((b) => b.t < b.life);
    },
    down(p) {
      const b = bugs.filter((x) => Math.hypot(x.x - p.x, x.y - p.y) < 36).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0];
      if (!b) return;
      bugs = bugs.filter((x) => x !== b);
      if (b.moth) { k.left = Math.max(1, k.left - 3); k.tone(220, 0.25, 0.12, 'triangle'); k.pops.push({ x: b.x, y: b.y, text: '-3 s', t: 0 }); return; }
      k.add(b.gold ? 3 : 1, b.x, b.y); jump = 0.35; wide = b.gold ? 1 : 0;
      k.tone(b.gold ? 988 : 660 + Math.random() * 120, 0.16); k.buzz(12);
    },
    draw() {
      k.scene(NIGHT, 0.86);
      for (const [x, y, r] of stars) k.disc(x * k.W, y * k.H, r, '#fff6dc', 0.7);
      const hop = Math.sin((jump / 0.35) * Math.PI) * 26;
      k.me(k.W / 2, k.H * 0.93 - hop, 130, wide ? 'scatenato' : 'felice');
      for (const b of bugs) {
        const a = Math.min(1, b.t * 5, (b.life - b.t) * 3), beat = Math.sin(b.t * 22) * 5;
        if (b.moth) { k.figura('falena', b.x, b.y, 44, { alpha: a, largo: 0.65 + 0.35 * Math.sin(b.t * 22) }); continue; }
        const c = b.gold ? '#ffcf66' : '#e4f58a';
        k.alone(b.x, b.y, (b.gold ? 46 : 38) + beat, c, 0.8 * a); k.figura('lucciola', b.x, b.y, b.gold ? 30 : 24, { alpha: a, turn: Math.atan2(b.vy, b.vx) + Math.PI / 2 });
      }
    },
  };
}

export function pozzanghere(k) {
  k.lives(3);
  let y = 0, v = 0, held = false, x = 0, safe = 0, buffer = 0, things = [], nextAt = 420, splash = [];
  // Si corre sempre più forte e le pozzanghere si avvicinano, ma fra una e l'altra c'è sempre il tempo di un salto.
  const speed = () => 165 + Math.min(165, x / 26) + Math.min(210, Math.max(0, x - 4290) / 75), hard = () => Math.min(1.35, x / 14000);
  const floor = () => k.H * 0.8, me = () => Math.min(k.W * 0.26, 130);
  const hop = () => { v = 500; y = 0.01; buffer = 0; k.tone(392, 0.12, 0.1); };
  return {
    vede: () => ({ x, y, speed: speed(), things }),
    update(dt) {
      const s = speed();
      x += s * dt; safe = Math.max(0, safe - dt); buffer = Math.max(0, buffer - dt);
      if (y > 0) { v -= (held && v > 0 ? 1050 : 1750) * dt; y = Math.max(0, y + v * dt); if (!y) { v = 0; if (buffer) hop(); } }
      while (nextAt < x + k.W + 80) {
        const r = Math.random();
        things.push(r < 0.62 ? { kind: 'pozza', x: nextAt, w: k.rand(46, 74 + Math.min(46, x / 160)) * (1 + hard() * 0.75) } : r < 0.8 ? { kind: 'sasso', x: nextAt, w: 30 } : { kind: 'fiore', x: nextAt, y: k.rand(70, 120), w: 26 });
        nextAt += s * k.rand(1.05 - hard() * 0.27, 1.75 - hard() * 0.7) + 40;
      }
      for (const o of things) {
        if (o.done) continue;
        const dx = o.x - x, half = o.w / 2;
        if (o.kind === 'fiore') { if (Math.abs(dx) < 30 && Math.abs(o.y - y - 34) < 42) { o.done = true; k.add(15, me(), floor() - y - 90); k.tone(880, 0.14); } continue; }
        if (Math.abs(dx) < half - (o.kind === 'pozza' ? 10 : -8) && y < (o.kind === 'pozza' ? 4 : 20) && !safe) {
          o.done = true; safe = 1.3; k.hurt();
          splash = Array.from({ length: 12 }, () => ({ x: me(), y: floor(), vx: k.rand(-120, 120), vy: k.rand(-260, -90), t: 0, c: o.kind === 'pozza' ? '#8fd3f5' : '#c9b79a' }));
        }
      }
      things = things.filter((o) => o.x > x - 200);
      for (const d of splash) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 700 * dt; }
      splash = splash.filter((d) => d.t < 0.7);
      const metres = Math.floor(x / 40);
      if (metres !== this.seen) { k.add(metres - (this.seen ?? 0)); this.seen = metres; }
    },
    down() { held = true; if (!y) hop(); else buffer = 0.13; },
    up() { held = false; },
    draw() {
      k.scene(['#8fb0bd', '#5f9a80', '#3f8558'], 0.8);
      const f = floor();
      for (let i = 0; i < 9; i++) { const px = ((i * 137 - x * 0.3) % (k.W + 160) + k.W + 160) % (k.W + 160) - 80; k.nube(px, 50 + ((i * 47) % 90), 1.3, i); }
      for (let i = 0; i < 34; i++) { const px = ((i * 53 - x * 1.4) % (k.W + 20) + k.W + 20) % (k.W + 20), py = ((i * 97 + k.t * 520) % (f + 20)) - 10; k.stroke([[px, py], [px - 3, py + 12]], '#c4e8fb', 1.6); }
      for (const o of things) {
        const px = me() + o.x - x;
        if (o.kind === 'pozza') k.figura('pozza', px, f + 10, o.w * 1.1, { alto: 0.7 + 34 / Math.max(46, o.w) * 0.6 });
        else if (o.kind === 'sasso') k.figura('sasso0', px, f, 42);
        else if (!o.done) k.figura(`fiore${Math.floor(o.y) % 6}`, px, f - o.y, 32, { turn: Math.sin(k.t * 1.6 + o.y) * 0.25 });
      }
      if (!safe || Math.sin(k.t * 30) > -0.2) { const run = y ? 0 : Math.abs(Math.sin(k.t * 11)) * 5; k.me(me(), f + 10 - y - run, 104, safe > 0.8 ? 'triste' : y ? 'scatenato' : 'felice', { tilt: y ? -0.09 : Math.sin(k.t * 11) * 0.05 }); }
      for (const d of splash) k.disc(d.x, d.y, 4, d.c);
    },
  };
}

export function aquilone(k) {
  k.lives(3);
  let y = k.H * 0.4, v = 0, up = false, x = 0, safe = 0, things = [], nextAt = 260, tail = [];
  const kx = () => Math.min(k.W * 0.34, 190);
  return {
    vede: () => ({ x, y, v, things }),
    update(dt) {
      const speed = Math.min(290, 150 + k.score * 3);
      x += speed * dt; safe = Math.max(0, safe - dt);
      v += ((up ? -560 : 420) - v * 1.5) * dt;
      y += v * dt;
      if (y < 62) { y = 62; v = 0; } if (y > k.H * 0.72) { y = k.H * 0.72; v = -40; }
      while (nextAt < x + k.W + 80) {
        const mid = k.rand(90, k.H * 0.66);
        if (Math.random() < 0.42) things.push({ kind: 'nube', x: nextAt, y: mid });
        else { const n = 2 + Math.floor(Math.random() * 3), bend = k.rand(-26, 26); for (let i = 0; i < n; i++) things.push({ kind: 'stella', x: nextAt + i * 42, y: Math.max(76, Math.min(k.H * 0.68, mid + bend * i)) }); nextAt += (n - 1) * 42; }
        nextAt += k.rand(105, 175);
      }
      for (const o of things) {
        if (o.done) continue;
        const d = Math.hypot(kx() + o.x - x - kx(), o.y - y);
        if (o.kind === 'stella' && d < 32) { o.done = true; k.add(1, kx() + 10, y - 26); k.tone(660 + (k.score % 8) * 55, 0.14); }
        if (o.kind === 'nube' && d < 38 && !safe) { o.done = true; safe = 1.4; v = 160; k.hurt(); }
      }
      things = things.filter((o) => !o.done && o.x > x - 160);
      tail.unshift(y); if (tail.length > 26) tail.pop();
    },
    down() { up = true; }, up() { up = false; },
    draw(g) {
      k.scene(DAY, 0.84);
      for (let i = 0; i < 7; i++) { const px = ((i * 151 - x * 0.18) % (k.W + 160) + k.W + 160) % (k.W + 160) - 80; k.nube(px, 44 + ((i * 61) % 190), 1, i, { alpha: 0.75 }); }
      const hand = [kx() - 52, k.H * 0.84 - 26];
      g.strokeStyle = '#f3f8f6'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...hand); g.quadraticCurveTo(kx() - 60, (y + hand[1]) / 2 + 30, kx(), y); g.stroke();
      k.me(kx() - 74, k.H * 0.9, 120, safe > 0.7 ? 'triste' : 'felice');
      for (const o of things) {
        const px = kx() + o.x - x;
        if (o.kind === 'stella') { k.alone(px, o.y, 28, '#ffe6a0', 0.55); k.figura('stella', px, o.y, 34, { turn: Math.sin(k.t * 3 + o.x) * 0.2 }); }
        else { k.nube(px, o.y, 1.15, 2, { scura: true }); k.figura('lampo', px, o.y + 28, 24); }
      }
      if (!safe || Math.sin(k.t * 30) > -0.2) {
        const turn = Math.max(-0.5, Math.min(0.5, v / 420));
        const coda = (i) => [kx() - 16 - i * 2.6, tail[i] + 20 + Math.sin(k.t * 6 + i * 0.5) * 4];
        k.stroke([[kx() - Math.sin(turn) * 26, y + Math.cos(turn) * 26], ...tail.map((_, i) => coda(i))], 'rgba(250,244,226,.7)', 1.2);
        tail.forEach((ty, i) => { if (i % 5 === 4) k.figura(`fiocco${i % 2}`, ...coda(i), 17, { turn: Math.sin(k.t * 5 + i) * 0.4 }); });
        k.figura('aquilone', kx(), y, 48, { turn });
      }
    },
  };
}

export function soffione(k) {
  k.lives(3);
  // Il vento si alza e la terra si stringe: un seme caduto sull'erba costa un cuore.
  const hard = () => Math.min(1, out / 60);
  let seeds = [], out = 0, next = 0.2, wind = 0, trail = [], grown = [], last = null, blow = 0;
  const beds = () => { const n = Math.max(2, Math.round(k.W / 190)); return Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n) * k.W + Math.sin(k.t * 0.5 + i * 2) * hard() * 34, w: 36 - hard() * 14 })); };
  const land = () => k.H * 0.86;
  return {
    vede: () => ({ seeds, beds: beds() }),
    update(dt) {
      wind = Math.sin(k.t * 0.5) * (16 + hard() * 62); blow = Math.max(0, blow - dt);
      if ((next -= dt) <= 0) { next = Math.max(0.72, 2.1 - out * 0.035); out++; seeds.push({ x: k.rand(40, k.W - 40), y: k.H * (out < 3 ? 0.4 : 0.09), vx: k.rand(-20, 20), vy: 30 + hard() * 40, r: k.rand(0, 6) }); }
      for (const s of seeds) {
        s.vx += (wind - s.vx * 0.9) * dt; s.vy += (58 + hard() * 62 - s.vy) * 1.4 * dt;
        s.x += s.vx * dt + Math.sin(k.t * 2 + s.r) * 0.3; s.y += s.vy * dt;
        if (s.x < 12) { s.x = 12; s.vx = Math.abs(s.vx) * 0.5; } if (s.x > k.W - 12) { s.x = k.W - 12; s.vx = -Math.abs(s.vx) * 0.5; }
        if (s.y < 40) { s.y = 40; s.vy = 10; }
        if (s.y >= land()) {
          s.done = true;
          if (beds().some((b) => Math.abs(b.x - s.x) < b.w + 5)) { grown.push({ x: s.x / k.W, t: 0, c: PETALS[grown.length % PETALS.length], h: k.rand(26, 44) }); k.add(1, s.x, s.y - 20); k.tone(587 + grown.length * 24, 0.2); k.buzz(12); } else if (k.phase === 'gioco') { grown = grown.slice(-24); k.hurt(); }
        }
      }
      seeds = seeds.filter((s) => !s.done);
      for (const p of grown) p.t += dt;
      trail = trail.filter((p) => (p.t += dt) < 0.35);
    },
    down(p) { last = p; },
    move(p) {
      if (!last || last.id !== p.id) return;
      const dx = p.x - last.x, dy = p.y - last.y;
      last = p; trail.push({ x: p.x, y: p.y, t: 0 }); blow = 0.3;
      for (const s of seeds) { const near = 1 - Math.hypot(s.x - p.x, s.y - p.y) / 105; if (near > 0) { s.vx = Math.max(-230, Math.min(230, s.vx + dx * near * 5.5)); s.vy = Math.max(-190, Math.min(150, s.vy + dy * near * 4.5)); } }
    },
    up() { last = null; },
    draw() {
      k.scene(DAY, 0.86);
      const y = land();
      for (const b of beds()) k.terra(b.x, y + 9, b.w + 10, 13);
      for (const p of grown) { const s = Math.min(1, p.t * 2.2), px = p.x * k.W, top = y + 6 - p.h * s; k.stroke([[px, y + 6], [px, top]], '#5f7d43', 2.6); k.figura('foglia', px + 6 * s, y - p.h * 0.3 * s, 14 * s); k.figura(`fiore${PETALS.indexOf(p.c)}`, px, top, 25 * s); }
      k.me(46, k.H * 0.98, 96, blow ? 'scatenato' : 'curioso');
      for (const s of seeds) { const t = Math.max(-0.6, Math.min(0.6, -s.vx / 220)); k.figura('soffio', s.x, s.y - 11, 36, { turn: t }); }
      for (const p of trail) k.disc(p.x, p.y, 16 * (1 - p.t / 0.35), '#ffffff', 0.25);
    },
  };
}

export function annaffia(k) {
  k.time(60);
  let x = k.W / 2, aim = x, pots = [], drops = [];
  const n = () => Math.max(3, Math.min(6, Math.round(k.W / 105)));
  const fresh = () => ({ water: 0, dry: 0, bloom: 0, c: PETALS[Math.floor(Math.random() * PETALS.length)], need: k.rand(1, 1.7), patience: k.rand(9, 14) });
  const at = (i) => ((i + 0.5) / n()) * k.W;
  const ground = () => k.H * 0.88, sky = () => Math.max(k.H * 0.25, 142);
  return {
    vede: () => ({ x, pots: pots.slice(0, n()).map((p, i) => ({ ...p, x: at(i) })) }),
    update(dt) {
      while (pots.length < n()) pots.push(fresh());
      x += (aim - x) * Math.min(1, dt * 9);
      drops.push({ x: x + k.rand(-26, 26), y: sky() + 26 });
      for (const d of drops) d.y += 520 * dt;
      drops = drops.filter((d) => d.y < ground() - 40);
      const rush = 1 + (1 - k.left / 60) * 0.9;
      pots.forEach((p, i) => {
        if (i >= n()) return;
        if (p.bloom) { if ((p.bloom += dt) > 1.6) pots[i] = fresh(); return; }
        if (Math.abs(at(i) - x) < 34) p.water += dt; else p.dry += dt * rush;
        if (p.water >= p.need) { p.bloom = 0.01; k.add(1, at(i), ground() - 92); k.tone(659 + (k.score % 6) * 60, 0.22); k.buzz(12); }
        else if (p.dry > p.patience) pots[i] = fresh();
      });
    },
    down(p) { aim = p.x; }, move(p) { aim = p.x; },
    draw() {
      k.scene(['#a9bfc5', '#5f9a80', '#3f8558'], 0.88);
      for (const d of drops) k.stroke([[d.x, d.y], [d.x, d.y + 11]], '#8fd3f5', 2.6);
      const y = ground();
      pots.slice(0, n()).forEach((p, i) => {
        const px = at(i), full = Math.min(1, p.water / p.need), sad = p.bloom ? 0 : Math.min(1, p.dry / p.patience);
        const bend = sad * 20 * (1 - full), h = 32 + full * 14, s = Math.min(1, p.bloom * 5);
        k.stroke([[px, y - 28], [px + bend * 0.3, y - 28 - h * 0.6], [px + bend, y - 28 - h + bend * 0.7]], sad > 0.6 && !p.bloom ? '#a8985a' : '#5f7d43', 3.6);
        for (const q of [-1, 1]) k.figura('foglia', px + q * 9 + bend * 0.2, y - 36 - h * 0.3 + bend * 0.3, 19, { flip: q < 0, turn: q * sad * 0.9 });
        if (s) k.figura(`fiore${PETALS.indexOf(p.c)}`, px, y - 28 - h, 46 * s); else k.figura('bocciolo', px + bend, y - 32 - h + bend * 0.7, 18, { turn: bend * 0.06 });
        k.figura('vaso', px, y - 18, 56);
        k.stroke([[px - 12, y - 12], [px + 12, y - 12]], '#6d3424', 4.6); if (full) k.stroke([[px - 12, y - 12], [px - 12 + 24 * full, y - 12]], '#9ed0e2', 4.6);
      });
      const cloud = sky() + Math.sin(k.t * 2) * 3;
      // Seduto sopra la nuvola, davanti: si deve vedere tutto.
      k.nube(x, cloud, 1.7, 1);
      k.me(x, cloud - 26, 92, 'felice');
    },
  };
}

export function bruchi(k) {
  k.lives(3);
  let worms = [], flies = [], next = 0.6, touch = null, bites = [], shake = 0, foglia = null;
  const cx = () => k.W / 2, cy = () => k.H * 0.55, size = () => Math.min(k.W * 0.46, k.H * 0.4);
  const away = (w) => Math.hypot((w.x - cx()) / 1, (w.y - cy()) / 1);
  const flick = (p) => {
    for (const w of worms) {
      if (w.gone || Math.hypot(w.x - p.x, w.y - p.y) > 32) continue;
      w.gone = true;
      if (w.friend) { k.add(-2, w.x, w.y); k.tone(233, 0.25, 0.1, 'triangle'); continue; }
      flies.push({ x: w.x, y: w.y, t: 0, vx: k.rand(-60, 60), c: w.c }); k.add(1, w.x, w.y); k.tone(523 + (k.score % 7) * 70, 0.15); k.buzz(12);
    }
  };
  return {
    vede: () => ({ worms, x: cx(), y: cy() }),
    update(dt) {
      shake = Math.max(0, shake - dt);
      if ((next -= dt) <= 0) {
        next = Math.max(0.42 - Math.min(0.2, k.score / 1200), 1.25 - k.score * 0.02) * k.rand(0.7, 1.2);
        const a = k.rand(0, 6.283), r = Math.hypot(k.W, k.H) / 2 + 20;
        const x = Math.max(-20, Math.min(k.W + 20, cx() + Math.cos(a) * r)), y = Math.max(50, Math.min(k.H + 20, cy() + Math.sin(a) * r));
        worms.push({ x, y, friend: Math.random() < 0.15, c: PETALS[Math.floor(Math.random() * 6)], pace: k.rand(34, 50) + Math.min(60, k.score * 1.1) + Math.min(60, k.score / 5), wig: k.rand(0, 6) });
      }
      for (const w of worms) {
        const d = away(w), step = w.pace * dt * (0.7 + 0.5 * Math.sin(k.t * 7 + w.wig));
        w.dir = Math.atan2(cy() - w.y, cx() - w.x);
        w.x += Math.cos(w.dir) * step; w.y += Math.sin(w.dir) * step;
        if (d < 46 && !w.gone) { w.gone = true; if (w.friend) { k.add(2, w.x, w.y - 20); k.tone(784, 0.2); } else { shake = 0.4; bites.push([(w.x - cx()) / size(), (w.y - cy()) / size()]); k.hurt(); } }
      }
      worms = worms.filter((w) => !w.gone);
      for (const f of flies) { f.t += dt; f.x += (f.vx + Math.sin(f.t * 5) * 40) * dt; f.y -= 120 * dt; }
      flies = flies.filter((f) => f.y > -30);
    },
    down(p) { touch = p; }, up() { touch = null; },
    move(p) { if (touch && Math.hypot(p.x - touch.x, p.y - touch.y) > 7) { flick(p); touch = p; } },
    draw() {
      k.erba(0, 0.34);
      const s = size(), X = cx(), Y = cy(), g = k.g;
      // La foglia sta su un foglio suo: i morsi la bucano davvero, e sotto si vede il prato.
      const key = [k.W, k.H, bites.length].join(); if (foglia?.key !== key) { const g = foglia = k.layer(); foglia.key = key; g.save(); g.translate(X, Y); g.scale(s / 100, s / 100); g.rotate(-0.35);
      const v = g.createLinearGradient(-60, -80, 60, 80); v.addColorStop(0, '#b9d98a'); v.addColorStop(0.45, '#7fb25e'); v.addColorStop(1, '#3f6f3f'); k.stroke([[-142, -5], [-114, 0]], '#6f9a55', 5); g.fillStyle = v; g.beginPath(); g.moveTo(-118, 0); g.bezierCurveTo(-70, -92, 60, -92, 118, 0); g.bezierCurveTo(60, 92, -70, 92, -118, 0); g.fill(); g.clip(); // le nervature restano dentro la foglia
      g.fillStyle = 'rgba(24,52,28,.2)'; g.beginPath(); g.moveTo(-118, 0); g.quadraticCurveTo(0, 8, 118, 0); g.bezierCurveTo(60, 92, -70, 92, -118, 0); g.fill();
      g.lineCap = 'round'; for (const [c, w, dy] of [['rgba(40,78,40,.55)', 2.6, 1.4], ['#d3e6a8', 1.7, 0]]) { g.strokeStyle = c; g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(-124, dy); g.quadraticCurveTo(0, 6 + dy, 112, dy); g.stroke(); g.lineWidth = w; g.beginPath(); for (let i = -84; i < 92; i += 22) { const l = 62 * Math.sqrt(Math.max(0, 1 - (i / 118) ** 2)); for (const q of [-1, 1]) { g.moveTo(i, 2 + dy); g.quadraticCurveTo(i + 12, q * l * 0.5 + dy, i + 30, q * l * 0.94 + dy); } } g.stroke(); } g.restore();
      g.globalCompositeOperation = 'destination-out'; for (const [a, b] of bites) for (const o of [-9, 0, 9]) { g.beginPath(); g.arc(X + a * s + o, Y + b * s + Math.abs(o) * 0.4, 12, 0, 7); g.fill(); } }
      k.oval(X + 6, Y + s * 0.2, s * 1.05, s * 0.62, 'rgba(8,20,14,.34)', -0.35); k.paste(foglia);
      k.me(X + Math.sin(k.t * 40) * shake * 10, Y + 42, 112, shake ? 'spaventato' : 'curioso');
      for (const w of worms) {
        const c = Math.cos(w.dir ?? 0), n = Math.sin(w.dir ?? 0);
        if (w.friend) { k.figura('coccinella', w.x, w.y, 40, { turn: (w.dir ?? 0) + Math.PI / 2 }); continue; }
        for (let i = 4; i >= 0; i--) { const lift = Math.sin(k.t * 7 + w.wig + i) * 4; const q = 10.500 - i * 0.7, X1 = w.x - c * i * 11 - n * lift, Y1 = w.y - n * i * 11 + c * lift; k.disc(X1, Y1, q, i ? (i % 2 ? '#e3d6b4' : w.c) : '#b5673a'); k.oval(X1 - q * 0.3, Y1 - q * 0.45, q * 0.4, q * 0.2, 'rgba(255,248,220,.45)'); }
        for (const o of [-4, 4]) { k.stroke([[w.x + c * 7 - n * o, w.y + n * 7 + c * o], [w.x + c * 15 - n * o * 1.7, w.y + n * 15 + c * o * 1.7]], '#5a3a26', 1.4); k.disc(w.x + c * 4 - n * o, w.y + n * 4 + c * o, 2.4, '#231a18'); k.disc(w.x + c * 4 - n * o - 0.7, w.y + n * 4 + c * o - 0.8, 0.8, '#ffffff'); }
      }
      for (const f of flies) k.figura(`farfalla${PETALS.indexOf(f.c)}`, f.x, f.y, 42, { largo: 0.35 + 0.65 * Math.abs(Math.sin(f.t * 16)), turn: Math.sin(f.t * 5) * 0.25 });
    },
  };
}
