// Giocatori finti con riflessi, mira e distrazioni umane: servono a capire se un gioco finisce,
// se annoia e se chi è bravo va davvero più lontano. Non sono misure di persone vere: sono un modello.
import { field } from './campo.js';
import { matches, reply, won } from '../web/giochi-arcade.js';
import { slide } from '../web/giochi-nuovi.js';
import * as relax from '../web/giochi-relax.js';
import * as meadow from '../web/giochi-prato.js';

/** delay: riflessi in secondi. miss: errore di mira. timing: errore a tempo. lapse: quanto spesso si distrae. think: tempo per decidere. */
export const LEVELS = {
  principiante: { delay: 0.42, miss: 17, timing: 0.085, lapse: 0.2, think: 1.7, memory: 4 },
  normale: { delay: 0.3, miss: 9, timing: 0.05, lapse: 0.08, think: 1.1, memory: 7 },
  esperto: { delay: 0.22, miss: 4, timing: 0.026, lapse: 0.02, think: 0.7, memory: 14 },
};
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const near = (list, d) => list.reduce((best, x) => (!best || d(x) < d(best) ? x : best), null);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Un giocatore: every(s) dice se è ora di decidere di nuovo, later(s, fai) agisce dopo un attimo. */
function player(k, L) {
  const p = {
    L, plans: [], clocks: {},
    every(name, s) { if ((p.clocks[name] ??= 0) > k.t) return false; p.clocks[name] = k.t + s * (0.85 + Math.random() * 0.3); return true; },
    later(s, run) { p.plans.push({ at: k.t + Math.max(0, s), run }); },
    slip: (n = 1) => Math.random() < L.lapse * n,
    miss: (n = 1) => gauss() * L.miss * n,
    run() { const due = p.plans.filter((x) => x.at <= k.t); p.plans = p.plans.filter((x) => x.at > k.t); for (const x of due) if (k.phase === 'gioco') x.run(); },
  };
  return p;
}

