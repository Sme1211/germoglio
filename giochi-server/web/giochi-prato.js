// Pesca allo stagno, Minigolf e Nascondino. k è la partita (vedi giochi.js).
const DAY = ['#8fb5c6', '#5f9a80', '#3f8558'];
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- pesca allo stagno ----------
/** I pesci: quanto valgono, quanto corrono e a che profondità stanno (0 è il pelo dell'acqua, 1 il fondo). */
const PESCI = { carpa0: { n: 1, v: 42, da: 0.12, a: 0.6, w: 46 }, carpa1: { n: 2, v: 62, da: 0.34, a: 0.85, w: 52 }, carpaoro: { n: 5, v: 96, da: 0.66, a: 0.98, w: 44 }, scarpa: { n: 0, v: 26, da: 0.2, a: 0.9, w: 34 } };
/** Tirarne su più di uno insieme conviene. */
const INSIEME = [0, 0, 1, 3], MASSIMO = 3;
export function pesca(k) {
  k.time(70);
  let y0, cima, amo, meta, giu = false, presi = [], branco = [], fermo = 0, prossimo = 0, spruzzo = 0, tuffi = [];
  const misura = () => { y0 = k.H * (k.H > k.W ? 0.3 : 0.38); cima = { x: k.W / 2, y: y0 - 58 }; };
  misura(); amo = { x: cima.x, y: y0 + 16 }; meta = { ...amo };
  const fondo = () => k.H - 26, foga = () => 1 + k.t / 110;
  function nuovo(ovunque = false) {
    const q = Math.random(), kind = q < 0.46 ? 'carpa0' : q < 0.74 ? 'carpa1' : q < 0.84 ? 'carpaoro' : 'scarpa', p = PESCI[kind], s = Math.random() < 0.5 ? 1 : -1;
    branco.push({ kind, s, x: ovunque ? k.rand(20, k.W - 20) : s > 0 ? -40 : k.W + 40, y: y0 + 26 + (fondo() - y0 - 26) * k.rand(p.da, p.a), v: p.v * k.rand(0.8, 1.25), f: k.rand(0, 6) });
  }
  for (let i = 0; i < 6; i++) nuovo(true);
  const mira = (p) => { meta = { x: lim(p.x, 16, k.W - 16), y: lim(p.y, y0 + 12, fondo()) }; };
  const su = () => { giu = false; meta = { x: cima.x, y: y0 + 8 }; };
  return {
    resize() { misura(); su(); for (const b of branco) b.y = lim(b.y, y0 + 26, fondo()); amo.y = lim(amo.y, y0, fondo()); },
    vede: () => ({ amo, branco, presi, y0, fermo }),
    down(p) { giu = true; mira(p.id === 'tasto' ? { x: cima.x, y: k.H * 0.66 } : p); }, move(p) { if (giu) mira(p); }, up: su,
    arrow(dx, dy) { giu = true; mira({ x: meta.x + dx * 46, y: meta.y + dy * 46 }); },
    update(dt) {
      fermo = Math.max(0, fermo - dt); spruzzo = Math.max(0, spruzzo - dt); tuffi = tuffi.filter((t) => (t.t += dt) < 1.1);
      const v = (330 - presi.length * 45) * (fermo ? 0.25 : 1) * dt, dx = meta.x - amo.x, dy = meta.y - amo.y, d = Math.hypot(dx, dy);
      if (d > 0.01) { const q = Math.min(1, v / d); amo.x += dx * q; amo.y += dy * q; }
      if ((prossimo -= dt) <= 0) { prossimo = k.rand(0.45, 0.95) / foga(); if (branco.length < 13) nuovo(); }
      for (const b of branco) { b.x += b.s * b.v * foga() * dt; b.f += dt; b.y += Math.sin(b.f * 1.7) * 7 * dt; }
      branco = branco.filter((b) => b.x > -60 && b.x < k.W + 60);
      for (const b of branco) {
        if (Math.hypot(b.x + b.s * 12 - amo.x, b.y - amo.y) > 19) continue;
        if (b.kind === 'scarpa') {
          if (fermo) continue;
          fermo = 0.8; b.via = true; k.tone(196, 0.25, 0.12, 'triangle'); k.buzz(40);
          for (const p of presi) branco.push({ kind: p, s: Math.random() < 0.5 ? 1 : -1, x: amo.x, y: amo.y + 30, v: 150, f: 0 }); presi = []; break;
        }
        if (presi.length < MASSIMO && b.v < 145) { b.via = true; presi.push(b.kind); k.tone(494 + presi.length * 82, 0.12); k.buzz(12); break; }
      }
      branco = branco.filter((b) => !b.via);
      if (presi.length && amo.y < y0 + 15) {
        const n = presi.reduce((s, p) => s + PESCI[p].n, 0) + INSIEME[presi.length]; k.add(n, amo.x, y0 - 14); spruzzo = 0.5; [659, 784, 988].slice(0, presi.length).forEach((f) => k.tone(f, 0.2, 0.1));
        presi.forEach((p, i) => tuffi.push({ p, t: -i * 0.12, x: amo.x, s: i % 2 ? -1 : 1 })); presi = [];
      }
    },
    draw(g) {
      k.scene(DAY, y0 / k.H + 0.02); k.acqua(y0, k.H, 0, ['#7fb0ba', '#173c4e']);
      for (let i = 0; i < 9; i++) { const x = ((i * 47.3) % 1.07) * k.W * 0.94 + ((i * 131) % k.W), q = (k.t * 14 + i * 57) % (k.H - y0); k.disc(x % k.W, k.H - q, 1.6 + (i % 3), '#d9eef2', 0.22); }
      k.figura('canna', k.W * 0.08, k.H - 46, 62); k.figura('canna', k.W * 0.93, k.H - 40, 54, { flip: true });
      const x = k.W / 2 - 78; k.figura('pontile', x - 6, y0 + 8, 150); k.me(x - 4, y0 - 6, 92, spruzzo ? 'scatenato' : fermo ? 'triste' : 'felice');
      const punta = { x: cima.x, y: cima.y + (presi.length + (fermo ? 1 : 0)) * 4 }; k.stroke([[x + 22, y0 - 30], [(x + 22 + punta.x) / 2 + 6, punta.y - 6], [punta.x, punta.y]], '#6d4a2e', 3.4);
      k.stroke([[punta.x, punta.y], [punta.x + (amo.x - punta.x) * 0.2, y0], [amo.x, amo.y]], '#f1eee0', 1.1);
      for (const b of branco) { const p = PESCI[b.kind]; if (b.kind === 'scarpa') k.figura('scarpa', b.x, b.y, p.w, { turn: Math.sin(b.f) * 0.4, alpha: 0.95 }); else k.figura(b.kind, b.x, b.y, p.w, { flip: b.s < 0, turn: b.s * Math.sin(b.f * 5) * 0.06 }); }
      presi.forEach((p, i) => k.figura(p, amo.x + (i - (presi.length - 1) / 2) * 13, amo.y + 20, PESCI[p].w * 0.86, { turn: -Math.PI / 2 + Math.sin(k.t * 9 + i) * 0.16 }));
      g.strokeStyle = '#dfe4e2'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(amo.x, amo.y - 7); g.lineTo(amo.x, amo.y + 3); g.arc(amo.x - 4, amo.y + 3, 4, 0, Math.PI); g.stroke();
      for (const t of tuffi) if (t.t > 0) { const q = t.t / 1.1; k.figura(t.p, t.x + t.s * (20 + q * 70), y0 + 6 - Math.sin(q * Math.PI) * 58, PESCI[t.p].w * 0.9, { flip: t.s < 0, turn: t.s * (q - 0.5) * 2 }); }
      if (spruzzo) for (let i = 0; i < 7; i++) k.disc(amo.x + (i - 3) * 9, y0 - Math.sin((1 - spruzzo * 2) * Math.PI) * (16 + (i % 3) * 8), 2.4, '#e4f3f3', 0.9);
    },
  };
}

