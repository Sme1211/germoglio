// Undici giochi da sala. k è la partita (vedi giochi.js): il lato corto dello schermo vale 360.
const DAY = ['#8cc7dc', '#6fae8c', '#3f8558'], DUSK = ['#7a4d57', '#4b4f4c', '#28533b'];
const TOP = 74; // sotto la riga del punteggio
/** Schermo largo: il riquadro usa tutta l'altezza e il Germoglio sta di fianco. */
const steso = (k) => k.W > k.H * 1.25;
const pick = (n) => Math.floor(Math.random() * n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Dalla dimensione n: un ordine a caso. */
const shuffled = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = pick(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Sei bontà dell'orto, diverse per forma oltre che per colore. Raggio circa 15. */
export const FOODS = 6;
const food = (k, i, x, y, s = 1, turn = 0) => k.figura(`cibo${i}`, x, y, 40 * s, { turn });

export function merenda(k) {
  k.lives(3);
  let x = k.W / 2, aim = x, things = [], next = 0.5, gulp = 0, ouch = 0;
  return {
    vede: () => ({ x, things, mouth: k.H * 0.94 - 62 }),
    update(dt) {
      gulp = Math.max(0, gulp - dt); ouch = Math.max(0, ouch - dt);
      x += (aim - x) * Math.min(1, dt * 12);
      const fast = Math.min(1, k.score / 70);
      if ((next -= dt) <= 0) {
        next = 0.85 - fast * 0.45;
        const r = Math.random();
        things.push({ x: k.rand(30, k.W - 30), y: 40, v: k.rand(130, 180) + fast * 190, turn: 0, kind: r < 0.05 ? 'stella' : r < 0.24 + fast * 0.12 ? (r < 0.15 ? 'sasso' : 'scarpa') : 'cibo', f: pick(FOODS) });
      }
      const mouth = k.H * 0.94 - 62;
      for (const o of things) {
        o.y += o.v * dt; o.turn += dt * 1.6;
        if (Math.abs(o.x - x) > 46 || Math.abs(o.y - mouth) > 30) continue;
        o.done = true;
        if (o.kind === 'cibo' || o.kind === 'stella') { k.add(o.kind === 'stella' ? 5 : 1, o.x, mouth - 40); gulp = 0.25; k.tone(o.kind === 'stella' ? 988 : 520 + pick(5) * 50, 0.12); k.buzz(10); } else { ouch = 0.8; k.hurt(); }
      }
      things = things.filter((o) => !o.done && o.y < k.H + 30);
    },
    down(p) { aim = clamp(p.x, 30, k.W - 30); }, move(p) { aim = clamp(p.x, 30, k.W - 30); },
    draw() {
      k.scene(DAY, 0.86);
      for (const o of things) {
        if (o.kind === 'cibo') food(k, o.f, o.x, o.y, 1.15, Math.sin(o.turn) * 0.4);
        else if (o.kind === 'stella') { k.alone(o.x, o.y, 30, '#ffe6a0', 0.6); k.figura('stella', o.x, o.y, 38, { turn: o.turn }); }
        else if (o.kind === 'sasso') k.figura('sasso0', o.x, o.y, 42, { turn: o.turn * 0.3 });
        else k.figura('scarpa', o.x, o.y, 44, { turn: Math.sin(o.turn) * 0.5 });
      }
      k.me(x, k.H * 0.94, 124, ouch ? 'triste' : gulp ? 'scatenato' : 'felice', { squash: gulp ? -0.08 * Math.sin(gulp * 25) : 0, tilt: clamp((aim - x) / 300, -0.2, 0.2) });
    },
  };
}

export function rami(k) {
  const G = 1150, JUMP = 640;
  let x = k.W / 2, aim = x, y = 0, v = JUMP, cam = 0, high = 0, base = 0, leaves = [{ x: k.W / 2, y: -6, w: 200 }], top = 0, stars = [];
  const grow = () => {
    while (top < cam + k.H + 120) {
      const hard = Math.max(0, Math.min(1, (top - 900) / 8000));
      top += k.rand(58, 80 + hard * 62);
      const r = Math.random();
      leaves.push({ x: k.rand(45, k.W - 45), y: top, w: 74 - hard * 22, vx: r < 0.12 + hard * 0.3 ? k.rand(40, 90) * (r < 0.1 ? -1 : 1) : 0, weak: r > 0.93 - hard * 0.18, spring: r > 0.5 && r < 0.56 });
      if (Math.random() < 0.16) stars.push({ x: k.rand(40, k.W - 40), y: top + 46 });
    }
  };
  const screen = (h) => k.H * 0.9 - (h - cam);
  return {
    // Per le prove: la foglia più alta che si raggiunge con un salto.
    ahead: () => leaves.filter((l) => !l.broken && l.y > y - 30 && l.y < base + 150).sort((a, b) => b.y - a.y)[0]?.x,
    update(dt) {
      grow();
      x += (aim - x) * Math.min(1, dt * 8);
      const was = y; v -= G * dt; y += v * dt;
      for (const l of leaves) { l.pressed = Math.max(0, (l.pressed ?? 0) - dt); if (l.vx) { l.x += l.vx * dt; if (l.x < 40 || l.x > k.W - 40) { l.vx *= -1; l.x = clamp(l.x, 40, k.W - 40); } } if (l.broken) { l.fall += dt; if (l.fall > 2.6) { l.broken = false; l.fall = 0; } } }
      // Chi resta a rimbalzare sulla stessa foglia viene spinto su dalla nebbia, prima piano e poi di più.
      if (high > 40) cam += Math.min(64, 5 + cam / 260) * dt;
      if (v < 0) for (const l of leaves) {
        if (l.broken || was < l.y || y > l.y || Math.abs(l.x - x) > l.w / 2 + 16) continue;
        y = base = l.y; v = l.spring ? JUMP * 1.55 : JUMP; l.pressed = 0.2; k.tone(l.spring ? 700 : 420, 0.1, 0.09); if (l.weak) { l.broken = true; l.fall = 0; } if (l.spring) k.buzz(15);
        break;
      }
      for (const s of stars) if (Math.hypot(s.x - x, s.y - y - 34) < 42) { s.done = true; k.add(10, s.x, screen(s.y)); k.tone(988, 0.16); }
      cam = Math.max(cam, y - k.H * 0.42);
      leaves = leaves.filter((l) => l.y > cam - 60); stars = stars.filter((s) => !s.done && s.y > cam - 60);
      const metres = Math.floor(y / 40); if (metres > high) { k.add(metres - high); high = metres; }
      if (y < cam - k.H * 0.1 - 40) { k.tone(220, 0.5, 0.12, 'triangle'); k.end(); }
    },
    down(p) { aim = p.x; }, move(p) { aim = p.x; },
    draw() {
      const { W, H, g } = k, up = Math.min(1, cam / 9000);
      k.salita(DAY, 0.9, cam, up);
      for (let i = 0; i < 6; i++) k.nube((i * 131) % W, ((i * 173 + cam * 0.35) % (H + 120)) - 60, 1.1, i, { alpha: 0.85 - up * 0.6 });
      for (const l of leaves) {
        const ly = screen(l.y - (l.broken ? Math.min(400, 500 * l.fall ** 2) : 0));
        if (l.broken && l.fall > 0.9) { k.figura('frondachiara', l.x, screen(l.y) + 6, 14 + (l.fall - 0.9) * 26, { alpha: 0.8 }); continue; }
        k.figura(l.w > 150 ? 'frondalunga' : l.weak ? 'frondasecca' : l.vx ? 'frondachiara' : 'fronda', l.x, ly + 7, l.w > 150 ? l.w * 1.08 : l.w * 1.2);
        if (l.spring) k.figura('fungo', l.x, ly - 11, 44, { alto: l.pressed > 0 ? 0.8 : 1 });
      }
      for (const s of stars) { k.alone(s.x, screen(s.y), 28, '#ffe6a0', 0.55); k.figura('stella', s.x, screen(s.y), 34, { turn: Math.sin(k.t * 3) * 0.3 }); }
      k.me(x, screen(y) + 6, 92, k.phase === 'fine' ? 'spaventato' : v > 0 ? 'scatenato' : 'felice', { squash: v > JUMP * 0.8 ? 0.1 : v > 0 ? -0.06 : 0, tilt: clamp((aim - x) / 260, -0.3, 0.3) });
      if (high > 40) { const thick = Math.min(1, (high - 40) / 30); g.globalAlpha = 0.5 * thick; for (let i = 0; i < 6; i++) { g.fillStyle = '#eef6f2'; g.beginPath(); g.ellipse((i / 5) * W + Math.sin(k.t * 0.7 + i * 2) * 22, H + 6, W * 0.17, 34 + Math.sin(k.t + i) * 6, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
    },
  };
}

// ---------- tre in fila ----------
/** Le caselle da togliere: gruppi di almeno tre uguali in riga o colonna. grid[colonna][riga]. */
export function matches(grid) {
  const cols = grid.length, rows = grid[0].length, out = new Set();
  const line = (len, at) => { let from = 0; for (let i = 1; i <= len; i++) if (i === len || at(i)[0] !== at(from)[0]) { if (i - from > 2) for (let j = from; j < i; j++) out.add(at(j)[1]); from = i; } };
  for (let r = 0; r < rows; r++) line(cols, (c) => [grid[c][r].f, `${c},${r}`]);
  for (let c = 0; c < cols; c++) line(rows, (r) => [grid[c][r].f, `${c},${r}`]);
  return [...out].map((s) => s.split(',').map(Number));
}
const swap = (grid, [a, b], [c, d]) => { [grid[a][b], grid[c][d]] = [grid[c][d], grid[a][b]]; };
/** C'è almeno uno scambio che funziona? */
export function hasMove(grid) {
  for (let c = 0; c < grid.length; c++) for (let r = 0; r < grid[0].length; r++) for (const [x, y] of [[c + 1, r], [c, r + 1]]) {
    if (x >= grid.length || y >= grid[0].length) continue;
    swap(grid, [c, r], [x, y]); const ok = matches(grid).length > 0; swap(grid, [c, r], [x, y]);
    if (ok) return true;
  }
  return false;
}
export function frutti(k) {
  k.time(75);
  const COLS = 6, ROWS = 6;
  let grid, from = null, held = false, back = null, chain = 0, joy = 0;
  const fresh = (dy = 0) => ({ f: pick(FOODS), dx: 0, dy });
  const deal = () => { do grid = Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, (_, r) => fresh(-(ROWS - r) - 1 - c * 0.3))); while (matches(grid).length || !hasMove(grid)); };
  const box = () => { const su = steso(k) ? 14 : TOP, giu = steso(k) ? 14 : 110, s = Math.min((k.W - (steso(k) ? 184 : 20)) / COLS, (k.H - su - giu) / ROWS); return { s, x: (k.W - s * COLS) / 2, y: su + Math.max(0, (k.H - su - giu - s * ROWS) / 2) }; };
  const cell = (p) => { const b = box(), c = Math.floor((p.x - b.x) / b.s), r = Math.floor((p.y - b.y) / b.s); return c >= 0 && r >= 0 && c < COLS && r < ROWS ? [c, r] : null; };
  const still = () => grid.every((col) => col.every((o) => !o.dx && !o.dy));
  const move = (a, b) => {
    swap(grid, a, b);
    const [p, q] = [grid[a[0]][a[1]], grid[b[0]][b[1]]];
    p.dx = b[0] - a[0]; p.dy = b[1] - a[1]; q.dx = -p.dx; q.dy = -p.dy;
    back = [a, b]; chain = 0; from = null;
  };
  deal();
  return {
    grid: () => grid, vede: () => ({ grid, still: still(), ...box() }),
    update(dt) {
      joy = Math.max(0, joy - dt);
      for (const col of grid) for (const o of col) for (const d of ['dx', 'dy']) if (o[d]) { const n = Math.abs(o[d]) - dt * (d === 'dy' && o.fall ? 11 : 7); o[d] = n > 0 ? Math.sign(o[d]) * n : 0; }
      if (!still()) return;
      const hit = matches(grid);
      if (!hit.length) { if (back) { const [a, b] = back; back = null; if (!chain) { move(a, b); back = null; k.tone(230, 0.12, 0.08, 'triangle'); } } else if (!hasMove(grid)) deal(); return; }
      back = null; chain++;
      const b = box(), [mc, mr] = hit[0];
      k.add(hit.length * chain, b.x + (mc + 0.5) * b.s, b.y + mr * b.s); k.tone(440 + chain * 110, 0.18); k.buzz(12); joy = 0.8;
      const gone = new Set(hit.map(String));
      grid = grid.map((col, c) => {
        const kept = col.map((o, r) => ({ o, r })).filter(({ r }) => !gone.has(String([c, r]))), miss = ROWS - kept.length;
        return [...Array.from({ length: miss }, () => ({ ...fresh(-miss), fall: true })), ...kept.map(({ o, r }, i) => ({ f: o.f, dx: 0, dy: r - (miss + i), fall: true }))];
      });
    },
    down(p) {
      const c = still() && cell(p);
      if (!c) return;
      if (from && Math.abs(from[0] - c[0]) + Math.abs(from[1] - c[1]) === 1) return move(from, c);
      from = c; held = true;
    },
    up() { held = false; },
    move(p) {
      const c = held && from && still() && cell(p);
      if (c && Math.abs(from[0] - c[0]) + Math.abs(from[1] - c[1]) === 1) { held = false; move(from, c); }
    },
    draw(g) {
      k.scene(DUSK, 0.86);
      const b = box();
      k.tavola(b.x - 6, b.y - 6, b.s * COLS + 12, b.s * ROWS + 12);
      g.save(); g.beginPath(); g.rect(b.x - 6, b.y - 6, b.s * COLS + 12, b.s * ROWS + 12); g.clip();
      grid.forEach((col, c) => col.forEach((o, r) => {
        const x = b.x + (c + 0.5) * b.s, y = b.y + (r + 0.5) * b.s, on = from && from[0] === c && from[1] === r;
        k.disc(x, y, b.s * 0.45, on ? '#8fb56a' : '#24473a', on ? 0.7 : 0.55);
        food(k, o.f, x + o.dx * b.s, y + o.dy * b.s, (b.s / 42) * (on ? 1.12 : 1));
      }));
      g.restore();
      k.me(steso(k) ? box().x / 2 : k.W / 2, k.H - 20, 92, joy ? 'scatenato' : 'curioso');
    },
  };
}

// ---------- scoppia le bolle ----------
export function bolle(k) {
  const N = 9, COLORS = ['rosa', 'sole', 'acqua', 'foglia', 'viola'];
  let rows = [], odd = 0, shot = null, aim = -Math.PI / 2, now = pick(3), then = pick(3), shots = 0, bits = [], joy = 0, drop = 0;
  // Su schermi larghi il campo resta stretto e al centro: devono starci dodici file, come sul telefono.
  const top = () => (steso(k) ? 18 : TOP);
  const wide = () => Math.min(k.W, ((base() - 74 - top()) / 22) * (N * 2 + 1)), R = () => wide() / (N * 2 + 1), left = () => (k.W - wide()) / 2;
  const kinds = () => Math.min(COLORS.length, 3 + Math.floor(k.score / 40));
  const line = () => Array.from({ length: N }, () => pick(kinds()));
  const at = (c, i) => ({ x: left() + R() * (1 + c * 2 + ((i + odd) % 2)), y: top() + R() + i * R() * 1.74 - drop * R() * 1.74 });
  const base = () => k.H * (steso(k) ? 0.9 : 0.86);
  const around = (c, i) => { const s = (i + odd) % 2; return [[c - 1, i], [c + 1, i], [c - 1 + s, i - 1], [c + s, i - 1], [c - 1 + s, i + 1], [c + s, i + 1]]; };
  const has = (c, i) => rows[i]?.[c] !== undefined && rows[i][c] !== null;
  const reach = (start, ok) => { const seen = new Map(start.map((p) => [String(p), p])); for (const [, p] of seen) for (const q of around(...p)) if (!seen.has(String(q)) && has(...q) && ok(...q)) seen.set(String(q), q); return [...seen.values()]; };
  const pop = (list) => { for (const [c, i] of list) { const p = at(c, i); bits.push({ ...p, c: COLORS[rows[i][c]], t: 0, vx: k.rand(-60, 60) }); rows[i][c] = null; } };
  for (let i = 0; i < 5; i++) rows.push(line());
  return {
    vede: () => ({ balls: rows.flatMap((row, i) => row.flatMap((f, c) => (f === null ? [] : [{ ...at(c, i), f }]))), now, busy: Boolean(shot), x0: k.W / 2, y0: base(), left: left() + R(), right: left() + wide() - R(), r: R() }),
    update(dt) {
      joy = Math.max(0, joy - dt); drop = Math.max(0, drop - dt * 4);
      for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += (b.t * 500 - 60) * dt; } bits = bits.filter((b) => b.t < 0.8);
      if (!shot) return;
      const steps = 4;
      for (let s = 0; s < steps && shot; s++) {
        shot.x += (shot.vx * dt) / steps; shot.y += (shot.vy * dt) / steps;
        if (shot.x < left() + R()) { shot.x = left() + R(); shot.vx = Math.abs(shot.vx); } if (shot.x > left() + wide() - R()) { shot.x = left() + wide() - R(); shot.vx = -Math.abs(shot.vx); }
        const touch = shot.y <= top() + R() || rows.some((row, i) => row.some((f, c) => f !== null && Math.hypot(at(c, i).x - shot.x, at(c, i).y - shot.y) < R() * 1.75));
        if (!touch) continue;
        const free = [];
        for (let i = 0; i <= rows.length; i++) for (let c = 0; c < N; c++) if (!has(c, i) && (i === 0 || around(c, i).some((q) => has(...q)))) free.push([c, i]);
        const d = ([c, i]) => Math.hypot(at(c, i).x - shot.x, at(c, i).y - shot.y);
        const [c, i] = free.sort((a, b) => d(a) - d(b))[0], f = shot.f;
        (rows[i] ??= Array(N).fill(null))[c] = f; shot = null;
        const same = reach([[c, i]], (a, b) => rows[b][a] === f);
        if (same.length > 2) {
          pop(same);
          const safe = new Set(reach(rows[0].map((_, a) => [a, 0]).filter((q) => has(...q)), () => true).map(String));
          const loose = rows.flatMap((row, b) => row.map((_, a) => [a, b])).filter((q) => has(...q) && !safe.has(String(q)));
          pop(loose);
          k.add(same.length + loose.length * 2, at(c, i).x, at(c, i).y); k.tone(523 + Math.min(8, same.length + loose.length) * 50, 0.2); k.buzz(15); joy = 0.8;
        } else k.tone(300, 0.08, 0.08);
        while (rows.length && rows.at(-1).every((q) => q === null)) rows.pop();
        if (++shots >= Math.max(3, 6 - Math.floor(k.score / 220)) || rows.length < 3) { shots = 0; rows.unshift(line()); odd = 1 - odd; drop = 1; }
        if (rows.length && at(0, rows.length - 1).y + drop * R() * 1.74 > base() - 74) k.end();
      }
    },
    down(p) { this.move(p); this.on = true; },
    move(p) { aim = clamp(Math.atan2(Math.min(-14, p.y - base()), p.x - k.W / 2), -Math.PI + 0.16, -0.16); },
    up(p) {
      if (!this.on) return; this.on = false; this.move(p);
      if (shot) return;
      shot = { x: k.W / 2, y: base(), vx: Math.cos(aim) * 640, vy: Math.sin(aim) * 640, f: now }; now = then; then = pick(kinds()); k.tone(392, 0.07, 0.08);
    },
    draw(g) {
      k.scene(DAY, 0.9);
      k.tavola(left() - 2, top() - 4, wide() + 4, base() - 66 - top(), 0.4);
      k.stroke([[left(), base() - 70], [left() + wide(), base() - 70]], '#fff3d6', 2);
      const ball = (x, y, c, s = 1) => k.figura(`bolla${COLORS.indexOf(c)}`, x, y, R() * 2.16 * s);
      rows.forEach((row, i) => row.forEach((f, c) => { if (f !== null) { const p = at(c, i); ball(p.x, p.y, COLORS[f]); } }));
      for (const b of bits) { g.globalAlpha = 1 - b.t / 0.8; ball(b.x, b.y, b.c, 1 - b.t * 0.5); g.globalAlpha = 1; }
      for (let i = 1; i < 9; i++) { let x = k.W / 2 + Math.cos(aim) * i * 30 - left() - R(); const w = wide() - 2 * R(); x = Math.abs(((x % (2 * w)) + 2 * w) % (2 * w)); if (x > w) x = 2 * w - x; k.disc(left() + R() + x, base() + Math.sin(aim) * i * 30, 3, '#fff3d6', 0.9 - i * 0.08); }
      k.me(k.W / 2 - 78, k.H - 20, 96, joy ? 'scatenato' : 'curioso');
      ball(k.W / 2, base(), COLORS[now]); ball(k.W / 2 + 48, base() + 14, COLORS[then], 0.65);
      if (shot) ball(shot.x, shot.y, COLORS[shot.f]);
    },
  };
}

export function vasi(k) {
  k.lives(3);
  let n = 3, order = [], home = 0, mode = 'mostra', clock = 1.2, moves = 0, turn = null, chosen = -1;
  const spot = (i) => ({ x: k.W * ((i + 0.5) / n), y: k.H * 0.62 });
  const round = () => { n = Math.min(5, 3 + Math.floor(k.score / 5)); order = Array.from({ length: n }, (_, i) => i); home = pick(n); mode = 'mostra'; clock = 1.3; moves = 3 + Math.min(9, k.score); chosen = -1; turn = null; };
  round();
  return {
    // Per le prove: in che posto sta il Germoglio.
    where: () => order.indexOf(home),
    update(dt) {
      clock -= dt;
      if (mode === 'mostra' && clock < 0) { mode = 'mescola'; clock = 0.3; }
      else if (mode === 'mescola') {
        if (turn && (turn.t += dt / Math.max(0.2, 0.55 - k.score * 0.025)) >= 1) { [order[turn.a], order[turn.b]] = [order[turn.b], order[turn.a]]; turn = null; clock = 0.05; }
        if (!turn && clock < 0) { if (!moves--) { mode = 'scegli'; return; } const [a, b] = shuffled(order.map((_, i) => i)); turn = { a, b, t: 0 }; k.tone(262 + moves * 12, 0.06, 0.07); }
      } else if (mode === 'svela' && clock < 0) round();
    },
    down(p) {
      if (mode !== 'scegli') return;
      const i = clamp(Math.floor((p.x / k.W) * n), 0, n - 1);
      if (p.y < k.H * 0.3) return;
      chosen = i; mode = 'svela'; clock = 1.4;
      if (order[i] === home) { k.add(1, spot(i).x, spot(i).y - 110); k.tone(784, 0.25); k.buzz(15); } else k.hurt();
    },
    draw() {
      k.scene(DUSK, 0.68);
      k.terra(k.W / 2, k.H * 0.7, k.W * 0.6, k.H * 0.1);
      const size = Math.min(1.25, k.W / n / 86);
      const list = order.map((id, i) => {
        let { x, y } = spot(i), z = 0;
        if (turn && (turn.a === i || turn.b === i)) { const o = spot(turn.a === i ? turn.b : turn.a), e = turn.t * turn.t * (3 - 2 * turn.t); z = (turn.a === i ? 1 : -1); x += (o.x - x) * e; y += Math.sin(e * Math.PI) * 26 * z; }
        return { id, i, x, y, z };
      }).sort((a, b) => a.z - b.z);
      for (const { id, i, x, y } of list) {
        const open = mode === 'mostra' ? clamp(clock * 3, 0, 1) : mode === 'svela' && (i === chosen || id === home) ? clamp((1.4 - clock) * 5, 0, 1) : 0;
        if (id === home && open) k.me(x, y + 34 * size, 84 * size, mode === 'svela' ? (order[chosen] === home ? 'scatenato' : 'triste') : 'felice');
        const up = open * 104 * size;
        k.oval(x, y + 40 * size, 34 * size, 6 * size, 'rgba(20,12,8,.35)'); k.figura('vasogiu', x, y + 2 * size - up, 80 * size);
      }
      k.text({ mostra: 'Guarda bene', mescola: 'Seguilo', scegli: 'Dove si è nascosto?', svela: order[chosen] === home ? 'Trovato' : 'Era qui' }[mode], k.W / 2, k.H * 0.9, 24);
    },
  };
}

export function coppie(k) {
  k.time(60);
  let cards = [], open = [], wait = 0, level = 0, joy = 0;
  const shape = () => (k.W > k.H ? [6, 2 + Math.min(2, level)] : [4, 3 + Math.min(3, level)]);
  let cols, rows;
  const deal = () => { [cols, rows] = shape(); const n = (cols * rows) / 2; const faces = shuffled(Array.from({ length: 12 }, (_, i) => i)).slice(0, n); cards = shuffled([...faces, ...faces]).map((f) => ({ f, turn: 0, up: false, done: false })); open = []; };
  const spot = (i) => { const s = Math.min((k.W - 24) / cols, (k.H - TOP - 100) / rows); return { s, x: k.W / 2 + ((i % cols) - (cols - 1) / 2) * s, y: TOP + ((k.H - TOP - 100) / 2) + (Math.floor(i / cols) - (rows - 1) / 2) * s }; };
  deal();
  return {
    cards: () => cards.map((c, i) => ({ ...c, ...spot(i) })),
    update(dt) {
      joy = Math.max(0, joy - dt);
      for (const c of cards) c.turn = clamp(c.turn + (c.up || c.done ? 5 : -5) * dt, 0, 1);
      if (wait && (wait = Math.max(0, wait - dt)) === 0) {
        if (cards.every((c) => c.done)) { level++; k.left += 20; deal(); } else { for (const c of open) c.up = false; open = []; }
      }
    },
    down(p) {
      if (wait) return;
      const i = cards.findIndex((_, j) => { const s = spot(j); return Math.abs(s.x - p.x) < s.s / 2 && Math.abs(s.y - p.y) < s.s / 2; });
      const c = cards[i];
      if (!c || c.up || c.done) return;
      c.up = true; open.push(c); k.tone(494, 0.07, 0.09);
      if (open.length < 2) return;
      if (open[0].f === open[1].f) { for (const o of open) o.done = true; open = []; k.add(1, spot(i).x, spot(i).y - 20); k.tone(784, 0.22); k.buzz(12); joy = 0.8; if (cards.every((o) => o.done)) { k.tone(1046, 0.4); wait = 0.9; } } else wait = 0.75;
    },
    draw(g) {
      k.scene(DAY, 0.86);
      cards.forEach((c, i) => {
        const { x, y, s } = spot(i), a = Math.abs(Math.cos(c.turn * Math.PI)), face = c.turn > 0.5, h = s * 0.44;
        g.save(); g.translate(x, y); g.scale(Math.max(0.04, a), 1); g.globalAlpha = c.done ? 0.55 : 1;
        k.figura(face ? 'carta' : 'dorso', 0, 0, h * 2.3);
        if (face) { if (c.f < FOODS) food(k, c.f, 0, 0, h / 25); else k.figura(`fiore${c.f - FOODS}`, 0, 0, h * 1.35); }
        g.restore(); g.globalAlpha = 1;
      });
      k.me(k.W / 2, k.H - 20, 88, joy ? 'scatenato' : 'curioso');
    },
  };
}

// ---------- tris ----------
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** La riga vinta da qualcuno, oppure null. */
export const won = (b) => LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[y] === b[z]) ?? null;
/** La mossa della lumaca: chiude, blocca, poi centro e angoli. */
export function reply(b) {
  for (const who of [2, 1]) for (const l of LINES) { const free = l.filter((i) => !b[i]); if (free.length === 1 && l.every((i) => !b[i] || b[i] === who)) return free[0]; }
  return [4, 0, 2, 6, 8, 1, 3, 5, 7].find((i) => !b[i]);
}
export function tris(k) {
  k.lives(3);
  // Dopo trenta punti la lumaca si accontenta del pari: così nessuna partita dura per sempre.
  const sly = () => k.score >= 30;
  let b = Array(9).fill(0), mine = true, clock = 0, first = true, line = null, mood = 'curioso';
  const box = () => { const s = (steso(k) ? Math.min(k.W - 210, k.H - 66) : Math.min(k.W * 0.86, k.H - TOP - 170)) / 3; return { s, x: k.W / 2 - s * 1.5, y: steso(k) ? 18 : TOP + 34 }; };
  const check = () => {
    line = won(b);
    if (!line && b.includes(0)) return false;
    const who = line ? b[line[0]] : 0; clock = 1.5; mood = who === 1 ? 'scatenato' : who ? 'triste' : 'felice';
    if (who === 1) { k.add(3, k.W / 2, k.H * 0.5); k.tone(784, 0.3); } else if (who === 2) k.hurt(); else if (sly()) k.hurt(); else { k.add(1, k.W / 2, k.H * 0.5); k.tone(523, 0.2); }
    mine = null; return true;
  };
  return {
    board: () => ({ b, mine, ...box() }),
    update(dt) {
      if (mine === true) return;
      if ((clock -= dt) > 0) return;
      if (mine === null) { b = Array(9).fill(0); line = null; first = !first; mine = first; clock = 0.7; mood = 'curioso'; return; }
      // Ogni tanto si distrae: sempre meno, più vinci.
      const free = b.flatMap((v, i) => (v ? [] : [i]));
      b[Math.random() < Math.max(0.12, 0.5 - k.score * 0.03) ? free[pick(free.length)] : reply(b)] = 2; k.tone(330, 0.12, 0.1, 'triangle');
      mine = true; check();
    },
    down(p) {
      if (mine !== true) return;
      const { s, x, y } = box(), c = Math.floor((p.x - x) / s), r = Math.floor((p.y - y) / s);
      if (c < 0 || r < 0 || c > 2 || r > 2 || b[r * 3 + c]) return;
      b[r * 3 + c] = 1; k.tone(587, 0.12); k.buzz(10); mine = false; clock = 0.6; check();
    },
    draw(g) {
      k.scene(DAY, 0.86);
      const { s, x, y } = box();
      k.tavola(x - 6, y - 6, s * 3 + 12, s * 3 + 12, 0.7);
      for (const i of [1, 2]) { k.figura('legnetto', x + s * i, y + s * 1.5, s * 3 - 10, { turn: Math.PI / 2 }); k.figura('legnetto', x + s * 1.5, y + s * i, s * 3 - 10); }
      b.forEach((v, i) => {
        const X = x + (i % 3 + 0.5) * s, Y = y + (Math.floor(i / 3) + 0.5) * s, q = s / 100, lit = line?.includes(i) ? 1 + Math.sin(k.t * 12) * 0.07 : 1;
        if (v === 1) k.me(X, Y + 46 * q, 118 * q * lit, mood === 'scatenato' ? 'scatenato' : 'felice');
        if (v === 2) k.figura('lumaca0', X, Y, 88 * q * lit);
      });
      if (line) { const p = (i) => [x + (i % 3 + 0.5) * s, y + (Math.floor(i / 3) + 0.5) * s]; g.globalAlpha = 0.8; k.stroke([p(line[0]), p(line[2])], '#e2c06a', 7); g.globalAlpha = 1; }
      k.me(steso(k) ? x / 2 : k.W * 0.26, k.H - 20, 100, mood);
      k.text(mine === true ? 'Tocca a te' : mine === false ? 'La lumaca pensa' : line ? (b[line[0]] === 1 ? 'Hai vinto' : 'Vince la lumaca') : sly() ? 'Pari: un cuore' : 'Pari', ...(steso(k) ? [k.W / 2, k.H - 14, 18] : [k.W * 0.66, k.H * 0.93, 20]));
      if (sly() && steso(k)) ['Lumaca furba:', 'anche il pari', 'costa un cuore'].forEach((t, i) => k.text(t, k.W - x / 2, k.H * 0.45 + i * 18, 13)); else if (sly()) k.text('Lumaca furba: anche il pari costa un cuore', k.W / 2, TOP + 22, 14);
    },
  };
}

/** Un numero da 0 a 1 sempre uguale per lo stesso n: sassi ed erba non cambiano posto mentre la strada scorre. */
const caso = (n) => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };
export function carriola(k) {
  // Il tempo è l'acqua per la strada: gli annaffiatoi si diradano e danno sempre meno, quindi prima o poi si resta a secco.
  k.lives(3); k.time(22);
  const G = 720, FIRST = 1500;
  const gap = (n) => 1700 + Math.min(1500, n * 170), bonus = (n) => Math.max(4, 9 - Math.floor(n / 2));
  // Le colline: diverse a ogni partita, dolci all'inizio, più alte andando avanti.
  const p = k.rand(0, 6), q = k.rand(0, 6), w = k.rand(0, 6);
  const h = (x) => { const a = Math.min(1, x / 9000) * 0.8 + 0.7; return x < 0 ? 0 : a * (46 * Math.sin(x / 150 + p) + 30 * Math.sin(x / 83 + q) + 58 * Math.sin(x / 330 + w)) * Math.min(1, x / 260); };
  const slope = (x) => Math.atan((h(x + 3) - h(x - 3)) / 6);
  let x = 40, y = h(40), v = 0, vy = 0, a = 0, air = 0, gas = false, safe = 0, things = [], nextAt = 420, far = 0, cans = 0, canAt = FIRST, beep = 0;
  return {
    // Per le prove: chi è in aria e quanto è storto rispetto al terreno.
    tilt: () => (air ? a - slope(x) : 0),
    update(dt) {
      safe = Math.max(0, safe - dt);
      if (!air) {
        const s = slope(x);
        v += ((gas ? 430 : -30) - G * Math.sin(s) - v * 0.75) * dt; v = clamp(v, -120, 420);
        const nx = Math.max(10, x + v * Math.cos(s) * dt), free = y + v * Math.sin(s) * dt - 0.5 * G * dt * dt;
        if (free > h(nx) + 0.03) { air = 0.001; vy = v * Math.sin(s) - G * dt; v *= Math.cos(s); y = free; } else { y = h(nx); a += (slope(nx) - a) * Math.min(1, dt * 16); }
        x = nx;
      } else {
        air += dt; vy -= G * dt; x = Math.max(10, x + v * dt); y += vy * dt; a += (gas ? 2.7 : -2.2) * dt;
        if (y <= h(x)) {
          const s = slope(x), off = Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s)));
          y = h(x); v = (v * Math.cos(s) + vy * Math.sin(s)) * 0.96;
          if (off > 0.85 && !safe) { safe = 1.4; v *= 0.2; k.hurt(); } else if (air > 0.5) { k.add(5, k.W * 0.3, k.H * 0.4); k.tone(880, 0.15); }
          a = s; air = 0;
        }
      }
      while (nextAt < x + k.W + 200) {
        const can = nextAt >= canAt;
        things.push({ x: nextAt, kind: can ? 'acqua' : 'fiore', more: bonus(cans) });
        if (can) canAt += gap(cans++);
        nextAt += 170;
      }
      if (k.left < 6 && (beep -= dt) <= 0) { beep = 1; k.tone(330, 0.08, 0.09, 'triangle'); }
      for (const o of things) if (!o.done && Math.abs(o.x - x) < 34 && Math.abs(h(o.x) + 26 - y - 20) < 60) { o.done = true; if (o.kind === 'acqua') { k.left = Math.min(28, k.left + o.more); k.tone(660, 0.25); k.pops.push({ x: k.W * 0.3, y: k.H * 0.45, text: `+${o.more} s`, t: 0 }); k.hud(); } else { k.add(2, k.W * 0.3, k.H * 0.45); k.tone(784, 0.12); } }
      things = things.filter((o) => !o.done && o.x > x - 300);
      const metres = Math.floor(x / 40); if (metres > far) { k.add(metres - far); far = metres; }
    },
    down() { gas = true; }, up() { gas = false; },
    draw(g) {
      const { W, H } = k, X = W * 0.3, base = H * 0.66 + clamp(y, -60, 200) * 0.55, Y = (wy) => base - wy;
      k.scene(DAY, 0.7, { corre: x * 0.08 + 0.01 });
      for (let i = 0; i < 5; i++) k.nube(((i * 151 - x * 0.12) % (W + 160) + W + 160) % (W + 160) - 80, 100 + ((i * 47) % 100), 1, i, { alpha: 0.8 });
      const terra = g.createLinearGradient(0, base - 90, 0, H); terra.addColorStop(0, '#80603f'); terra.addColorStop(0.5, '#5a412c'); terra.addColorStop(1, '#30231b'); g.fillStyle = terra; g.beginPath(); g.moveTo(0, H + 10); for (let i = -10; i <= W + 10; i += 8) g.lineTo(i, Y(h(x + i - X))); g.lineTo(W + 10, H + 10); g.fill();
      // Sassi e strati nella terra, e l'erba sul ciglio: scorrono con la strada.
      const primo = Math.floor((x - X) / 13); for (let n = primo; n < primo + W / 13 + 2; n++) { const wx = n * 13, px = X + wx - x, r = caso(n), top = Y(h(wx)); if (n % 3 === 0) k.oval(px, top + 26 + r * (H - top), 5 + r * 5, 4 + r * 3, r < 0.5 ? '#75655a' : '#5d4c40'); }
      g.lineJoin = g.lineCap = 'round'; for (const [c, w, dy] of [['#3f5a30', 13, 5], ['#71904a', 6, 1]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = -10; i <= W + 10; i += 8) g[i < 0 ? 'moveTo' : 'lineTo'](i, Y(h(x + i - X)) + dy); g.stroke(); }
      for (const [c, z] of [['#4c6a37', 0], ['#8fab5b', 1]]) { g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); const da = Math.floor((x - X) / 5); for (let n = da + z; n < da + W / 5 + 2; n += 2) { const wx = n * 5, r = caso(n), px = X + wx - x, py = Y(h(wx)) + 3; g.moveTo(px, py); g.lineTo(px + (r - 0.4) * 7, py - 6 - r * 9); } g.stroke(); }
      for (const o of things) {
        const px = X + o.x - x, py = Y(h(o.x)) - 26;
        if (o.kind === 'fiore') k.figura(`fiore${Math.round(o.x / 170) % 6}`, px, py, 32, { turn: Math.sin(k.t * 1.6 + o.x) * 0.25 }); else { k.alone(px, py, 34, '#a9dcee', 0.6); k.figura('annaffiatoio', px, py, 46); }
      }
      // Quanta strada manca al prossimo annaffiatoio, e il rosso ai bordi quando il tempo stringe.
      const can = things.find((o) => o.kind === 'acqua' && o.x > x), away = can && can.x - x > W - X;
      k.text(away || !can ? `Acqua tra ${Math.max(1, Math.round(((can?.x ?? canAt) - x) / 40))} m` : 'Acqua in vista', W / 2, 92, 17);
      if (k.left < 6 && k.phase === 'gioco') { g.strokeStyle = '#e2504f'; g.globalAlpha = 0.35 + 0.35 * Math.sin(k.t * 7); g.lineWidth = 16; g.strokeRect(0, 0, W, H); g.globalAlpha = 1; }
      if (!safe || Math.sin(k.t * 30) > -0.2) {
        g.save(); g.translate(X, Y(y)); g.rotate(-a);
        k.me(-2, -37, 112, safe ? 'spaventato' : air ? 'scatenato' : 'felice');
        k.figura('carriola', -8, -26, 104);
        for (const w of [-20, 20]) k.figura('ruota', w, -10, 24, { turn: x / 11 });
        g.restore();
      }
    },
  };
}

