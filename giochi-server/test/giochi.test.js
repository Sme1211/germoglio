// I minigiochi giocati da un giocatore finto, senza schermo: nessun errore, nessun numero impossibile,
// e chi gioca con un minimo di criterio fa punti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../comune/games.js';
import { PLAY, SHAPES, field } from './campo.js';
import { LEVELS, SIMULATED, simulate, survey } from './robot.js';
import { hasMove, matches, reply, saved, won } from '../web/giochi-arcade.js';
import * as fresh from '../web/giochi-nuovi.js';
import * as relax from '../web/giochi-relax.js';
import { BUCHE, rotola } from '../web/giochi-prato.js';
import { SONGS, songOf } from '../web/canzoni.js';
import { SUONI, Ambiente } from '../web/suoni.js';

test('ogni gioco del menu esiste e regge un giocatore a caso, su ogni forma di schermo', () => {
  for (const { key, wrist } of GAMES) {
    if (wrist) continue;
    assert.equal(typeof PLAY[key], 'function', key);
    for (const [W, H] of SHAPES) {
      const k = field(key, W, H);
      for (let i = 0; i < 60 * 90; i++) {
        const p = { x: Math.random() * W, y: Math.random() * H, id: 1 };
        if (k.phase === 'gioco') { if (i % 17 === 0) k.game.down?.(p); if (i % 5 === 0) k.game.move?.(p); if (i % 17 === 9) k.game.up?.(p); }
        k.step();
      }
      assert.ok(Number.isInteger(k.score) && k.score >= 0 && k.score < 100_000, `${key} ${k.score}`);
    }
  }
});

/** Gioca con una strategia finché il gioco finisce o passa il tempo; restituisce il punteggio. */
const playWith = (key, think, seconds = 60, [W, H] = SHAPES[0]) => { const k = field(key, W, H); for (let i = 0; i < seconds * 60 && k.phase === 'gioco'; i++) { think(k, i); k.step(); } return k; };

/** Il caso conta: bastano una partita buona su cinque. */
const reach = (key, points, ...how) => { const got = []; for (let i = 0; i < 5; i++) { got.push(playWith(key, ...how).score); if (got.at(-1) >= points) return; } assert.fail(`${key}: ${got} invece di ${points}`); };

test('chi gioca bene va avanti', () => {
  // Ninfee: salta sempre sulla prossima foglia.
  reach('ninfee', 81, (k, i) => { if (i % 24 === 0) k.tap(k.game.next() === 1 ? 50 : 300, 600); });
  // Torre: posa quando il piano è sopra l'altro.
  reach('torre', 31, (k) => { if (Math.abs(k.game.offset()) < 4) k.tap(1, 1); });
  // Vasi: chi segue il vaso indovina sempre.
  reach('vasi', 3, (k, i) => { if (i % 30 === 0) k.tap(((k.game.where() + 0.5) / 3) * k.W, k.H * 0.6); }, 25);
  // Coppie: con memoria perfetta si finiscono più tavoli.
  reach('coppie', 13, (k, i) => {
    if (i % 20) return;
    const cards = k.game.cards(), up = cards.find((c) => c.up && !c.done), next = up ? cards.find((c) => !c.up && !c.done && c.f === up.f) : cards.find((c) => !c.up && !c.done);
    if (next) k.tap(next.x, next.y);
  });
  // Rigori: tira lontano dal portiere.
  reach('rigori', 4, (k, i) => { if (i % 90 === 0) { const side = k.game.keeper() > k.W / 2 ? -1 : 1; k.game.down({ x: 180, y: 600 }); k.game.up({ x: 180 + side * 33, y: 430 }); } });
  reach('rami', 61, (k) => { const x = k.game.ahead(); if (x !== undefined) k.game.move({ x }); });
  reach('merenda', 1, (k, i) => { if (i % 10 === 0) k.game.move({ x: 180 + 150 * Math.sin(i / 60) }); });
  reach('bolle', 4, (k, i) => { if (i % 40 === 0) { const x = Math.random() * 360; k.game.down({ x, y: 300 }); k.game.up({ x, y: 300 }); } });
});

