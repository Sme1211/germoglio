// Il campo di gioco finto, senza schermo: lo usano le prove dei giochi e il simulatore (prova/simula.mjs).
// I disegni non disegnano: controllano solo che i numeri siano numeri.
import assert from 'node:assert/strict';
import * as active from '../web/giochi-attivi.js';
import * as quiet from '../web/giochi-calmi.js';
import * as arcade from '../web/giochi-arcade.js';
import * as fresh from '../web/giochi-nuovi.js';
import * as relax from '../web/giochi-relax.js';
import * as meadow from '../web/giochi-prato.js';
import { SUONI } from '../web/suoni.js';
import { mescola } from '../comune/luce.js';
import { readFileSync } from 'node:fs';

/** I nomi delle figure, letti dal file: quello vero ha bisogno del browser. */
const FIGURE = new Set(); { const testo = readFileSync(new URL('../web/figure.js', import.meta.url), 'utf8'), da = testo.slice(testo.indexOf('export const FIGURE')); for (const [, nome] of da.matchAll(/\b([a-z]+\d*): (?:V|F|\[)/g)) FIGURE.add(nome); for (const [, nome] of da.matchAll(/`([a-z]+)\$\{i(?: \+ 1)?\}`/g)) for (let i = 0; i < 13; i++) FIGURE.add(nome + i); for (const x of ['coniglio', 'riccio', 'rana', 'scoiattolo', 'volpe', 'gufo']) FIGURE.add(`amico-${x}`); }
export const PLAY = { ...active, ...quiet, 'ninna-nanna': quiet.ninnaNanna, ...arcade, ...fresh, ...relax, ...meadow };
export const SHAPES = [[360, 740], [640, 360], [360, 480]];
globalThis.Path2D ??= class {};

/** Lo stesso campo di gioco di giochi.js. Con draw spento si gioca solo: serve per tante partite di fila. */
export function field(key, W, H, choice = null, { draw = true } = {}) {
  const check = (name, args) => { for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${key}: ${name} riceve ${a}`); };
  const g = new Proxy({}, { get: (_, name) => (...args) => { check(String(name), args); if (/^create.*Gradient$/.test(String(name))) return { addColorStop: (q) => { check('addColorStop', [q]); assert.ok(q >= 0 && q <= 1, `${key}: sfumatura ${q}`); } }; }, set: (_, name, v) => { check(String(name), [v]); return true; } });
  const draws = Object.fromEntries(['me', 'disc', 'oval', 'text'].map((n) => [n, (...a) => check(n, a)]));
  const k = {
    ...draws, mescola, W, layer: () => g, paste() {}, sounds: {}, sound(name, v) { check('sound', [v]); assert.ok(v >= 0 && v <= 1, `${key}: volume ${v}`); assert.ok(name === 'sabbia' || SUONI.some((s) => s.key === name), name); k.sounds[name] = v; },
    choice: choice ?? PLAY[key].choices?.find((c) => c.key === PLAY[key].first) ?? null, W, H, g, t: 0, score: 0, hearts: null, left: null, pops: [], phase: 'gioco', events: [],
    scene: (tinte, line, { corre = 0, scende = 0 } = {}) => check('scene', [line, corre, scende]), salita: (tinte, ...n) => check('salita', n), acqua: (...n) => check('acqua', n), erba: (...n) => check('erba', n), tavola: (...n) => check('tavola', n), alone: (x, y, r, c, a = 0.5) => { check('alone', [x, y, r, a]); assert.match(c, /^#[0-9a-f]{6}$/); }, figura: (nome, x, y, w, o = {}) => { assert.ok(FIGURE.has(nome), `${key}: figura ${nome}`); check('figura', [x, y, w, ...Object.values(o)]); }, terra: (...n) => check('terra', n), nube: (x, y, s, i) => { check('nube', [x, y, s, i]); assert.ok(Number.isInteger(i) && i >= 0, `${key}: nuvola ${i}`); }, tone: (f) => check('tone', [f]), buzz() {}, hud() {},
    path: (d, x, y) => { assert.equal(typeof d, 'string'); check('path', [x, y]); }, stroke: (pts) => pts.forEach((p) => check('stroke', p)), scale: 1,
    rand: (a, b) => a + Math.random() * (b - a), lives(n) { k.hearts = n; }, time(s) { k.left = s; },
    add(n, x) { check('add', [n]); if (x !== undefined) check('add', [x]); k.score = Math.max(0, k.score + n); k.events.push({ t: k.t, n }); },
    hurt() { k.events.push({ t: k.t, n: 0, hurt: true }); if (--k.hearts <= 0) k.end(); }, end() { k.phase = 'fine'; },
  };
  k.game = PLAY[key](k);
  k.game.begin?.();
  k.step = (dt = 1 / 60) => { k.t += dt; if (k.phase === 'gioco') { k.game.update(dt); if (k.left !== null && (k.left = Math.max(0, k.left - dt)) === 0) k.end(); } if (draw) k.game.draw(g); };
  k.tap = (x, y) => { if (k.phase !== 'gioco') return; const p = { x, y, id: 1 }; k.game.down?.(p); k.game.up?.(p); };
  return k;
}
