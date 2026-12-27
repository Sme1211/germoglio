// Bruco goloso, Palleggi, Talpe e Fioritura. k è la partita (vedi giochi.js).
// arrow(dx, dy) arriva dalle frecce della tastiera; con il dito si scorre.

/** Trasforma lo scorrere del dito in direzioni; repeat: un solo gesto lungo può dare più curve. */
function swipes(run, repeat) {
  let from = null;
  return {
    down(p) { from = p; },
    move(p) {
      if (!from) return;
      const x = p.x - from.x, y = p.y - from.y;
      if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;
      from = repeat ? p : null;
      if (Math.abs(x) > Math.abs(y)) run(Math.sign(x), 0); else run(0, Math.sign(y));
    },
    up() { from = null; }, arrow: run,
  };
}

// ---------- bruco goloso ----------
export function bruco(k) {
  const CELL = 30, TOP = 62, FOODS = ['foglia', 'cibo4', 'pomodoro', 'mirtilli'];
  let cols, rows, body, dir, turns, food, grow, clock, bite = 0;
  const same = (a, b) => a.x === b.x && a.y === b.y;
  const size = () => { cols = Math.floor(k.W / CELL); rows = Math.floor((k.H - TOP - 8) / CELL); };
  const at = (c) => ({ x: (k.W - cols * CELL) / 2 + (c.x + 0.5) * CELL, y: TOP + (c.y + 0.5) * CELL });
  function serve() { const free = []; for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) if (!body.some((b) => same(b, { x, y }))) free.push({ x, y }); food = free.length ? { ...free[Math.floor(k.rand(0, free.length))], c: FOODS[Math.floor(k.rand(0, 4))] } : null; }
  function restart() { size(); const y = Math.floor(rows / 2); body = [3, 2, 1].map((x) => ({ x, y })); dir = [1, 0]; turns = []; grow = 0; clock = 0; serve(); }
  restart();
  const pace = () => Math.max(0.11, 0.25 - k.score * 0.003);
  return {
    // Il campo cambia forma solo se si gira lo schermo: si riparte corti, i punti restano.
    resize: restart, head: () => body[0], food: () => food, body: () => body, cols: () => cols, rows: () => rows, dir: () => dir,
    ...swipes((x, y) => { const [a, b] = turns.at(-1) ?? dir; if (turns.length < 2 && (a !== 0) !== (x !== 0) && (b !== 0) !== (y !== 0)) turns.push([x, y]); }, true),
    update(dt) {
      bite = Math.max(0, bite - dt);
      if ((clock += dt) < pace()) return;
      clock = 0; dir = turns.shift() ?? dir;
      // Il giardino è rotondo: chi esce da una parte rientra dall'altra.
      const next = { x: (body[0].x + dir[0] + cols) % cols, y: (body[0].y + dir[1] + rows) % rows };
      if (body.slice(0, grow ? undefined : -1).some((b) => same(b, next))) { k.tone(196, 0.4, 0.14, 'triangle'); k.buzz(60); return k.end(); }
      body.unshift(next); if (grow) grow--; else body.pop();
      if (food && same(next, food)) { grow++; bite = 0.4; const p = at(next); k.add(1, p.x, p.y - 26); k.tone(523 + (k.score % 5) * 66, 0.12); k.buzz(12); serve(); if (!food) k.end(); }
    },
    draw(g) {
      k.erba(0, 0.3);
      for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) if ((x + y) % 2) { const p = at({ x, y }); g.fillStyle = 'rgba(236,244,200,.07)'; g.fillRect(p.x - CELL / 2, p.y - CELL / 2, CELL, CELL); }
      if (food) { const p = at(food); k.oval(p.x, p.y + 11, 11, 3.4, 'rgba(12,24,14,.35)'); k.figura(food.c, p.x, p.y - 1, (food.c === 'foglia' ? 28 : 31) * (1 + 0.07 * Math.sin(k.t * 5))); }
      for (let i = body.length - 1; i > 0; i--) { const p = at(body[i]), q = at(body[i - 1]); if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < CELL * 1.5) k.disc((p.x + q.x) / 2, (p.y + q.y) / 2, 10, '#8f9a4a'); k.figura(`anello${i % 2}`, p.x, p.y, 33); }
      const h = at(body[0]); k.figura('testabruco', h.x, h.y - 2, 46); k.me(h.x, h.y - 6, 62, bite ? 'scatenato' : 'felice');
    },
  };
}

