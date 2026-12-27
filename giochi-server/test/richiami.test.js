// I Germogli che chiamano ad app chiusa: quando, quanto spesso, e cosa succede toccando un avviso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { House } from '../comune/house.js';
import { natureOf } from '../comune/nature.js';
import { contenti, desideri, piatto, richiami, TIPI } from '../comune/richiami.js';
import { leggi, previsto, racconta } from '../comune/previsioni.js';

const root = new URL('../', import.meta.url), dir = mkdtempSync(join(tmpdir(), 'richiami-')); mkdirSync(join(dir, 'x'));
const local = (path) => pathToFileURL(join(dir, path.replace(/\.js$/, '.mjs'))).href;
for (const [from, to] of [['app/polso.js', 'polso-app.js'], ['app/richiami.js', 'richiami-app.js']]) writeFileSync(join(dir, to.replace('.js', '.mjs')), readFileSync(new URL(from, root), 'utf8').replaceAll(/from '\/([^']+)'/g, (_, p) => `from '${p.startsWith('comune/') ? new URL(p, root) : local(p)}'`));
const { polso } = await import(local('polso-app.js')), { chiamate } = await import(local('richiami-app.js'));

const MIN = 60_000, ORA = 60 * MIN, GIORNO = 24 * ORA, at = (d, h, m = 0) => new Date(2026, 5, d, h, m).getTime();
const stato = () => ({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, collection: {}, records: {}, lastTick: 0 });
/** Un seme con l'indole che serve: si prova finché non esce. */
const cerca = (ok) => { for (let i = 0; i < 4000; i++) { const h = new House(stato(), { now: () => at(1, 9) }), c = h.plant({ name: 'X', seed: `s${i}` }); if (ok(natureOf(c.genome))) return `s${i}`; } throw new Error('nessuno'); };
const CORAGGIO = cerca((n) => n.storm >= 0 && n.cuddly < 0.4 && n.thirst < 0.3), FIFONE = cerca((n) => n.storm < 0 && n.cuddly < 0.4);
function giardino(...semi) { let t = at(10, 9); const h = new House(stato(), { now: () => t }); const c = semi.map(([name, seed]) => h.plant({ name, seed })); return { h, c, vai: (x) => { t = x; h.tick(); }, piano: (più) => richiami({ creature: h.list(), cura: h.state.cura, visita: t, ...più, scelte: { attivi: true, ...più?.scelte } }) }; }