/** In aria lascia quando si impenna troppo, altrimenti accelera. */
const driver = (k) => (k.game.tilt() > 0.15 ? k.game.up() : k.game.down());
test('carriola: chi guida bene arriva lontano, ma l\'acqua finisce sempre', () => {
  for (const shape of SHAPES) for (let i = 0; i < 6; i++) {
    const k = playWith('carriola', driver, 150, shape);
    assert.equal(k.phase, 'fine', `ancora in corsa dopo 150 secondi, ${k.score} metri`);
    assert.ok(k.score > 200 && k.score < 2500, `${k.score} metri`);
  }
  const lazy = Array.from({ length: 12 }, () => playWith('carriola', (k, i) => { if (!i) k.game.down(); }, 150).score);
  const good = Array.from({ length: 12 }, () => playWith('carriola', driver, 150).score), mean = (a) => a.reduce((x, y) => x + y) / a.length;
  assert.ok(mean(good) > mean(lazy) * 1.15, `guidare conta: ${mean(good)} contro ${mean(lazy)}`);
});

test('rigori: quello che sfiora i guantoni è parato, quello che passa lontano no', () => {
  const r = 12 / 0.9; // il pallone in porta, nelle misure del riccio
  assert.ok(saved(0, 0, r) && saved(53, -24, r) && saved(-53, -24, r), 'corpo e guantoni');
  assert.ok(saved(53 + 14 + r - 1, -24, r) && saved(-53 - 14 - r + 1, -24, r), 'di striscio sul guantone');
  assert.ok(saved(42, -8, r), 'sul braccio');
  assert.ok(!saved(53 + 14 + r + 2, -24, r) && !saved(100, 0, r) && !saved(0, -90, r));
});

test('ninna nanna: ogni canzone torna con le sue battute, si dondola a tempo e vale 32 stelle', () => {
  assert.ok(SONGS.length >= 6 && new Set(SONGS.map((s) => s.key)).size === SONGS.length);
  for (const s of SONGS) {
    const bars = s.notes.split('|').map((b) => b.trim().split(/\s+/).reduce((n, t) => n + Number(t.split('/')[1] ?? 1), 0));
    if (s.pickup) assert.equal(bars.shift(), s.pickup, s.key);
    for (const [i, b] of bars.entries()) assert.equal(b % s.bar, 0, `${s.key}, battuta ${i + 1}: ${b}`);
    assert.equal(s.chords.split(' ').length, bars.reduce((a, b) => a + b) / s.bar, `${s.key}: un accordo a battuta`);
    const song = songOf(s);
    assert.ok(song.length > 15 && song.length < 40, `${s.key} dura ${song.length} s`);
    song.taps.forEach((t, i) => assert.ok(!i || t.at - song.taps[i - 1].at > 0.8, `${s.key}: tocchi troppo vicini`));
    // Chi tocca sempre a tempo le prende tutte, chi non tocca mai nessuna.
    let k = null;
    for (const good of [true, false]) {
      k = field('ninna-nanna', 360, 740, s);
      for (let i = 0; i < 60 * 60 && k.phase === 'gioco'; i++) { if (good && k.game.taps.some((t) => !t.done && Math.abs(t.at - k.game.now()) < 0.02)) k.tap(1, 1); k.step(); }
      assert.deepEqual([k.phase, k.score], ['fine', good ? 32 : 0], s.key);
    }
  }
});

test('tre in fila: trova le file, le mosse possibili e non parte mai bloccato', () => {
  const grid = (rows) => rows[0].map((_, c) => rows.map((r) => ({ f: r[c] })));
  assert.equal(matches(grid([[1, 1, 1], [2, 3, 2], [3, 2, 3]])).length, 3);
  assert.equal(matches(grid([[1, 1, 1], [1, 3, 2], [1, 2, 3]])).length, 5);
  assert.deepEqual(matches(grid([[1, 1, 2], [2, 3, 1], [3, 2, 3]])), []);
  assert.equal(hasMove(grid([[1, 1, 2], [2, 3, 1], [3, 2, 3]])), true);
  assert.equal(hasMove(grid([[1, 2, 3], [4, 5, 6], [7, 8, 9]])), false);
  for (let i = 0; i < 20; i++) { const g = field('frutti', 360, 740).game.grid(); assert.ok(!matches(g).length && hasMove(g)); }
});

test('tris: la lumaca chiude, blocca e non bara', () => {
  assert.deepEqual(won([1, 1, 1, 0, 2, 2, 0, 0, 0]), [0, 1, 2]);
  assert.equal(won([1, 2, 1, 2, 1, 2, 2, 1, 2]), null);
  assert.equal(reply([1, 1, 0, 2, 2, 0, 0, 0, 1]), 5, 'prima vince');
  assert.equal(reply([1, 1, 0, 0, 2, 0, 0, 0, 0]), 2, 'poi blocca');
  assert.equal(reply([1, 0, 0, 0, 0, 0, 0, 0, 0]), 4);
});