// ---------- palleggi ----------
export function palleggi(k) {
  k.lives(3);
  const R = 19;
  // Più palleggi si fanno, più il pallone è veloce, il vento lo sposta e la testa va messa sotto bene.
  const hard = () => Math.min(1.6, k.score / 150), G = () => 560 + hard() * 620, reach = () => 46 - hard() * 13;
  let x = k.W / 2, want = x, ball, treat = null, run = 0, hop = 0;
  const floor = () => k.H * 0.93, head = () => floor() - 92;
  const serve = () => { ball = { x: k.rand(k.W * 0.3, k.W * 0.7), y: 70, vx: k.rand(-50, 50), vy: 0, turn: 0, wait: 0.8 }; run = 0; };
  serve();
  return {
    ball: () => ball, aim: (v) => { want = v; },
    down(p) { want = p.x; }, move(p) { want = p.x; }, arrow(dx) { want = Math.min(k.W - 30, Math.max(30, x + dx * 90)); },
    resize() { x = want = k.W / 2; serve(); treat = null; },
    update(dt) {
      x += Math.max(-560 * dt, Math.min(560 * dt, want - x)); x = Math.min(k.W - 24, Math.max(24, x)); hop = Math.max(0, hop - dt * 4);
      if (ball.wait > 0) { ball.wait -= dt; return; }
      ball.vy += G() * dt; ball.vx += Math.sin(k.t * 0.9) * hard() * 95 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.turn += ball.vx * dt * 0.03;
      if (ball.x < R || ball.x > k.W - R) { ball.x = Math.min(k.W - R, Math.max(R, ball.x)); ball.vx *= -0.9; }
      const off = ball.x - x;
      if (ball.vy > 0 && ball.y > head() - R && ball.y < head() + 34 && Math.abs(off) < reach()) {
        run++; hop = 1; ball.y = head() - R;
        // Più in alto a ogni serie, e di lato quanto lo si prende lontano dal centro.
        const side = 34 + hard() * 150; ball.vy = -Math.min(Math.sqrt(2 * G() * (head() - R - 70) * (1 - hard() * 0.52)), 430 + run * 9 + hard() * 260); ball.vx = Math.max(-330, Math.min(330, ball.vx * 0.45 + off * 4.4 + k.rand(-side, side)));
        k.add(1); k.tone(330 + (run % 8) * 40, 0.12, 0.14, 'triangle'); k.buzz(12);
      }
      if (!treat && k.score && k.score % 6 === 0) treat = { x: k.rand(40, k.W - 40), y: k.H * k.rand(0.22, 0.45), t: 0 };
      if (treat && ((treat.t += dt) > 7 || Math.hypot(treat.x - ball.x, treat.y - ball.y) < R + 17)) { if (treat.t <= 7) { k.add(3, treat.x, treat.y - 20); k.tone(988, 0.3); } treat = null; }
      if (ball.y > floor() + 10) { k.hurt(); if (k.phase === 'gioco') serve(); }
    },
    draw() {
      k.scene(['#8fcbe0', '#76b48f', '#4f9668'], 0.88);
      if (treat) { const y = treat.y + Math.sin(k.t * 3) * 6; k.figura('farfalla0', treat.x, y, 46, { largo: 0.62 + 0.38 * Math.sin(k.t * 14) }); }
      k.oval(ball.x, floor() + 3, Math.max(5, 20 - (floor() - ball.y) * 0.02), 4, 'rgba(14,28,18,.4)');
      k.me(x, floor(), 116, hop > 0.4 ? 'scatenato' : 'felice', { squash: hop * 0.12, tilt: Math.max(-0.14, Math.min(0.14, (want - x) * 0.004)) });
      k.figura('palla', ball.x, ball.y, R * 2.2, { turn: ball.turn });
    },
  };
}