test('dopo una visita: prima la pace, poi una cosa alla volta, mai di notte, e alla fine si smette', () => {
  const { piano } = giardino(['Timo', CORAGGIO], ['Rosa', FIFONE], ['Pepe', 'pepe']), list = piano();
  assert.ok(list.length > 4); assert.ok(list[0].at >= at(10, 11), 'due ore di pace');
  for (const [i, x] of list.entries()) {
    const h = new Date(x.at).getHours(); assert.ok(h >= 8 && h < 22, `di notte: ${new Date(x.at)}`); assert.ok(x.fino > x.at && x.fino <= new Date(x.at).setHours(22, 0, 0, 0));
    if (i) assert.ok(x.at - list[i - 1].at >= 100 * MIN, 'non si rincorrono'); assert.ok(x.titolo && x.testo && x.azioni.length); assert.doesNotMatch(x.titolo + x.testo, /undefined|\{o\}|null/);
  }
  const giorni = new Map(); for (const x of list) { const g = new Date(x.at).getDate(); giorni.set(g, (giorni.get(g) ?? 0) + 1); }
  assert.ok([10, 11].every((g) => (giorni.get(g) ?? 0) <= 4)); assert.ok(giorni.get(12) <= 2); assert.ok([13, 14, 15, 16].every((g) => (giorni.get(g) ?? 0) <= 1)); assert.ok(list.at(-1).at < at(17, 0), 'dopo una settimana basta');
  assert.deepEqual(piano(), list, 'lo stesso giardino fa sempre lo stesso piano');
  assert.deepEqual(piano({ scelte: { attivi: false } }), []); assert.ok(piano({ scelte: { quanti: 1 } }).filter((x) => x.at < at(11, 0)).length <= 1);
  for (const x of piano({ scelte: { da: 18, a: 20 } })) assert.ok([18, 19].includes(new Date(x.at).getHours()));
});
test('chiama chi ha davvero bisogno, e dopo la cura non chiama più per quello', () => {
  const g = giardino(['Timo', CORAGGIO], ['Rosa', 'rosa']); for (const c of g.c) Object.assign(c.bisogni, { linfa: 30, freschezza: 95, riposo: 95, allegria: 95 });
  const [x] = g.piano(); assert.equal(x.tipo, 'fame'); assert.equal(x.titolo.split(' ').at(-2), 'hanno'); assert.deepEqual([...x.chi].sort(), g.c.map((c) => c.id).sort(), 'un avviso solo per tutti e due'); assert.deepEqual(x.azioni, TIPI.fame.azioni);
  assert.ok(!g.piano({ consegnati: [{ at: at(10, 11), tipo: 'fame', chi: x.chi }] }).some((y) => y.tipo === 'fame' && y.at < at(11, 7)), 'già detto oggi');
  g.h.state.cura.dispensa = {}; const y = g.piano()[0]; assert.match(y.testo, /dispensa però è vuota/); assert.deepEqual(y.azioni, [['apri', 'Vai all\'orto']]);
  for (const c of g.c) { c.bisogni.linfa = 100; c.touch = { acqua: { at: at(10, 9), n: 1 } }; } assert.ok(!g.piano().some((z) => ['fame', 'sete'].includes(z.tipo) && z.at < at(10, 22)));
  g.c[0].place = 'altro'; assert.deepEqual(desideri({ ...g.c[0], nido: at(10, 9), bisogni: { ...g.c[0].bisogni, linfa: 10, riposo: 20 } }, at(10, 9)), [], 'chi dorme non chiede');
});
test('temporale: chi ha paura chiama subito, chi è coraggioso no', () => {
  const tuona = (t) => (t >= at(10, 10, 20) && t < at(10, 12) ? { fino: at(10, 12), vero: true } : null);
  const a = giardino(['Rosa', FIFONE]).piano({ tuona })[0]; assert.deepEqual([a.tipo, a.at, a.fino], ['paura', at(10, 10, 20), at(10, 12)]); assert.match(a.titolo, /^Rosa ha paura del temporale$/); assert.match(a.testo, /quello vero/);
  assert.ok(!giardino(['Timo', CORAGGIO]).piano({ tuona }).some((x) => x.tipo === 'paura'));
  assert.ok(!giardino(['Rosa', FIFONE]).piano({ tuona: (t) => (new Date(t).getHours() < 6 ? { fino: t + ORA, vero: true } : null) }).some((x) => x.tipo === 'paura'), 'di notte si lascia dormire');
});
test('orto maturo: un avviso solo, quando è pronto tutto', () => {
  const g = giardino(['Timo', CORAGGIO]); Object.assign(g.c[0].bisogni, { linfa: 100, freschezza: 100, riposo: 100, allegria: 100 }); g.c[0].touch = { acqua: { at: at(10, 9), n: 1 } };
  g.h.tend({ k: 'semina', posto: 0, seme: 'carota' }); g.h.tend({ k: 'semina', posto: 1, seme: 'fragola' });
  const orto = g.piano().filter((x) => x.tipo === 'orto'); assert.equal(orto.length, 1); assert.equal(orto[0].at, at(10, 13)); assert.equal(orto[0].testo, 'Da raccogliere: carote, fragole');
});
test('il piatto giusto e le parole giuste', () => {
  assert.equal(piatto({ assaggi: { carota: 1, mais: -1 } }, { carota: 1, mais: 9, zucca: 3 }), 'carota'); assert.equal(piatto({ assaggi: { mais: -1 } }, { mais: 9, zucca: 1 }), 'zucca'); assert.equal(piatto({ assaggi: { mais: -1 } }, { mais: 1 }), 'mais'); assert.equal(piatto({}, {}), null);
  const g = giardino(['Timo', 's1'], ['Rosa', 's2'], ['Pepe', 's3']).c; assert.match(contenti([...g, g[0]]), /^Timo, Rosa e altri 2 sono content[ie]$/); assert.match(contenti([g[0]]), /^Timo è content[oa]$/);
});