/**
 * Il riccio para con quello che si vede: corpo, aculei, braccia e guantoni. x e y sono il pallone visto dal centro
 * del riccio, in unità del disegno (il corpo ha raggio 38); r è il raggio del pallone nelle stesse unità.
 */
export function saved(x, y, r) {
  const near = (ax, ay, bx, by, size) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t) < size + r; };
  return near(0, 0, 0, 0, 40) || near(0, -6, 0, -6, 50) && y < 0 || [-1, 1].some((s) => near(s * 32, 4, s * 53, -24, 6) || near(s * 53, -24, s * 53, -24, 14));
}
export function rigori(k) {
  k.lives(3);
  let from = null, ball = null, keeper = 0, dir = 1, wait = 0, word = '', kick = 0;
  const wide = () => Math.min(k.W * 0.84, k.H * 0.62), goal = () => ({ x: k.W / 2, y: k.H * 0.24, w: wide(), h: wide() * 0.42 });
  const spot = () => ({ x: k.W / 2, y: k.H * 0.8 });
  /** Il riccio com'è disegnato adesso: centro, grandezza e saltello. */
  const hedgehog = () => { const G = goal(), q = (G.h * 0.8) / 100; return { q, x: G.x + keeper * G.w * 0.42, y: G.y + G.h - 34 * q - Math.abs(Math.sin(k.t * 6)) * 4 }; };
  return {
    keeper: () => goal().x + keeper * goal().w * 0.42,
    update(dt) {
      const pace = 0.65 + Math.min(1.5, k.score * 0.07);
      kick = Math.max(0, kick - dt);
      if (!ball || ball.t < 1) { keeper += dir * pace * dt; if (Math.abs(keeper) > 0.9) { keeper = Math.sign(keeper) * 0.9; dir = -dir; } else if (Math.random() < dt * 0.35) dir = -dir; }
      if (wait && (wait = Math.max(0, wait - dt)) === 0) { ball = null; word = ''; }
      if (!ball || ball.t >= 1) return;
      ball.t = Math.min(1, ball.t + dt / 0.55);
      if (ball.t < 1) return;
      const G = goal(), inside = Math.abs(ball.tx - G.x) < G.w / 2 - 8 && ball.ty > G.y + 6 && ball.ty < G.y + G.h, me = hedgehog(), stop = saved((ball.tx - me.x) / me.q, (ball.ty - me.y) / me.q, 12 / me.q);
      wait = 0.9;
      if (inside && !stop) { const corner = Math.abs(ball.tx - G.x) > G.w * 0.36; word = corner ? 'All\'angolino' : 'Gol'; k.add(corner ? 2 : 1, ball.tx, ball.ty); k.tone(784, 0.3); k.buzz(20); } else { word = inside ? 'Parata' : 'Fuori'; if (inside) ball.held = [ball.tx - me.x, ball.ty - me.y]; k.hurt(); }
    },
    down(p) { if (!ball) from = p; },
    up(p) {
      if (!from || ball) return;
      const dx = p.x - from.x, dy = p.y - from.y; from = null;
      if (dy > -30) return;
      // La direzione del dito decide dove, la lunghezza quanto in alto.
      const G = goal(), S = spot(), run = S.y - (G.y + G.h * 0.55), force = clamp(Math.hypot(dx, dy) / (k.H * 0.3), 0.35, 1.5);
      ball = { t: 0, tx: S.x + (dx / -dy) * run, ty: G.y + G.h * (1.25 - force * 0.78) }; kick = 0.3; k.tone(196, 0.12, 0.2, 'triangle');
    },
    draw(g) {
      // Il prato comincia sempre dietro ai pali, così la porta non resta sospesa davanti alle colline.
      const G = goal(), S = spot(), prato = Math.min(0.46, (G.y + G.h * 0.8) / k.H), riga = (1 - prato) / 5;
      k.scene(DAY, prato - 0.02);
      k.erba(k.H * prato, 0.12); for (let i = 0; i < 5; i += 2) { g.fillStyle = 'rgba(236,244,200,.07)'; g.fillRect(0, k.H * (prato + i * riga), k.W, k.H * riga); }
      k.oval(G.x, G.y + G.h, G.w * 0.54, 6, 'rgba(14,28,18,.3)');
      const L = G.x - G.w / 2, B = G.y + G.h;
      g.strokeStyle = '#ffffff'; g.globalAlpha = 0.4; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= 14; i++) { g.moveTo(L + (G.w * i) / 14, G.y); g.lineTo(L + (G.w * i) / 14, B); } for (let i = 0; i <= 7; i++) { g.moveTo(L, G.y + (G.h * i) / 7); g.lineTo(L + G.w, G.y + (G.h * i) / 7); } g.stroke(); g.globalAlpha = 1;
      for (const X of [L, L + G.w]) k.figura('asse0', X, G.y + G.h / 2, G.h + 6, { turn: -Math.PI / 2, alto: 8 / ((28 * (G.h + 6)) / 200) }); k.figura('asse0', G.x, G.y, G.w + 14, { alto: 9 / ((28 * (G.w + 14)) / 200) });
      // Il portiere: un riccio con i guantoni.
      const { x: X, y: Y, q } = hedgehog();
      g.save(); g.translate(X, Y); g.scale(q, q);
      k.figura('riccio', 0, -13, 144);
      g.restore();
      k.me(S.x - 78, S.y + 40, 120, word === 'Parata' || word === 'Fuori' ? 'triste' : word ? 'scatenato' : 'felice', { tilt: kick ? 0.25 : 0 });
      // Il pallone parato resta tra i guantoni.
      const t = ball?.t ?? 0, r = 21 - t * 9;
      const bx = ball?.held ? X + ball.held[0] : ball ? S.x + (ball.tx - S.x) * t : S.x, by = ball?.held ? Y + ball.held[1] : ball ? S.y + (ball.ty - S.y) * t - Math.sin(t * Math.PI) * 40 : S.y;
      if (!ball) k.oval(S.x, S.y + 20, 20, 5, 'rgba(14,28,18,.4)');
      k.figura('cuoio', bx, by, r * 2.2, { turn: t * 9 });
      k.text(word || (ball ? '' : 'Scorri verso la porta'), k.W / 2, k.H * 0.59, word ? 26 : 19);
    },
  };
}