// ---------- talpe ----------
export function talpe(k) {
  k.time(50);
  let holes = [], clock = 0.6, mood = 0, passed = 0;
  /** Nove tane: tre per tre in piedi, cinque e quattro di traverso. */
  const spots = () => (k.H > k.W ? Array.from({ length: 9 }, (_, i) => ({ x: k.W * (0.19 + (i % 3) * 0.31), y: k.H * (0.27 + Math.floor(i / 3) * 0.17) })) : Array.from({ length: 9 }, (_, i) => ({ x: k.W * (i < 5 ? 0.14 + i * 0.18 : 0.23 + (i - 5) * 0.18), y: k.H * (i < 5 ? 0.38 : 0.64) })));
  const up = (h) => Math.min(1, h.t * 6, Math.max(0, h.stay - h.t) * 6);
  return {
    holes: () => holes, spots,
    update(dt) {
      mood = Math.max(0, mood - dt); passed += dt;
      for (const h of holes) { h.t += dt; if (h.hit) h.stay = Math.min(h.stay, h.hit + 0.35); }
      holes = holes.filter((h) => h.t < h.stay);
      if ((clock -= dt) > 0 || holes.length > 3) return;
      const speed = Math.min(1, passed / 45), free = spots().map((_, i) => i).filter((i) => !holes.some((h) => h.i === i)), luck = Math.random();
      clock = k.rand(0.5, 0.85) - speed * 0.25;
      holes.push({ i: free[Math.floor(Math.random() * free.length)], kind: luck < 0.12 ? 'oro' : luck < 0.3 ? 'coccinella' : 'talpa', t: 0, stay: k.rand(1.25, 1.6) - speed * 0.5 });
    },
    down(p) {
      const where = spots(), h = holes.find((x) => !x.hit && up(x) > 0.3 && Math.hypot(where[x.i].x - p.x, where[x.i].y - 20 - p.y) < 46);
      if (!h) return;
      h.hit = h.t; const { x, y } = where[h.i];
      if (h.kind === 'coccinella') { k.add(-2, x, y - 60); k.tone(180, 0.3, 0.14, 'triangle'); k.buzz(50); mood = -0.8; return; }
      const n = h.kind === 'oro' ? 3 : 1; k.add(n, x, y - 60); k.tone(n > 1 ? 988 : 587, 0.14); k.buzz(15); mood = 0.8;
    },
    draw(g) {
      k.scene(['#a8d5de', '#8bbf7c', '#6aa85f'], k.H > k.W ? 0.17 : 0.2);
      spots().forEach(({ x, y }, i) => {
        const h = holes.find((o) => o.i === i);
        k.terra(x, y + 9, 50, 22); g.fillStyle = 'rgba(26,16,11,.94)'; g.beginPath(); g.ellipse(x, y + 6, 34, 12, 0, 0, 7); g.fill();
        if (!h) return;
        const rise = up(h) * 52;
        g.save(); g.beginPath(); g.rect(x - 50, y - 90, 100, 98); g.fillStyle = 'transparent'; g.clip();
        if (h.kind === 'coccinella') k.figura('coccinella', x, y + 26 - rise, 62);
        else k.figura(`talpa${h.kind === 'oro' ? 'oro' : ''}${h.hit ? 'giu' : ''}`, x, y + 48 - rise, 72);
        g.restore(); k.figura('mucchio', x, y + 15, 88);
      });
      k.me(k.W / 2, k.H * 0.965, Math.min(150, k.H * (k.H > k.W ? 0.22 : 0.25)), mood > 0 ? 'scatenato' : mood < 0 ? 'triste' : 'felice');
    },
  };
}

// ---------- fioritura ----------
/**
 * Sposta tutto da una parte: due piante uguali che si toccano diventano una più grande.
 * grid: sedici caselle, null o { v }. Restituisce { grid, merged, moved } senza toccare quella di partenza.
 */