// ---------- giochi nuovi ----------
const choiceOf = (key, name) => PLAY[key].choices.find((c) => c.key === name);

test('meditazioni: durano quanto si è scelto, un punto al minuto, e i suoni si spengono piano', () => {
  for (const key of ['zen', 'fiume', 'suoni']) for (const c of PLAY[key].choices) {
    const k = field(key, 360, 740, c);
    let i = 0; for (; k.phase === 'gioco' && i < 60 * 60 * 25; i++) k.step();
    assert.deepEqual([Math.round(i / 60), k.score], [c.minutes * 60, c.minutes], `${key} ${c.name}`);
    if (key !== 'zen') assert.ok(k.sounds.ruscello < 0.05, 'alla fine è quasi silenzio');
  }
});

test('fiume: le frasi stanno nello schermo e le foglie se ne vanno da sole', () => {
  for (const [W, H] of SHAPES) {
    const k = field('fiume', W, H); let widest = 0, lowest = 0;
    k.text = (t, x, y, size) => { widest = Math.max(widest, t.length * size * 0.56); lowest = Math.max(lowest, y); };
    for (let i = 0; i < 60 * 100; i++) { if (i === 600) k.tap(W / 2, H / 2); k.step(); }
    assert.ok(widest <= W - 40, `riga larga ${widest} su ${W}`); assert.ok(lowest < H * 0.42, 'sopra l\'acqua');
    assert.equal(k.game.leaves().length, 0);
  }
});

test('suoni: ogni tocco passa da spento a piano a forte', () => {
  const k = field('suoni', 360, 740), rain = k.game.spots().find((s) => s.key === 'pioggia');
  assert.deepEqual([0, 1, 2, 3].map(() => { k.tap(rain.x, rain.y); return k.game.on.pioggia; }), [1, 2, 0, 1]);
  for (const s of SUONI) assert.ok(s.key === 'uccellini' || s.key === 'grilli' || s.key === 'campanelle' || Ambiente.prototype[`make_${s.key}`], s.key);
});

test('cerchi: chi tocca con calma fa aprire i fiori, chi tocca in fretta non ne fa di più', () => {
  const run = (every) => { let n = 0; for (let j = 0; j < 4; j++) { const k = field('cerchi', 360, 740, choiceOf('cerchi', '2')); for (let i = 0; i < 60 * 130 && k.phase === 'gioco'; i++) { if (i % every === 0) k.tap(180, 300); k.step(); } assert.equal(k.phase, 'fine'); n += k.score; } return n / 4; };
  const calm = run(120), frantic = run(5);
  assert.ok(calm > 6, `${calm} ninfee`); assert.ok(frantic < calm * 4, `${frantic} contro ${calm}`);
});

test('sassi: chi cerca l\'equilibrio sale, chi butta a caso no, e la pila cade dove pende', () => {
  const stone = (x, a, b, h = 24, grip = 15) => ({ x, a, b, h, grip });
  assert.equal(relax.lean([stone(0, 40, 40)], 0), 0);
  assert.ok(relax.lean([stone(0, 40, 40), stone(30, 40, 40)], 0) > 1 && relax.lean([stone(0, 40, 40), stone(-30, 40, 40)], 0) < -1);
  assert.ok(Math.abs(relax.lean([stone(0, 40, 40), stone(-8.48, 30, 50)], 0)) < 0.01, 'il sasso storto si compensa');
  /** Bravo: prova dove la pila intera pende meno. Distratto: mette il sasso in mezzo e non ne guarda la forma. */
  const play = (error, balance = true) => playWith('sassi', (k) => {
    if (!k.game.ready()) return;
    const s = k.game.next(), pile = k.game.pile(), under = pile.at(-1).x; let x = under;
    if (balance) { const risk = (at) => Math.max(...pile.map((_, i) => Math.abs(relax.lean([...pile, { ...s, x: at }], i)))); for (let at = under - 40; at <= under + 40; at++) if (risk(at) < risk(x)) x = at; }
    k.game.down({ x: x + k.rand(-error, error) }); k.game.up();
  }, 400);
  const mean = (error, balance) => { let n = 0; for (let i = 0; i < 240; i++) { const k = play(error, balance); assert.ok(k.phase === 'fine' || k.score > 40); n += k.score / 240; } return n; };
  const good = mean(4), careless = mean(4, false), wild = mean(26);
  assert.ok(good > 8, `bravo ${good}`); assert.ok(good > careless * 1.2 && good > wild * 1.6, `${good}, senza guardare ${careless}, a caso ${wild}`);
});