// ---------- minigolf ----------
// Una buca sta in un rettangolo di 300 x 520, con la partenza in basso. muri: x, y, largo, alto. sassi: x, y, raggio. sabbia e acqua: x, y e due raggi.
// mulini: x, y, braccio, giri al secondo. spinge: x, y, largo, alto e verso (sotto c'è una discesa).
export const BUCHE = [
  { da: [150, 455], a: [150, 95], sabbia: [[62, 250, 46, 34]] },
  { da: [150, 455], a: [150, 80], muri: [[95, 262, 110, 18]] },
  { da: [70, 455], a: [230, 80], muri: [[0, 300, 170, 18]] },
  { da: [150, 455], a: [150, 90], sassi: [[96, 270, 24], [204, 270, 24], [150, 190, 20]] },
  { da: [150, 455], a: [150, 80], acqua: [[150, 270, 88, 40]] },
  { da: [60, 455], a: [60, 80], muri: [[0, 262, 190, 18]], sabbia: [[242, 330, 40, 36]] },
  { da: [150, 455], a: [150, 80], mulini: [[150, 250, 66, 0.22]] },
  { da: [150, 455], a: [235, 75], muri: [[120, 60, 16, 170], [120, 330, 180, 16]], sassi: [[48, 300, 20]] },
  { da: [240, 455], a: [60, 80], spinge: [[0, 215, 300, 96, 0.9, 0]], muri: [[104, 40, 16, 110]] },
  { da: [150, 455], a: [150, 75], muri: [[0, 340, 116, 16], [184, 340, 116, 16]], mulini: [[150, 215, 78, -0.28]] },
  { da: [60, 455], a: [240, 80], acqua: [[78, 270, 64, 46], [242, 190, 44, 26]], sassi: [[196, 300, 18]] },
  { da: [150, 455], a: [150, 70], muri: [[60, 118, 180, 14]], spinge: [[60, 240, 180, 90, 0, 1]], sassi: [[40, 200, 18], [260, 200, 18]] },
];
export const PUNTI_BUCA = [0, 10, 7, 5, 3, 2, 1], COLPI = 8;
const L = 300, A = 520, PALLA = 7.5, BUCA = 12.5, FORZA = 640;
const specchia = (b) => ({ ...b, da: [L - b.da[0], b.da[1]], a: [L - b.a[0], b.a[1]], ...Object.fromEntries(['muri', 'sassi', 'sabbia', 'acqua', 'mulini', 'spinge'].filter((n) => b[n]).map((n) => [n, b[n].map((o) => (n === 'muri' ? [L - o[0] - o[2], ...o.slice(1)] : n === 'spinge' ? [L - o[0] - o[2], o[1], o[2], o[3], -o[4], o[5]] : n === 'mulini' ? [L - o[0], o[1], o[2], -o[3]] : [L - o[0], ...o.slice(1)]))])) });
const dentro = ([x, y, a, b], p) => ((p.x - x) / a) ** 2 + ((p.y - y) / b) ** 2 < 1;
const bracci = ([x, y, l, giri], t) => { const a = t * giri * Math.PI * 2; return [Math.cos(a) * l, Math.sin(a) * l].reduce((c, s) => [{ x: x - c, y: y - s }, { x: x + c, y: y + s }]); };