const BOTS = {
  merenda(k, p) {
    if (!p.every('mira', 0.12)) return;
    const { x, things, mouth } = k.game.vede(), eta = (o) => (mouth - o.y) / o.v, soon = things.filter((o) => eta(o) > -0.05 && eta(o) < 2);
    const bad = soon.filter((o) => o.kind === 'sasso' || o.kind === 'scarpa'), good = soon.filter((o) => o.kind === 'cibo' || o.kind === 'stella');
    const safe = (at) => p.slip(0.5) || !bad.some((o) => eta(o) < 0.6 && Math.abs(o.x - at) < 58);
    const next = near(good.filter((o) => safe(o.x)), eta), at = next?.x ?? x;
    k.game.move({ x: clamp(safe(at) ? at : at + (at > k.W / 2 ? -80 : 80), 30, k.W - 30) + p.miss() });
  },
  rami(k, p) { if (p.every('mira', 0.1 + p.L.delay * 0.3) && !p.slip()) { const x = k.game.ahead(); if (x !== undefined) k.game.move({ x: x + p.miss(1.6) }); } },
  carriola(k, p) { if (p.every('gas', p.L.delay * 0.55) && !p.slip()) { const t = k.game.tilt() + gauss() * p.L.timing * 2; if (t > 0.15) k.game.up(); else k.game.down(); } },
  ninfee(k, p) {
    if (p.busy) return; p.busy = true;
    const right = k.game.next(), wrong = p.slip(0.18 + k.score * 0.0035);
    p.later(p.L.delay * (1.1 + Math.random() * 0.7), () => { k.tap((right === 1) !== wrong ? 50 : 300, 600); p.later(0.27, () => { p.busy = false; }); });
  },
  rigori(k, p) {
    if (!p.every('tiro', 1.6 + p.L.think)) return;
    const side = k.game.keeper() > k.W / 2 ? -1 : 1, S = k.H * 0.8, long = k.H * 0.3 * clamp(0.95 + gauss() * p.L.miss * 0.022, 0.2, 2);
    const wide = Math.min(k.W * 0.84, k.H * 0.62), G = k.H * 0.24, run = S - (G + wide * 0.42 * 0.55), dx = (side * wide * 0.36 / run) * long * (1 + gauss() * p.L.miss * 0.03);
    k.game.down({ x: k.W / 2, y: S }); k.game.up({ x: k.W / 2 + dx, y: S - long });
  },
  torre(k, p) {
    const off = k.game.offset(), speed = p.was === undefined ? 0 : (off - p.was) * 60; p.was = off;
    if (p.busy || !speed || Math.sign(speed) === Math.sign(off) || -off / speed > 0.25) return;
    p.busy = true; p.later(-off / speed + gauss() * p.L.timing, () => { k.tap(1, 1); p.busy = false; p.was = undefined; });
  },
  frutti(k, p) {
    const v = k.game.vede(); if (!v.still || !p.every('mossa', p.L.think * 1.3)) return;
    const { grid } = v, found = [], n = grid.length;
    for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) for (const [x, y] of [[c + 1, r], [c, r + 1]]) {
      if (x >= n || y >= n) continue;
      const g = grid.map((col) => [...col]); [g[c][r], g[x][y]] = [g[x][y], g[c][r]];
      const hit = matches(g).length; if (hit) found.push({ a: [c, r], b: [x, y], hit });
    }
    if (!found.length || p.slip()) return;
    const m = p.L.lapse < 0.05 ? found.sort((a, b) => b.hit - a.hit)[0] : found[Math.floor(Math.random() * found.length)], at = ([c, r]) => [v.x + (c + 0.5) * v.s, v.y + (r + 0.5) * v.s];
    k.tap(...at(m.a)); k.tap(...at(m.b));
  },
  bolle(k, p) {
    const v = k.game.vede(); if (v.busy || !p.every('tiro', p.L.think * 1.4)) return;
    // Prova qualche direzione e tiene quella che arriva vicino a più bolle dello stesso colore.
    let best = null;
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI + 0.2 + (i / 33) * (Math.PI - 0.4); let x = v.x0, y = v.y0, dx = Math.cos(a) * 6; const dy = Math.sin(a) * 6; let hit = null;
      for (let s = 0; s < 260 && !hit; s++) { x += dx; y += dy; if (x < v.left || x > v.right) { dx = -dx; x += dx * 2; } if (v.balls.some((b) => Math.hypot(b.x - x, b.y - y) < v.r * 1.75) || y < 90) hit = { x, y }; }
      if (!hit) continue;
      const same = v.balls.filter((b) => b.f === v.now && Math.hypot(b.x - hit.x, b.y - hit.y) < v.r * 2.6), more = same.length ? v.balls.filter((b) => b.f === v.now && same.some((q) => Math.hypot(b.x - q.x, b.y - q.y) < v.r * 2.4)).length : 0;
      const value = more + hit.y / 2000; if (!best || value > best.value) best = { a, value };
    }
    if (!best) return;
    const a = best.a + gauss() * p.L.miss * 0.0035 + (p.slip() ? gauss() * 0.3 : 0), t = { x: v.x0 + Math.cos(a) * 200, y: v.y0 + Math.sin(a) * 200 };
    k.game.down(t); k.game.up(t);
  },
  coppie(k, p) {
    if (!p.every('carta', 0.35 + p.L.delay)) return;
    const cards = k.game.cards(); p.seen ??= [];
    if (p.table !== cards.length || cards.every((c) => !c.up && !c.done && c.turn === 0) && p.done) { p.table = cards.length; p.seen = []; p.done = false; }
    cards.forEach((c, i) => { if (c.up && !c.done && !p.seen.some((s) => s.i === i)) p.seen.push({ i, f: c.f }); }); p.seen = p.seen.filter((s) => !cards[s.i].done).slice(-p.L.memory);
    p.done = cards.every((c) => c.done);
    const open = cards.findIndex((c) => c.up && !c.done), known = (f, not) => p.seen.find((s) => s.f === f && s.i !== not && !cards[s.i].up && !p.slip(0.5));
    const hidden = cards.flatMap((c, i) => (c.up || c.done || (p.seen.some((s) => s.i === i) && !p.slip()) ? [] : [i])), any = cards.flatMap((c, i) => (c.up || c.done ? [] : [i]));
    let i = null;
    if (open >= 0) i = known(cards[open].f, open)?.i; else { const pair = p.seen.find((s) => known(s.f, s.i)); i = pair?.i; }
    i ??= (hidden.length ? hidden : any)[Math.floor(Math.random() * (hidden.length || any.length))];
    if (i !== undefined) k.tap(cards[i].x, cards[i].y);
  },
  vasi(k, p) {
    if (!p.every('dito', 0.5)) return;
    // Più mescola in fretta, più facile è perderlo.
    const n = Math.min(5, 3 + Math.floor(k.score / 5)), lost = Math.random() < p.L.lapse * (0.3 + k.score * 0.16), at = lost ? Math.floor(Math.random() * n) : k.game.where();
    k.tap(((at + 0.5) / n) * k.W, k.H * 0.6);
  },
  tris(k, p) {
    const { b, mine, s, x, y } = k.game.board(); if (mine !== true || !p.every('mossa', p.L.think)) return;
    const free = b.flatMap((v, i) => (v ? [] : [i])); if (!free.length || won(b)) return;
    const i = p.slip(1.4) ? free[Math.floor(Math.random() * free.length)] : reply(b.map((v) => (v ? 3 - v : 0)));
    k.tap(x + (i % 3 + 0.5) * s, y + (Math.floor(i / 3) + 0.5) * s);
  },
  fioritura(k, p) {
    if (!p.every('mossa', p.L.think * 0.8)) return;
    const g = k.game.grid(), ways = [[0, 1], [-1, 0], [1, 0], [0, -1]].filter(([x, y]) => slide(g, x, y).moved); if (!ways.length) return;
    const way = p.slip(2) ? ways[Math.floor(Math.random() * ways.length)] : p.L.lapse < 0.05 ? ways.map((w) => { const r = slide(g, ...w); return { w, v: r.grid.filter((t) => !t).length * 2 + (r.grid[12] && r.grid[12].v === Math.max(...r.grid.map((t) => t?.v ?? 0)) ? 6 : 0) - (w[1] === -1 ? 5 : 0) }; }).sort((a, b) => b.v - a.v)[0].w : ways[0];
    k.game.push(...way);
  },
  bruco(k, p) {
    const h = k.game.head(); if (p.cell === `${h.x},${h.y}`) return; p.cell = `${h.x},${h.y}`;
    if (p.slip(0.6)) return;
    const f = k.game.food(), [dx, dy] = k.game.dir(), body = k.game.body(), C = k.game.cols(), R = k.game.rows(); if (!f) return;
    const free = (x, y) => !body.slice(0, -1).some((b) => b.x === (x + C) % C && b.y === (y + R) % R), ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => (x !== -dx || y !== -dy) && free(h.x + x, h.y + y));
    const best = near(ways, (w) => Math.abs(h.x + w[0] - f.x) + Math.abs(h.y + w[1] - f.y)); if (best && (best[0] !== dx || best[1] !== dy)) k.game.arrow(...best);
  },
  palleggi(k, p) {
    // Vede il pallone com'era un attimo fa: è così che lavorano gli occhi.
    (p.film ??= []).push({ t: k.t, x: k.game.ball().x, vx: k.game.ball().vx }); while (p.film[1] && p.film[1].t < k.t - p.L.delay) p.film.shift();
    if (p.every('mira', 0.1 + p.L.delay * 0.2) && !p.slip(0.6)) { const b = p.film[0]; k.game.aim(clamp(b.x + b.vx * p.L.delay * 0.8, 20, k.W - 20) + p.miss(1.7)); }
  },
  talpe(k, p) {
    p.seen ??= new Set();
    for (const h of k.game.holes()) {
      if (p.seen.has(h)) continue; p.seen.add(h);
      if (h.kind === 'coccinella' && !p.slip(0.8)) continue; if (p.slip()) continue;
      p.later(p.L.delay * (1 + Math.random() * 0.7) + 0.16 + p.plans.length * 0.14, () => { const s = k.game.spots()[h.i]; k.tap(s.x + p.miss(1.2), s.y - 20 + p.miss(1.2)); });
    }
  },
  lucciole(k, p) {
    if (!p.every('dito', 0.3 + p.L.delay)) return;
    const b = near(k.game.vede().bugs.filter((x) => x.t > p.L.delay && (!x.moth || p.slip())), (x) => x.life - x.t); if (b && !p.slip()) k.tap(b.x + p.miss(1.3), b.y + p.miss(1.3));
  },
  pozzanghere(k, p) {
    const { x, y, speed, things } = k.game.vede(), o = things.find((q) => q.kind !== 'fiore' && !q.done && q.x + q.w / 2 > x);
    if (!o || y || p.next === o) return;
    // Si salta un attimo prima; chi è distratto se ne accorge tardi.
    const eta = (o.x - o.w / 2 - x) / speed; if (eta > 0.32) return;
    p.next = o; p.later(eta - 0.13 + gauss() * p.L.timing * 1.2 + (p.slip(0.35) ? 0.35 : 0), () => { k.game.down(); p.later(o.w > 60 ? 0.3 : 0.12, () => k.game.up()); });
  },
  aquilone(k, p) {
    if (!p.every('filo', 0.09 + p.L.delay * 0.35) || p.slip(0.5)) return;
    const { x, y, v, things } = k.game.vede(), ahead = things.filter((o) => o.x > x - 10 && o.x < x + 230), star = near(ahead.filter((o) => o.kind === 'stella'), (o) => o.x), cloud = ahead.find((o) => o.kind === 'nube' && o.x < x + 170);
    let want = star?.y ?? k.H * 0.36;
    if (cloud && Math.abs(cloud.y - want) < 62) want = cloud.y > k.H * 0.36 ? cloud.y - 74 : cloud.y + 74;
    if (y + v * 0.28 > want + p.miss(1.4)) k.game.down(); else k.game.up();
  },
  soffione(k, p) {
    if (!p.every('soffio', 0.25 + p.L.delay)) return;
    const { seeds, beds } = k.game.vede(), s = near(seeds.filter((q) => { const b = near(beds, (z) => Math.abs(z.x - q.x)); return Math.abs(b.x - q.x) > b.w * 0.6; }), (q) => -q.y); if (!s || p.slip()) return;
    const b = near(beds, (z) => Math.abs(z.x - s.x)), d = Math.sign(b.x - s.x) * clamp(Math.abs(b.x - s.x) * 0.3, 8, 34), at = { x: s.x - d / 2 + p.miss(), y: s.y + p.miss() };
    k.game.down({ ...at, id: 1 }); for (let i = 1; i <= 3; i++) k.game.move({ x: at.x + (d * i) / 3, y: at.y, id: 1 }); k.game.up();
  },
  annaffia(k, p) {
    const { pots } = k.game.vede(); if (!pots.length || !p.every('nuvola', 0.25 + p.L.delay)) return;
    const now = pots.find((q) => q === p.pot && !q.bloom), pick = p.slip() ? pots[0] : near(pots.filter((q) => !q.bloom), (q) => q.patience - q.dry - q.water * 3);
    k.game.move({ x: (now ?? pick ?? pots[0]).x + p.miss(1.2) });
  },
  bruchi(k, p) {
    if (!p.every('dito', 0.22 + p.L.delay)) return;
    const { worms, x, y } = k.game.vede(), w = near(worms.filter((q) => (!q.friend || p.slip(0.5)) && q.x > 0 && q.x < k.W && q.y > 0 && q.y < k.H), (q) => Math.hypot(q.x - x, q.y - y)); if (!w || p.slip()) return;
    const at = { x: w.x + p.miss(1.4), y: w.y + p.miss(1.4) }; k.game.down({ x: at.x - 12, y: at.y }); k.game.move(at); k.game.up();
  },
  memoria(k, p) {
    const { mode, step, song, spots } = k.game.vede(); if (mode !== 'ripeti' || !p.every('nota', 0.3 + p.L.delay * 0.5)) return;
    const wrong = Math.random() < p.L.lapse * 0.12 + Math.max(0, song.length - p.L.memory * 0.9 - 1) * 0.02, i = wrong ? (song[step] + 1) % 4 : song[step]; k.tap(spots[i].x, spots[i].y);
  },
  lumache(k, p) {
    const { beat, every } = k.game.vede(), n = Math.round(beat / every); if (p.n === n || Math.abs(beat - n * every) > every * 0.4 || beat > n * every) return;
    p.n = n; if (!p.slip()) p.later(n * every - beat + gauss() * p.L.timing, () => k.tap(1, 1));
  },
  pesca(k, p) {
    if (!p.every('dito', 0.12 + p.L.delay * 0.4)) return;
    const { amo, branco, presi, y0 } = k.game.vede(), pieno = presi.length >= (p.L.lapse > 0.1 ? 1 : p.L.lapse > 0.05 ? 2 : 3); if (pieno || (presi.length && k.left < 5)) return k.game.up();
    const buoni = branco.filter((b) => b.kind !== 'scarpa' && b.v < 145 && b.x > 10 && b.x < k.W - 10), b = near(buoni, (q) => Math.hypot(q.x - amo.x, q.y - amo.y) - (p.L.lapse < 0.05 && q.kind !== 'carpa0' ? 60 : 0)); if (!b || p.slip()) return;
    const scarpa = !p.slip(3) && branco.some((q) => q.kind === 'scarpa' && Math.hypot(q.x - amo.x, q.y - amo.y) < 44); if (scarpa) return k.game.up();
    const t = Math.hypot(b.x - amo.x, b.y - amo.y) / 300; k.game.down({ x: b.x + b.s * (b.v * t + 12) + p.miss(0.8), y: Math.max(y0 + 14, b.y + p.miss(0.8)), id: 1 });
  },
  minigolf(k, p) {
    const v = k.game.vede(); if (v.gira || v.attesa || !p.every('colpo', p.L.think + 0.8)) return;
    // Prova qualche colpo nella testa: chi è bravo ne immagina di più, e poi la mano sbaglia un po'.
    let meglio = null; const quanti = Math.round(26 / p.L.think);
    for (let i = 0; i < quanti; i++) {
      const dritto = Math.atan2(v.b.a[1] - v.p.y, v.b.a[0] - v.p.x), a = i === 0 ? dritto : dritto + (Math.random() - 0.5) * 2.6, f = v.forza * (0.3 + Math.random() * 0.7), q = { x: v.p.x, y: v.p.y, vx: Math.cos(a) * f, vy: Math.sin(a) * f }; let esito = null, t = v.t;
      for (let n = 0; n < 420 && Math.hypot(q.vx, q.vy) > 0 && esito !== 'buca' && esito !== 'acqua'; n++) { esito = meadow.rotola(v.b, q, t, 1 / 90); t += 1 / 90; }
      const voto = esito === 'buca' ? 0 : esito === 'acqua' ? 900 : Math.hypot(q.x - v.b.a[0], q.y - v.b.a[1]) + 20; if (!meglio || voto < meglio.voto) meglio = { voto, a, f };
    }
    const a = meglio.a + gauss() * p.L.miss * 0.006, f = meglio.f * (1 + gauss() * p.L.miss * 0.009); k.game.colpisci(Math.cos(a) * f, Math.sin(a) * f);
  },
  nascondino(k, p) {
    const { fase, amici, spazi, sbircia } = k.game.vede(); if (fase !== 'cerca') { p.dimentica = null; return; }
    // Chi ha poca memoria perde di vista qualcuno, e tira a indovinare o aspetta che sbirci.
    p.dimentica ??= new Set(amici.filter((_, i) => Math.random() < p.L.lapse * 0.9 + Math.max(0, i + 2 - p.L.memory * 0.7) * 0.16).map((a) => a.i));
    if (sbircia && !p.slip()) p.dimentica.delete(sbircia.i);
    if (!p.every('tocco', 0.3 + p.L.delay * 1.4)) return;
    const a = amici.find((q) => !q.preso && !p.dimentica.has(q.i)), i = a ? a.i : Math.random() < p.L.lapse * 1.6 ? Math.floor(Math.random() * spazi.length) : null; if (i === null) return;
    k.tap(spazi[i].x + p.miss(0.7), spazi[i].y - 26 * spazi[i].s + p.miss(0.7));
  },
  sassi(k, p) {
    if (!k.game.ready() || !p.every('sasso', p.L.think * 2.2)) return;
    const s = k.game.next(), pile = k.game.pile(), under = pile.at(-1).x, risk = (at) => Math.max(...pile.map((_, i) => Math.abs(relax.lean([...pile, { ...s, x: at }], i)))); let x = under;
    if (!p.slip()) for (let at = under - 40; at <= under + 40; at += 2) if (risk(at) < risk(x)) x = at;
    k.game.down({ x: x + p.miss(0.9) }); k.game.up();
  },
};
export const SIMULATED = Object.keys(BOTS);