export function ninfee(k) {
  k.lives(3);
  let at = 0, pads = [], pos = 0, jump = null, sink = 0, splash = 0;
  const STEP = 96;
  // Mai due buchi di fila: con il salto corto o lungo si passa sempre.
  const grow = () => { while (pads.length < at + 14) pads.push(pads.length < 3 || !pads.at(-1) || Math.random() < 0.62); };
  const patience = () => Math.max(0.75, 2.4 - k.score * 0.025);
  grow();
  return {
    next: () => (pads[at + 1] ? 1 : 2),
    update(dt) {
      grow(); splash = Math.max(0, splash - dt);
      if (jump) {
        jump.t += dt / 0.24; pos = jump.from + (jump.to - jump.from) * Math.min(1, jump.t);
        if (jump.t < 1) return;
        at = pos = jump.to; jump = null; sink = 0;
        if (pads[at]) { k.add(1); k.tone(440 + (k.score % 8) * 40, 0.09, 0.1); } else fall();
        return;
      }
      if (k.score > 0 && (sink += dt) > patience()) fall();
      function fall() { splash = 0.7; k.hurt(); sink = 0; pads[at] = true; }
    },
    down(p) { if (!jump) { jump = { from: at, to: at + (p.x < k.W / 2 ? 1 : 2), t: 0 }; k.buzz(8); } },
    draw() {
      const { W, H, g } = k, X = W * 0.26, Y = H * 0.62;
      k.scene(DAY, 0.36, { corre: pos * 9 + 0.01 }); k.acqua(H * 0.44, H, pos * 40);
      for (let i = 0; i < 9; i++) { const px = ((i * 71 - pos * 30) % (W + 60) + W + 60) % (W + 60) - 30; k.figura('canna', px, H * 0.45 - 38, 44, { flip: i % 2 > 0 }); }
      for (let i = Math.max(0, at - 4); i < pads.length; i++) { if (!pads[i]) continue; const px = X + (i - pos) * STEP; if (px > W + 60) break; const low = i === at && !jump && k.score ? clamp(sink / patience(), 0, 1) : 0; const fiorita = i % 5 === 3; k.figura(low > 0.6 ? 'ninfeasecca' : fiorita ? 'ninfeafiore' : 'ninfea', px, Y + (fiorita && low <= 0.6 ? -2 : 6) + low * 14, 84); }
      const hop = jump ? Math.sin(Math.min(1, jump.t) * Math.PI) * (jump.to - jump.from > 1 ? 84 : 54) : 0;
      k.me(X, Y + 10 - hop + (jump ? 0 : clamp(sink / patience(), 0, 1) * 14), 106, splash ? 'triste' : jump ? 'scatenato' : 'felice', { tilt: jump ? 0.12 : 0 });
      if (splash) for (let i = 0; i < 9; i++) k.disc(X + (i - 4) * 14 * (1.6 - splash), Y + 6 - Math.sin((0.7 - splash) * 4.5) * (50 - Math.abs(i - 4) * 9), 5, '#d5f0fb');
      g.globalAlpha = 0.3; g.fillStyle = '#17301f'; g.fillRect(0, H * 0.84, W / 2 - 3, H); g.fillRect(W / 2 + 3, H * 0.84, W, H); g.globalAlpha = 1;
      k.text('Salto corto', W * 0.25, H * 0.93, 19, '#ffffff'); k.text('Salto lungo', W * 0.75, H * 0.93, 19, '#ffffff');
    },
  };
}