export function slide(grid, dx, dy) {
  const out = Array(16).fill(null), merged = [];
  let moved = false;
  for (let line = 0; line < 4; line++) {
    const cells = [0, 1, 2, 3].map((i) => { const j = dx + dy > 0 ? 3 - i : i; return dx ? line * 4 + j : j * 4 + line; });
    let to = 0, open = false;
    for (const from of cells) {
      const tile = grid[from];
      if (!tile) continue;
      if (open && out[cells[to - 1]].v === tile.v) { out[cells[to - 1]] = { v: tile.v + 1, x: tile.x, y: tile.y, pop: 1 }; merged.push(tile.v + 1); open = false; moved = true; continue; }
      if (cells[to] !== from) moved = true;
      out[cells[to++]] = { ...tile }; open = true;
    }
  }
  return { grid: out, merged, moved };
}
export const stuck = (grid) => ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => slide(grid, x, y).moved);
/** Lo sfondo di ogni pianta (figure.js: pianta1..12): dalla terra al fiore d'oro, così la crescita si legge anche dal colore. */
const PLANTS = [null, '#5d4431', '#50583a', '#3f5f3f', '#46605a', '#3f5f7a', '#6a4450', '#6d4668', '#7a5c2c', '#3c6a48', '#7a5a70', '#4a6f3a', '#8a6f2a'];
export function fioritura(k) {
  let grid = Array(16).fill(null), happy = 0;
  const board = () => { const s = Math.min(k.W - 24, k.H > k.W ? k.H * 0.56 : k.H - 84), x = k.H > k.W ? (k.W - s) / 2 : k.W * 0.42 - s / 2; return { x, y: k.H > k.W ? k.H * 0.14 : 66, s, c: s / 4 }; };
  const sprout = () => { const free = grid.flatMap((t, i) => (t ? [] : [i])), i = free[Math.floor(k.rand(0, free.length))]; grid[i] = { v: Math.random() < 0.9 ? 1 : 2, x: i % 4, y: Math.floor(i / 4), pop: -1 }; };
  sprout(); sprout();
  function push(dx, dy) {
    const r = slide(grid, dx, dy);
    if (!r.moved) return;
    grid = r.grid;
    if (r.merged.length) { const best = Math.max(...r.merged); k.add(r.merged.reduce((a, b) => a + b)); k.tone(262 * 2 ** (best / 6), 0.25); k.buzz(12); if (best > 4) happy = 1; } else k.tone(220, 0.06, 0.08, 'triangle');
    sprout();
    if (stuck(grid)) k.end();
  }
  return {
    grid: () => grid, push, ...swipes(push, false),
    update(dt) { happy = Math.max(0, happy - dt); },
    draw(g) {
      k.scene(['#24424a', '#23503f', '#1d4434'], 0.8);
      const b = board(), box = (x, y, s, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, s, s, r); g.fill(); };
      box(b.x - 9, b.y - 9, b.s + 18, 14, '#5a3f2b');
      for (const Y of [b.y - 4, b.y + b.s + 4]) k.figura('asse0', b.x + b.s / 2, Y, b.s + 18, { alto: 11 / ((28 * (b.s + 18)) / 200) }); for (const X of [b.x - 4, b.x + b.s + 4]) k.figura('asse0', X, b.y + b.s / 2, b.s + 18, { turn: Math.PI / 2, alto: 11 / ((28 * (b.s + 18)) / 200) });
      for (let i = 0; i < 16; i++) { const x = b.x + (i % 4) * b.c + 4, y = b.y + Math.floor(i / 4) * b.c + 4; box(x, y, b.c - 8, 12, '#3d2a1c'); g.fillStyle = '#4c3525'; g.beginPath(); g.roundRect(x, y + 3, b.c - 8, b.c - 11, 11); g.fill(); for (let j = 0; j < 7; j++) { g.fillStyle = j % 2 ? '#634732' : '#3a281b'; g.fillRect(x + 8 + ((i * 17 + j * 23) % (b.c - 26)), y + 9 + ((i * 29 + j * 13) % (b.c - 26)), 3, 2); } }
      grid.forEach((t, i) => {
        if (!t) return;
        t.x += ((i % 4) - t.x) * 0.35; t.y += (Math.floor(i / 4) - t.y) * 0.35; t.pop *= 0.86;
        const s = (b.c - 8) * (1 + t.pop * (t.pop > 0 ? 0.16 : 0.7)), x = b.x + (t.x + 0.5) * b.c, y = b.y + (t.y + 0.5) * b.c, v = Math.min(t.v, PLANTS.length - 1);
        box(x - s / 2, y - s / 2, s, 12, PLANTS[v]); const luce = g.createLinearGradient(0, y - s / 2, 0, y + s / 2); luce.addColorStop(0, 'rgba(255,248,220,.24)'); luce.addColorStop(0.5, 'rgba(255,248,220,0)'); luce.addColorStop(1, 'rgba(14,12,26,.34)'); box(x - s / 2, y - s / 2, s, 12, luce);
        k.figura(`pianta${v}`, x, y, s * 0.96);
      });
      if (k.H > k.W) k.me(k.W / 2, k.H * 0.965, Math.min(150, k.H * 0.2), happy ? 'scatenato' : 'curioso'); else k.me(k.W * 0.84, k.H * 0.94, 130, happy ? 'scatenato' : 'curioso');
    },
  };
}