test('mandala: si chiude da solo quando è pieno, o quando si tocca Finito', () => {
  const k = field('mandala', 360, 740);
  k.game.down({ x: 180, y: 300 }); for (let i = 0; i < 9000 && k.phase === 'gioco'; i++) { k.game.move({ x: 180 + 90 * Math.cos(i / 3), y: 296 + 90 * Math.sin(i / 3) }); k.step(); }
  assert.deepEqual([k.phase, k.score], ['fine', 160]);
  const q = field('mandala', 360, 740); q.tap(302, 700); assert.equal(q.phase, 'gioco', 'vuoto non finisce'); q.tap(180, 200); q.tap(302, 700); assert.deepEqual([q.phase, q.score], ['fine', 1]);
});

test('respiro: ogni ritmo premia chi lo segue', () => {
  for (const c of PLAY.respiro.choices) for (const good of [true, false]) {
    const k = field('respiro', 360, 740, c), [a, b] = c.beat, long = c.beat.reduce((x, y) => x + y); let t = 0;
    for (; k.phase === 'gioco' && t < 200; t += 1 / 60) { if ((t % long < a + b) === good) k.game.down(); else k.game.up(); k.step(); }
    assert.deepEqual([k.phase, k.score], ['fine', good ? c.times : 0], c.key); assert.ok(Math.abs(t - long * c.times) < 1);
  }
});

test('bruco: mangia, cresce, passa dai bordi e perde solo se si morde', () => {
  const k = field('bruco', 360, 740);
  for (let i = 0; i < 60 * 12; i++) k.step();
  assert.equal(k.phase, 'gioco', 'dritto non si perde mai');
  reach('bruco', 15, (k) => {
    const h = k.game.head(), f = k.game.food(), [dx, dy] = k.game.dir(), body = k.game.body(), C = k.game.cols(), R = k.game.rows();
    const free = (x, y) => !body.slice(0, -1).some((b) => b.x === (x + C) % C && b.y === (y + R) % R), ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => (x !== -dx || y !== -dy) && free(h.x + x, h.y + y));
    const best = ways.sort((p, q) => (Math.abs(h.x + p[0] - f.x) + Math.abs(h.y + p[1] - f.y)) - (Math.abs(h.x + q[0] - f.x) + Math.abs(h.y + q[1] - f.y)))[0];
    if (best && (best[0] !== dx || best[1] !== dy)) k.game.arrow(...best);
  }, 120);
});

test('palleggi e talpe: chi segue il gioco fa punti', () => {
  reach('palleggi', 25, (k) => k.game.aim(k.game.ball().x + 6), 120);
  const still = playWith('palleggi', () => {}, 60); assert.equal(still.phase, 'fine', 'fermi si perde');
  reach('talpe', 30, (k, i) => { if (i % 12) return; const h = k.game.holes().find((x) => !x.hit && x.kind !== 'coccinella' && x.t > 0.15); if (h) { const s = k.game.spots()[h.i]; k.tap(s.x, s.y - 20); } }, 60);
});

test('fioritura: le piante uguali si uniscono una volta sola, e chi gioca con criterio va avanti', () => {
  const row = (...v) => [...v.map((x) => (x ? { v: x } : null)), ...Array(12).fill(null)], first = (r) => r.grid.slice(0, 4).map((t) => t?.v ?? 0);
  assert.deepEqual(first(fresh.slide(row(1, 1, 1, 1), -1, 0)), [2, 2, 0, 0]);
  assert.deepEqual(first(fresh.slide(row(1, 1, 2, 0), -1, 0)), [2, 2, 0, 0], 'quella appena nata non si unisce subito');
  assert.deepEqual(first(fresh.slide(row(1, 0, 1, 2), 1, 0)), [0, 0, 2, 2]);
  assert.equal(fresh.slide(row(1, 2, 1, 2), -1, 0).moved, false);
  const column = Array(16).fill(null); column[0] = { v: 3 }; column[8] = { v: 3 };
  assert.equal(fresh.slide(column, 0, 1).grid[12].v, 4); assert.equal(fresh.slide(column, 0, -1).grid[0].v, 4);
  assert.ok(fresh.stuck(Array.from({ length: 16 }, (_, i) => ({ v: ((i + Math.floor(i / 4)) % 2) + 1 })))); assert.ok(!fresh.stuck(row(1)));
  reach('fioritura', 200, (k) => { const g = k.game.grid(), way = [[0, 1], [-1, 0], [1, 0], [0, -1]].find(([x, y]) => fresh.slide(g, x, y).moved); if (way) k.game.push(...way); }, 60);
});