export function torre(k) {
  const HIGH = 30, COLORS = [1, 2, 3, 4, 5, 0];
  let floors = [{ x: k.W / 2, w: Math.min(180, k.W * 0.5) }], run = null, bits = [], cam = 0, joy = 0, streak = 0;
  const launch = () => { const last = floors.at(-1); run = { w: last.w, t: 0, side: floors.length % 2 ? 1 : -1 }; };
  const runX = () => k.W / 2 - Math.cos(run.t * (0.95 + Math.min(1.75, k.score * 0.024))) * run.side * Math.min(k.W * 0.44, 190);
  const level = (i) => k.H * 0.86 - i * HIGH + cam;
  launch();
  return {
    offset: () => runX() - floors.at(-1).x,
    update(dt) {
      joy = Math.max(0, joy - dt); if (run) run.t += dt;
      cam += (Math.max(0, (floors.length - 6) * HIGH) - cam) * Math.min(1, dt * 5);
      for (const b of bits) { b.t += dt; b.y += b.t * 700 * dt; b.turn += b.spin * dt; } bits = bits.filter((b) => b.t < 1.4);
    },
    down() {
      if (!run) return;
      const last = floors.at(-1), x = runX(), off = x - last.x, i = floors.length;
      if (Math.abs(off) >= last.w) { bits.push({ x, y: level(i), w: run.w, c: COLORS[i % 6], t: 0, turn: 0, spin: Math.sign(off) }); run = null; k.tone(196, 0.4, 0.14, 'triangle'); return k.end(); }
      if (Math.abs(off) < 8) { streak++; floors.push({ x: last.x, w: Math.min(190, last.w + (streak > 1 ? 12 : 0)) }); k.add(2, last.x, level(i) - 30); k.tone(660 + Math.min(8, streak) * 60, 0.2); joy = 0.8; k.buzz(20); }
      else { streak = 0; const w = last.w - Math.abs(off); floors.push({ x: last.x + off / 2, w }); bits.push({ x: last.x + off / 2 + Math.sign(off) * (last.w / 2), y: level(i), w: Math.abs(off), c: COLORS[i % 6], t: 0, turn: 0, spin: Math.sign(off) * 2 }); k.add(1, x, level(i) - 30); k.tone(440, 0.1); k.buzz(8); }
      launch();
    },
    draw(g) {
      const { W, H } = k, up = Math.min(1, cam / 1600);
      k.salita(DAY, 0.88, cam, up);
      for (let i = 0; i < 6; i++) k.nube((i * 131) % W, ((i * 143 + cam * 0.5) % (H + 100)) - 50, 1, i, { alpha: 0.85 - up * 0.6 });
      const block = (x, y, w, c) => { k.figura(`asse${c}`, x, y + (HIGH - 2) / 2, w, { taglia: Math.max(0.02, Math.min(1, w / 200)) }); g.fillStyle = 'rgba(24,14,8,.45)'; g.fillRect(x + w / 2 - 2, y, 2, HIGH - 2); g.fillStyle = 'rgba(255,240,210,.3)'; g.fillRect(x - w / 2, y, 1.6, HIGH - 2); if (w > 40) for (const q of [-1, 1]) k.disc(x + q * (w / 2 - 9), y + 14, 2.6, '#3b3431'); };
      floors.forEach((f, i) => { if (level(i) < H + 40) block(f.x, level(i), f.w, i ? COLORS[i % 6] : 0); });
      for (const b of bits) { g.save(); g.translate(b.x, b.y); g.rotate(b.turn); block(0, 0, b.w, b.c); g.restore(); }
      const last = floors.at(-1);
      k.me(last.x, level(floors.length - 1) + 3, 86, !run ? 'spaventato' : joy ? 'scatenato' : 'curioso');
      if (run) block(runX(), level(floors.length) - 92, run.w, COLORS[floors.length % 6]);
    },
  };
}