/** Un passo della pallina: rimbalzi, sabbia, discese. Restituisce cosa è successo: acqua, buca, urto o niente. */
export function rotola(b, p, t, dt) {
  let che = null; const v = Math.hypot(p.vx, p.vy), attrito = (b.sabbia ?? []).some((o) => dentro(o, p)) ? 720 : 165;
  for (const [x, y, w, h, ax, ay] of b.spinge ?? []) if (p.x > x && p.x < x + w && p.y > y && p.y < y + h && v > 8) { p.vx += ax * 230 * dt; p.vy += ay * 230 * dt; }
  const f = v > 0 ? Math.max(0, v - attrito * dt) / v : 0; p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt;
  const urta = (nx, ny, fuori, vx = 0, vy = 0) => { p.x += nx * fuori; p.y += ny * fuori; const q = (p.vx - vx) * nx + (p.vy - vy) * ny; if (q < 0) { p.vx -= 1.78 * q * nx; p.vy -= 1.78 * q * ny; che = 'urto'; } };
  const da = (cx, cy, r, vx, vy) => { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 0.01; if (d < r + PALLA) urta(dx / d, dy / d, r + PALLA - d, vx, vy); };
  if (p.x < PALLA) urta(1, 0, PALLA - p.x); if (p.x > L - PALLA) urta(-1, 0, p.x - L + PALLA); if (p.y < PALLA) urta(0, 1, PALLA - p.y); if (p.y > A - PALLA) urta(0, -1, p.y - A + PALLA);
  for (const [x, y, w, h] of b.muri ?? []) da(lim(p.x, x, x + w), lim(p.y, y, y + h), 0);
  for (const [x, y, r] of b.sassi ?? []) da(x, y, r);
  for (const m of b.mulini ?? []) {
    const [x, y, l, giri] = m, a = t * giri * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), q = lim((p.x - x) * cx + (p.y - y) * cy, -l, l), w = giri * Math.PI * 2;
    da(x + cx * q, y + cy * q, 6, -cy * q * w, cx * q * w);
  }
  if ((b.acqua ?? []).some((o) => dentro(o, p))) return 'acqua';
  const d = Math.hypot(p.x - b.a[0], p.y - b.a[1]);
  if (d < BUCA && Math.hypot(p.vx, p.vy) < 360) return 'buca';
  return che;
}
export function minigolf(k) {
  const mischia = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const giro = [0, 4, 8].flatMap((da) => mischia(BUCHE.slice(da, da + 4)).slice(0, 3)).map((b) => (Math.random() < 0.5 ? specchia(b) : b));
  let i = 0, b = giro[0], p, colpi, ferma, da = null, mira = null, dopo = 0, festa = 0, angolo = -Math.PI / 2, forza = 0.5, s, ox, oy, fila = false, umore = 'curioso';
  const lato = () => k.W > k.H;
  const misura = () => { const [w, h] = lato() ? [A, L] : [L, A]; s = Math.min((k.W - 26) / w, (k.H - 92) / h); ox = (k.W - w * s) / 2; oy = 76 + (k.H - 84 - h * s) / 2; };
  /** Dal campo allo schermo e ritorno: con lo schermo sdraiato la buca si gioca da sinistra a destra. */
  const S = (x, y) => (lato() ? [ox + (A - y) * s, oy + x * s] : [ox + x * s, oy + y * s]);
  const verso = (dx, dy) => (lato() ? [dy, -dx] : [dx, dy]);
  const posa = () => { b = giro[i]; p = { x: b.da[0], y: b.da[1], vx: 0, vy: 0 }; ferma = { ...p }; colpi = 0; mira = null; angolo = -Math.PI / 2; umore = 'curioso'; };
  misura(); posa();
  const gira = () => Math.hypot(p.vx, p.vy) > 0;
  function tira(dx, dy) { if (gira() || dopo) return; const v = Math.hypot(dx, dy); if (v < 24) return; const q = Math.min(1, FORZA / v); ferma = { x: p.x, y: p.y }; p.vx = dx * q; p.vy = dy * q; colpi++; k.tone(330, 0.09, 0.14, 'triangle'); k.buzz(10); }
  function finita(punti) { if (punti) { const [x, y] = S(...b.a); k.add(punti, x, y - 20); festa = 1; umore = colpi === 1 ? 'scatenato' : 'felice'; (colpi === 1 ? [523, 659, 784, 1047] : [523, 784]).forEach((f) => k.tone(f, 0.22, 0.12)); k.buzz(30); } else umore = 'triste'; p.vx = p.vy = 0; dopo = 1.15; }
  const tiroDa = (q) => { const [x, y] = verso(da.x - q.x, da.y - q.y); return [(x / s) * 5.2, (y / s) * 5.2]; };
  return {
    resize: misura, vede: () => ({ b, p, colpi, buca: i, attesa: dopo > 0, gira: gira(), t: k.t, forza: FORZA }),
    /** Per le prove e per il giocatore finto: un colpo in unità del campo. */
    colpisci: tira,
    down(q) { if (q.id === 'tasto') return tira(Math.cos(angolo) * FORZA * forza, Math.sin(angolo) * FORZA * forza); if (!gira() && !dopo) { da = q; mira = null; } },
    move(q) { if (da) { mira = tiroDa(q); fila = false; } },
    up(q) { if (da && mira && q.id !== 'pausa') tira(...tiroDa(q)); da = null; mira = null; },
    arrow(dx, dy) { if (gira() || dopo) return; fila = true; angolo += dx * 0.07; forza = lim(forza - dy * 0.06, 0.1, 1); },
    update(dt) {
      festa = Math.max(0, festa - dt);
      if (dopo) { dopo -= dt; if (dopo <= 0) { dopo = 0; if (++i >= giro.length) { i = giro.length - 1; return k.end(); } posa(); } return; }
      if (!gira()) { for (const m of b.mulini ?? []) { const v = rotola({ mulini: [m], a: [-99, -99] }, p, k.t, 0.0001); if (v === 'urto') p.vx += 1; } return; }
      for (let q = 0; q < 6 && gira(); q++) {
        const che = rotola(b, p, k.t - dt + (dt * (q + 1)) / 6, dt / 6);
        if (che === 'urto' && Math.hypot(p.vx, p.vy) > 60) k.tone(220 + Math.random() * 60, 0.05, 0.08, 'triangle');
        if (che === 'buca') return finita(PUNTI_BUCA[Math.min(colpi, PUNTI_BUCA.length - 1)]);
        if (che === 'acqua') { const [x, y] = S(p.x, p.y); k.add(0, x, y); k.tone(262, 0.3, 0.12); Object.assign(p, ferma, { vx: 0, vy: 0 }); break; }
      }
      if (!gira() && colpi >= COLPI) finita(0);
    },
    draw(g) {
      k.erba(0, 0.34);
      const [w, h] = lato() ? [A * s, L * s] : [L * s, A * s], R = (x, y, a, c) => { const [x1, y1] = S(x, y), [x2, y2] = S(x + a, y + c); return [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)]; };
      g.fillStyle = 'rgba(8,20,14,.4)'; g.beginPath(); g.roundRect(ox - 9, oy - 5, w + 18, h + 18, 14); g.fill();
      g.fillStyle = '#7d5a3e'; g.beginPath(); g.roundRect(ox - 9, oy - 9, w + 18, h + 18, 13); g.fill(); g.strokeStyle = 'rgba(255,236,200,.4)'; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = '#5f9450'; g.fillRect(ox, oy, w, h); g.fillStyle = 'rgba(240,250,205,.09)'; for (let q = 0; q < 10; q += 2) g.fillRect(...R(0, (q * A) / 10, L, A / 10));
      g.fillStyle = 'rgba(12,30,18,.3)'; g.fillRect(ox, oy, w, 5); g.fillRect(ox, oy, 5, h);
      for (const [x, y, a, c, ax, ay] of b.spinge ?? []) {
        const r = R(x, y, a, c), [vx, vy] = lato() ? [-ay, ax] : [ax, ay], gr = g.createLinearGradient(r[0] + (vx < 0 ? r[2] : 0), r[1] + (vy < 0 ? r[3] : 0), r[0] + (vx > 0 ? r[2] : 0), r[1] + (vy > 0 ? r[3] : 0)); gr.addColorStop(0, 'rgba(235,245,190,.34)'); gr.addColorStop(1, 'rgba(18,48,28,.42)'); g.fillStyle = gr; g.fillRect(...r);
        for (let q = 0; q < 6; q++) { const u = ((q / 6 + k.t * 0.25) % 1), cx = r[0] + r[2] * (vx ? (vx > 0 ? u : 1 - u) : (q + 0.5) / 6), cy = r[1] + r[3] * (vy ? (vy > 0 ? u : 1 - u) : (q % 2 ? 0.3 : 0.7)), t = Math.atan2(vy, vx), e = (dx, dy) => [cx + dx * Math.cos(t) - dy * Math.sin(t), cy + dx * Math.sin(t) + dy * Math.cos(t)]; g.globalAlpha = Math.sin(u * Math.PI) * 0.75; k.stroke([e(-5, -6), e(3, 0), e(-5, 6)], '#f3f6dd', 2.4); g.globalAlpha = 1; }
      }
      const piatto = ([x, y, a, c], colore, bordo) => { const [cx, cy] = S(x, y), [rx, ry] = lato() ? [c * s, a * s] : [a * s, c * s]; g.fillStyle = bordo; g.beginPath(); g.ellipse(cx, cy, rx + 4, ry + 4, 0, 0, 7); g.fill(); g.fillStyle = colore; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); return [cx, cy, rx, ry]; };
      for (const o of b.sabbia ?? []) { const [cx, cy, rx, ry] = piatto(o, '#dcc48f', '#b59a63'); g.fillStyle = 'rgba(120,92,48,.35)'; for (let q = 0; q < 26; q++) { const t = q * 2.4, r = Math.sqrt((q + 0.5) / 26) * 0.92; g.fillRect(cx + Math.cos(t) * rx * r, cy + Math.sin(t) * ry * r, 1.6, 1.6); } }
      for (const o of b.acqua ?? []) { const [cx, cy, rx, ry] = piatto(o, '#3f7f92', '#8b8f80'); for (let q = 0; q < 3; q++) { g.globalAlpha = 0.4; k.stroke([[cx - rx * 0.5 + q * 14 + Math.sin(k.t + q) * 5, cy - ry * 0.4 + q * ry * 0.4], [cx - rx * 0.5 + q * 14 + rx * 0.5 + Math.sin(k.t + q) * 5, cy - ry * 0.4 + q * ry * 0.4]], '#dcf0f3', 1.6); g.globalAlpha = 1; } }
      const [bx, by] = S(...b.a); g.fillStyle = '#4b7a40'; g.beginPath(); g.arc(bx, by, BUCA * s * 1.5, 0, 7); g.fill(); g.fillStyle = '#14201a'; g.beginPath(); g.arc(bx, by, BUCA * s, 0, 7); g.fill();
      for (const o of b.muri ?? []) { const r = R(...o); g.fillStyle = 'rgba(8,20,14,.35)'; g.fillRect(r[0] + 3, r[1] + 5, r[2], r[3]); g.fillStyle = '#94694a'; g.beginPath(); g.roundRect(...r, 3); g.fill(); g.fillStyle = 'rgba(255,232,190,.35)'; g.fillRect(r[0] + 1, r[1] + 1, r[2] - 2, 2.4); }
      for (const [x, y, r] of b.sassi ?? []) { const [cx, cy] = S(x, y); k.oval(cx + 2, cy + r * s * 0.5, r * s * 1.05, r * s * 0.7, 'rgba(8,20,14,.35)'); k.figura(r > 21 ? 'sasso1' : 'sasso2', cx, cy - 2, r * s * 2.3); }
      if (mira || (fila && !gira() && !dopo)) {
        const v = mira ?? [Math.cos(angolo) * FORZA * forza, Math.sin(angolo) * FORZA * forza], q = Math.min(1, Math.hypot(...v) / FORZA), a = Math.atan2(v[1], v[0]), [r, gg] = [255, Math.round(236 - q * 130)];
        for (let n = 1; n <= 9; n++) { const [x, y] = S(p.x + Math.cos(a) * n * 17 * (0.35 + q), p.y + Math.sin(a) * n * 17 * (0.35 + q)); if (q > 0.04) k.disc(x, y, 4.2 - n * 0.28, `rgb(${r},${gg},150)`, 0.84 - n * 0.06); }
      }
      const spento = dopo && festa === 0 && umore !== 'triste'; if (!(dopo && umore !== 'triste') || spento === null) { const [x, y] = S(p.x, p.y), r = PALLA * s; k.oval(x + 1.5, y + r * 0.6, r, r * 0.7, 'rgba(8,20,14,.4)'); k.disc(x, y - 1, r, '#f6f3ea'); }
      for (const m of b.mulini ?? []) { const [u, v] = bracci(m, k.t), [x1, y1] = S(u.x, u.y), [x2, y2] = S(v.x, v.y); k.stroke([[x1 + 2, y1 + 6], [x2 + 2, y2 + 6]], 'rgba(8,20,14,.35)', 12 * s); k.stroke([[x1, y1], [x2, y2]], '#a8483a', 12 * s); k.stroke([[x1, y1 - 2], [x2, y2 - 2]], 'rgba(255,225,200,.45)', 2.4); const [cx, cy] = S(m[0], m[1]); k.disc(cx, cy, 9 * s, '#d9b45a'); }
      k.figura('bandierina', bx + 9 * s, by - 26 * s, 34 * s); const [mx, my] = S(b.a[0] < L / 2 ? L - 34 : 34, 52); k.me(mx, my + 22, 62 * Math.min(1, s * 1.1), umore, { squash: festa ? Math.sin(festa * 18) * 0.06 : 0 });
      k.text(`Buca ${i + 1} di ${giro.length}`, ox + 4, oy - 16, 15, '#f3f1e2', 'left'); k.text(colpi ? `Colpi: ${colpi}` : 'Un colpo solo: 10 punti', ox + w - 4, oy - 16, 15, '#ffd166', 'right');
    },
  };
}