/** Il telefono com'è nell'app: giardino, polso e avvisi, senza Android. accesi: chi gioca ha detto che possono chiamare. */
function telefono({ accesi = true, file = {} } = {}) {
  const g = giardino(['Timo', CORAGGIO], ['Rosa', FIFONE]), p = { ...g, disk: { ...(accesi && { richiami: { v: 2, scelte: { attivi: true } } }), ...file }, piani: [], foto: [] }; let t = at(10, 9); p.vai = (x) => { t = x; g.vai(x); };
  const read = (k) => structuredClone(p.disk[k] ?? null), write = (k, v) => { p.disk[k] = structuredClone(v); };
  p.avvisi = chiamate({ read, write, now: () => t, casa: () => ({ house: g.h, mia: 'io' }), fai: (a) => { try { return g.h.act(g.h.state.devices.io, a, null); } finally { g.h.past = null; } }, manda: (l) => p.piani.push(l), foto: async (n, svg) => { assert.match(svg(), /^<svg/); p.foto.push(n); return n; } });
  const w = polso({ casa: () => ({ house: g.h, mia: 'io', conto: { n: 0 } }), fai() {}, salva() {}, avvisi: p.avvisi });
  p.tocca = async (b) => { const r = await w.rispondi('POST', '/api/richiamo', JSON.stringify(b)); return { status: r.status, ...JSON.parse(r.testo) }; };
  p.piano = async () => JSON.parse((await w.rispondi('POST', '/api/piano', '{}')).testo);
  return p;
}
test('si tocca l\'avviso e la cura vale davvero', async () => {
  const p = telefono(), [timo, rosa] = p.c, chi = [timo.id, rosa.id]; await p.avvisi.rifai(true); assert.ok(p.piani[0].length); assert.ok(p.piani[0].every((x) => x.ritratto && x.azioni.length && x.azioni.length <= 3 && x.azioni.every((a) => a.k && a.t)));
  for (const c of p.c) c.bisogni.linfa = 20; let r = await p.tocca({ azione: 'cibo', tipo: 'fame', chi });
  assert.equal(r.titolo.split(' ').slice(0, 3).join(' '), 'Timo e Rosa'); assert.ok(p.h.get(timo.id).bisogni.linfa > 25); assert.deepEqual(r.azioni.map((x) => x.k), ['carezza']); assert.ok(r.ritratto);
  r = await p.tocca({ azione: 'cibo', tipo: 'fame', chi }); r = await p.tocca({ azione: 'cibo', tipo: 'fame', chi }); assert.match(r.testo, /dispensa è vuota/); assert.equal(r.azioni[0].k, 'apri');
  r = await p.tocca({ azione: 'carezza', tipo: 'paura', chi: [rosa.id] }); assert.match(r.titolo, /^Rosa è content/); assert.equal(p.h.get(rosa.id).days['2026-06-10'].carezza, 1);
  r = await p.tocca({ azione: 'nanna', tipo: 'sonno', chi: [timo.id] }); assert.equal(r.titolo, 'Buonanotte, Timo'); assert.deepEqual(r.azioni, []); r = await p.tocca({ azione: 'bagno', tipo: 'sporco', chi: [timo.id] }); assert.match(r.testo, /dormendo/);
  assert.equal((await p.tocca({ azione: 'carezza', chi: ['ffffffffff'] })).status, 400); assert.equal((await p.tocca({ azione: 'constructor', chi })).status, 404); assert.equal((await p.tocca({ azione: 'cibo', chi: 'tutti' })).status, 400);
  p.h.tend({ k: 'semina', posto: 0, seme: 'carota' }); r = await p.tocca({ azione: 'raccogli', tipo: 'orto' }); assert.equal(r.titolo, 'Niente da raccogliere'); p.vai(at(10, 12)); r = await p.tocca({ azione: 'raccogli', tipo: 'orto' }); assert.match(r.testo, /3 carote/);
});
test('il piano non riparte da capo quando lo rifà il meteo, e ricorda quello già detto', async () => {
  const p = telefono(); await p.avvisi.rifai(true); const primo = p.piani[0]; p.vai(primo[1].at + 5 * MIN); await p.piano(); const dopo = p.piani[1];
  assert.equal(p.disk.richiami.consegnati.length, 2); assert.ok(dopo.every((x) => x.at > primo[1].at + 5 * MIN)); assert.ok(dopo[0].at - primo[1].at >= 100 * MIN);
  assert.ok(primo.slice(0, 2).length + dopo.filter((x) => x.at < at(11, 0)).length <= 4, 'il conto del giorno resta quello');
  p.avvisi.cambia({ attivi: false }); await p.piano(); assert.deepEqual(p.piani.at(-1), []); assert.equal(p.disk.richiami.scelte.attivi, false);
  const x = await p.avvisi.prova(); assert.ok(x.fino > x.at && x.ritratto && x.chi.length === 1);
});