/** Una partita intera. Oltre max secondi si smette: vuol dire che non finisce mai. */
export function simulate(key, level, { shape = [360, 740], max = 900 } = {}) {
  const k = field(key, ...shape, null, { draw: false }), p = player(k, LEVELS[level]);
  while (k.phase === 'gioco' && k.t < max) { p.run(); if (k.phase === 'gioco') BOTS[key](k, p); k.step(); }
  // I momenti vuoti: quanto si resta al massimo senza che succeda niente.
  let gap = 0, last = 0; for (const e of k.events) { gap = Math.max(gap, e.t - last); last = e.t; }
  const half = k.t / 2, gained = (from, to) => k.events.filter((e) => e.t >= from && e.t < to && e.n > 0).length / Math.max(1, to - from);
  return { seconds: k.t, ended: k.phase === 'fine', score: k.score, gap, pace: [gained(0, half), gained(half, k.t + 1)], hurts: [k.events.filter((e) => e.hurt && e.t < half).length, k.events.filter((e) => e.hurt && e.t >= half).length] };
}
export const quantile = (list, q) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
/** Tante partite, riassunte. */
export function survey(key, level, runs = 40, options) {
  const all = Array.from({ length: runs }, () => simulate(key, level, options)), col = (f) => all.map(f);
  return { key, level, seconds: quantile(col((r) => r.seconds), 0.5), long: quantile(col((r) => r.seconds), 0.95), short: quantile(col((r) => r.seconds), 0.1), endless: all.filter((r) => !r.ended).length / runs, score: quantile(col((r) => r.score), 0.5), mean: col((r) => r.score).reduce((a, b) => a + b) / runs, best: Math.max(...col((r) => r.score)), gap: quantile(col((r) => r.gap), 0.5) };
}