// ---------- nascondino ----------
const AMICI = ['coniglio', 'riccio', 'rana', 'scoiattolo', 'volpe', 'gufo'].map((x) => `amico-${x}`), POSTI = ['cespuglio0', 'sasso1', 'cespuglio1', 'cespuglio0', 'sasso2', 'cespuglio1'];
export function nascondino(k) {
  k.time(60);
  let spazi, passo, giro = 0, fase = 'conta', orologio = 0, amici = [], sbircia = null, prossimo = 0, scosso = null, errore = 0;
  function misura() {
    const [c, r] = k.W > k.H ? [4, 3] : [3, 4], alto = k.H * 0.38, giu = k.H - 30; passo = Math.min((k.W - 24) / c, (giu - alto) / (r - 0.65) * 1.35);
    spazi = Array.from({ length: c * r }, (_, i) => { const q = Math.floor(i / c), largo = c === 4 && !q; return { i, x: ((i % c) + 0.5 + (largo ? [-0.1, -0.3, 0.3, 0.1][i] : q % 2 ? 0.08 : -0.08)) * ((k.W - 24) / c) + 12, y: alto + ((giu - alto) * q) / (r - 1), s: (passo / 118) * (0.86 + 0.14 * (q / (r - 1))), che: POSTI[(i * 5 + q) % POSTI.length] }; });
  }
  misura();
  const quanti = () => Math.min(7, 2 + Math.floor(giro * 0.75)), corsa = () => Math.max(0.55, 1.15 - giro * 0.07);
  const libero = () => { const l = spazi.filter((s) => !amici.some((a) => a.i === s.i)); return l[Math.floor(k.rand(0, l.length))].i; };
  function via() {
    amici = []; const facce = AMICI.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    for (let q = 0; q < quanti(); q++) amici.push({ i: libero(), da: null, t: -q * corsa() * 0.55, che: facce[q % facce.length], preso: 0 });
    // Più si va avanti e più qualcuno ci ripensa: mentre si conta cambia nascondiglio.
    for (let q = 0; q < Math.floor(giro / 2); q++) amici[q % amici.length].cambia = (amici[q % amici.length].cambia ?? 0) + 1;
    fase = 'conta'; sbircia = null;
  }
  via();
  const punto = (i) => spazi[i], casa = () => ({ x: k.W / 2, y: k.H * 0.27 });
  return {
    resize: misura, vede: () => ({ fase, amici, spazi, sbircia }),
    down(p) {
      if (fase !== 'cerca') return;
      const s = spazi.map((q) => [Math.hypot((p.x - q.x) * 0.9, p.y - (q.y - 26 * q.s)), q]).sort((a, b) => a[0] - b[0])[0]; if (s[0] > 58 * s[1].s + 8) return;
      const a = amici.find((q) => q.i === s[1].i && !q.preso); scosso = { i: s[1].i, t: 0.35 };
      if (amici.some((q) => q.i === s[1].i && q.preso)) return;
      if (!a) { errore = 0.5; k.left = Math.max(0.1, k.left - 3); k.pops.push({ x: s[1].x, y: s[1].y - 60, text: '-3 s', t: 0 }); k.tone(196, 0.2, 0.12, 'triangle'); k.buzz(40); return; }
      a.preso = 0.001; k.add(1, s[1].x, s[1].y - 66 * s[1].s); k.tone(523 + amici.filter((q) => q.preso).length * 70, 0.16); k.buzz(14);
      if (amici.every((q) => q.preso)) { fase = 'trovati'; orologio = 0.9; const n = Math.max(1, 7 - giro); k.left = Math.min(60, k.left + n); k.pops.push({ x: k.W / 2, y: k.H * 0.3, text: `+${n} s`, t: 0 }); [659, 784, 1047].forEach((f) => k.tone(f, 0.2, 0.09)); }
    },
    update(dt) {
      errore = Math.max(0, errore - dt); if (scosso && (scosso.t -= dt) <= 0) scosso = null;
      for (const a of amici) if (a.preso) a.preso = Math.min(1, a.preso + dt * 3);
      if (fase === 'conta') {
        let corre = false;
        for (const a of amici) { a.t += dt; if (a.t >= corsa() && a.cambia) { a.cambia--; a.da = a.i; a.i = libero(); a.t = -0.25; } if (a.t < corsa()) corre = true; }
        if (!corre) { fase = 'cerca'; prossimo = 1.6; k.tone(880, 0.16, 0.1); }
      } else if (fase === 'trovati') { if ((orologio -= dt) <= 0) { giro++; via(); } } else {
        if (sbircia && (sbircia.t += dt) > 0.75) sbircia = null;
        if ((prossimo -= dt) <= 0) { const l = amici.filter((a) => !a.preso); sbircia = { i: l[Math.floor(k.rand(0, l.length))].i, t: 0 }; prossimo = 1.9 + giro * 0.22; }
      }
    },
    draw(g) {
      k.scene(DAY, 0.3); const c = casa(), conta = fase === 'conta';
      k.figura('ceppo', c.x, c.y + 2, 74); k.me(c.x, c.y - 12, 84, conta ? 'sereno' : errore ? 'triste' : fase === 'trovati' ? 'scatenato' : 'curioso', { sleep: conta });
      const amico = (a, x, y, s, alpha = 1) => k.figura(a.che, x, y - 30 * s, 66 * s, { alpha, flip: x > k.W / 2 });
      for (const s of spazi) {
        const a = amici.find((q) => q.i === s.i), su = sbircia?.i === s.i ? Math.sin((sbircia.t / 0.75) * Math.PI) : 0, trema = scosso?.i === s.i ? Math.sin(scosso.t * 60) * 0.06 : su ? Math.sin(k.t * 40) * 0.02 : 0;
        k.oval(s.x, s.y + 2, 46 * s.s, 9 * s.s, 'rgba(10,26,14,.34)');
        if (a && !a.preso && !conta && su) amico(a, s.x, s.y - su * 33 * s.s, s.s);
        k.figura(s.che, s.x, s.y - 27 * s.s, (s.che.startsWith('sasso') ? 92 : 104) * s.s, { turn: trema });
        if (a?.preso) amico(a, s.x, s.y + 5 - Math.sin(a.preso * Math.PI) * 34, s.s);
      }
      if (conta) for (const a of amici) {
        const q = lim(a.t / corsa(), 0, 1), da = a.da === null ? c : punto(a.da), s = punto(a.i); if (q >= 1 || (a.t < 0 && a.da !== null)) continue;
        const x = da.x + (s.x - da.x) * q, y = da.y + (s.y - da.y) * q; amico(a, x + (a.t < 0 ? ((amici.indexOf(a) % 5) - 2) * 34 : 0), y - Math.abs(Math.sin(q * Math.PI * 4)) * 14 + (a.t < 0 ? 16 : 0), s.s * (0.75 + q * 0.2));
      }
      k.text(conta ? 'Guarda bene dove vanno' : fase === 'trovati' ? 'Trovati tutti' : `Ne mancano ${amici.filter((a) => !a.preso).length}`, k.W / 2, k.H * 0.27 + 34, 17, '#fff6d8');
    },
  };
}