// ---------- previsioni ----------
const ORE = Array.from({ length: 7 * 24 }, (_, i) => at(10, 0) + i * ORA), codice = (i) => (i >= 15 && i < 18 ? 95 : i >= 24 && i < 48 ? 61 : 1);
const METEO = { at: at(10, 7), luogo: { nome: 'Roma', lat: 41.9, lon: 12.5 }, dati: { hourly: { time: ORE.map((x) => x / 1000), weather_code: ORE.map((_, i) => codice(i)), temperature_2m: ORE.map(() => 21.4), wind_speed_10m: ORE.map((_, i) => (i === 10 ? 45 : 5)) }, daily: { time: [0, 1, 2].map((g) => at(10 + g, 0) / 1000), weather_code: [95, 61, 1], temperature_2m_max: [27.2, 22, 25], temperature_2m_min: [15.1, 14, 13], precipitation_probability_max: [80, 90, 5] } } };
test('previsioni: si leggono, si raccontano, e quello che non c\'è non si inventa', () => {
  const p = leggi(METEO), g = (d, n = 1) => ({ da: at(d, 0), a: at(d + n, 0), nome: null }); assert.deepEqual(previsto(p, at(10, 15, 30)), { condition: 'temporale', temp: 21.4 }); assert.equal(previsto(p, at(10, 10, 5)).condition, 'vento'); assert.equal(previsto(p, at(25, 9)), null); assert.equal(previsto(null, 0), null);
  assert.equal(racconta(p, g(10), at(10, 9)), 'Adesso a Roma: quasi sereno, 21 gradi. Oggi temporale, fra 15 e 27 gradi. Temporale dalle 15:00 alle 18:00');
  assert.equal(racconta(p, g(11), at(10, 9)), 'Domani a Roma: pioggia leggera, fra 14 e 22 gradi. Pioggia dalle 0:00 alle 24'); assert.match(racconta(p, g(12), at(10, 9)), /Niente pioggia in vista$/);
  assert.match(racconta(p, { ...g(10, 3), nome: 'i prossimi giorni' }, at(10, 9)), /^I prossimi giorni a Roma: oggi temporale.*domani pioggia leggera.*dopodomani quasi sereno/); assert.match(racconta(p, g(20), at(10, 9)), /arrivano fino a dopodomani/); assert.match(racconta(p, g(11), at(11, 9)), /prese ieri/);
  for (const x of [null, {}, { at: 1, dati: {} }, { at: 1, dati: { hourly: { time: [1], weather_code: ['x'] } } }]) assert.equal(leggi(x), null);
});
test('con le previsioni il temporale vero sveglia chi ha paura', async () => {
  const p = telefono({ file: { meteo: METEO } }), lista = await p.avvisi.rifai(true), paura = lista.find((x) => x.tipo === 'paura'); assert.equal(paura.at, at(10, 15)); assert.equal(paura.fino, at(10, 18)); assert.deepEqual(paura.chi, [p.c[1].id]);
});

test('spenti finché non li accende chi gioca, anche per chi li aveva accesi senza averlo chiesto', async () => {
  const p = telefono({ accesi: false }); assert.deepEqual(await p.avvisi.rifai(true), []); p.avvisi.cambia({ attivi: true }); assert.ok((await p.avvisi.rifai(true)).length);
  const prima = telefono({ file: { richiami: { visita: at(10, 8), scelte: { attivi: true, da: 9, a: 20, quanti: 2 } } } }); assert.deepEqual(await prima.avvisi.rifai(true), []); assert.deepEqual(prima.avvisi.scelte(), { attivi: false, da: 9, a: 20, quanti: 2 });
  prima.avvisi.cambia({ attivi: true }); assert.equal(telefono({ file: prima.disk }).avvisi.scelte().attivi, true, 'la scelta fatta resta');
});