test('giocatori finti di tre bravure: ogni partita finisce, non annoia e chi è bravo va più lontano', () => {
  // A tempo, o con un punteggio che dipende poco dalla bravura per come è fatto il gioco.
  const EVEN = ['annaffia', 'lumache', 'aquilone', 'rigori', 'bruco', 'merenda', 'rami'];
  // Sorte sempre uguale: la prova dice se il gioco è cambiato, non se oggi va male.
  const luck = Math.random; let s = 20261223; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { for (const key of SIMULATED) {
    const [low, , high] = Object.keys(LEVELS).map((level) => survey(key, level, 14));
    for (const r of [low, high]) assert.equal(r.endless, 0, `${key}, ${r.level}: una partita non finisce mai`);
    assert.ok(low.seconds >= 9, `${key}: chi comincia dura solo ${low.seconds.toFixed(0)} secondi`);
    assert.ok(high.mean > low.mean * (EVEN.includes(key) ? 0.95 : 1.25), `${key}: esperto ${high.mean}, principiante ${low.mean}`);
  } } finally { Math.random = luck; }
});

test('rami: la foglia secca ricresce, quindi non si resta mai bloccati', () => {
  let still = 0; for (let i = 0; i < 40; i++) if (!simulate('rami', 'normale', { max: 400 }).ended) still++;
  assert.equal(still, 0);
});

test('minigolf: ogni buca si può fare, anche allo specchio, e la pallina non esce mai dal campo', () => {
  assert.equal(BUCHE.length, 12);
  for (const [n, b] of BUCHE.entries()) {
    let ok = 0; for (let i = 0; i < 6000 && !ok; i++) {
      const p = { x: b.da[0], y: b.da[1], vx: 0, vy: 0 }, a = Math.random() * 7, v = 120 + Math.random() * 520; let t = Math.random() * 9, che = null;
      for (let colpo = 0; colpo < 3 && che !== 'buca' && che !== 'acqua'; colpo++) { const d = colpo ? Math.atan2(b.a[1] - p.y, b.a[0] - p.x) + (Math.random() - 0.5) * 0.5 : a, f = colpo ? 100 + Math.random() * 300 : v; p.vx = Math.cos(d) * f; p.vy = Math.sin(d) * f; for (let q = 0; q < 900 && Math.hypot(p.vx, p.vy) > 0 && che !== 'buca' && che !== 'acqua'; q++) { che = rotola(b, p, t, 1 / 180); t += 1 / 180; assert.ok(p.x > -9 && p.x < 309 && p.y > -9 && p.y < 529, `buca ${n}: ${p.x} ${p.y}`); } }
      if (che === 'buca') ok++;
    }
    assert.ok(ok, `buca ${n}: impossibile`);
  }
});

test('pesca: tirarne su tre insieme vale di più, e la scarpa li fa scappare', () => {
  const k = field('pesca', 360, 740), { branco, amo } = k.game.vede(); branco.length = 0; k.game.down({ x: 180, y: 500, id: 1 }); for (let i = 0; i < 90; i++) { k.game.vede().branco.length = 0; k.step(); }
  const metti = (kind) => { k.game.vede().branco.push({ kind, s: 1, x: amo.x - 12, y: amo.y, v: 1, f: 0 }); k.step(); };
  metti('carpa0'); metti('carpa0'); metti('carpa1'); assert.equal(k.game.vede().presi.length, 3); k.game.up(); for (let i = 0; i < 200; i++) { k.game.vede().branco.length = 0; k.step(); } assert.equal(k.score, 1 + 1 + 2 + 3);
  k.game.down({ x: 180, y: 500, id: 1 }); for (let i = 0; i < 90; i++) { k.game.vede().branco.length = 0; k.step(); } metti('carpaoro'); metti('scarpa'); assert.equal(k.game.vede().presi.length, 0);
});

test('nascondino: chi guarda li trova tutti, chi tocca a caso perde secondi', () => {
  const k = field('nascondino', 360, 740); while (k.game.vede().fase === 'conta') k.step(); const { amici, spazi } = k.game.vede(), vuoto = spazi.find((s) => !amici.some((a) => a.i === s.i)), prima = k.left;
  k.tap(vuoto.x, vuoto.y - 20); assert.ok(prima - k.left > 2.9); for (const a of amici) k.tap(spazi[a.i].x, spazi[a.i].y - 20); assert.equal(k.score, amici.length); assert.equal(k.game.vede().fase, 'trovati');
});
