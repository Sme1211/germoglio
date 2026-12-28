// Gli ospiti e il guardaroba: chi passa e quando, cosa lascia, e cosa hanno addosso i Germogli.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { House } from '../comune/house.js';
import { ARREDI, CIBI } from '../comune/cura.js';
import { drawGermoglio, extrasFor, MAX_EXTRAS } from '../comune/draw.js';
import { abitoSolo } from '../comune/abiti.js';
import { ABITI, POSTI, eAbito, regaloDi, spontanei } from '../comune/guardaroba.js';
import { AMICO, OSPITI, apriOspiti, chiCe, gradisce, turnoDi } from '../comune/ospiti.js';
import { METE, zaino } from '../comune/viaggi.js';
import { newGenome } from '../comune/genome.js';
import { AXES } from '../comune/growth.js';

const H = 3600_000, inizio = new Date(2026, 5, 10, 10, 5).getTime(), vuoto = () => ({ version: 2, devices: { t: { id: 't', name: 'T', kind: 'telefono', createdAt: 0, days: {} } }, players: {}, people: {}, creatures: {}, collection: {} });
function mondo(quando = inizio, stato = vuoto()) {
  let now = quando; const h = new House(stato, { now: () => now }), dev = h.state.devices.t;
  const fa = (a) => h.act(dev, a, null);
  return { h, fa, passa: (ore) => { now += ore * H; h.tick(); }, a: (d) => { now = d; h.tick(); }, ora: () => now, seme: (name) => h.plant({ name, seed: name.toLowerCase() }) };
}
/** Si va avanti finché passa proprio lui. */
function aspetta(m, k, turni = 4000) { for (let i = 0; i < turni; i++) { if (m.h.ospite() === k && !m.h.ospitiView().qui.salutato) return true; m.passa(2); } return false; }
const tutto = Object.fromEntries(Object.keys(ARREDI).map((k) => [k, true]));

test('le tabelle tornano: ogni ospite ha il suo regalo, ogni posto un accessorio suo, ogni oggetto nominato esiste', () => {
  const regali = Object.keys(OSPITI).map(regaloDi); assert.equal(new Set(regali).size, Object.keys(OSPITI).length); assert.ok(regali.every(eAbito));
  assert.deepEqual(Object.values(ABITI).filter((x) => x.meta).map((x) => x.meta).sort(), Object.keys(METE).sort());
  for (const [k, x] of Object.entries(ABITI)) { assert.ok(POSTI[x.posto], k); assert.equal([x.costo, x.meta, x.ospite].filter(Boolean).length, 1, k); }
  for (const [k, x] of Object.entries(OSPITI)) { for (const a of x.attira ?? []) assert.ok(ARREDI[a], `${k}: ${a}`); assert.equal(x.dice.length, 3); assert.ok(x.indizio && x.uno.endsWith(x.nome.toLowerCase())); }
});

test('nel corso di un anno passano tutti, anche con il cielo di stagione; senza oggetti solo il coniglio', () => {
  const m = mondo(); m.seme('Leo'); assert.deepEqual(Object.keys(OSPITI).filter((k) => !OSPITI[k].attira), ['coniglio']);
  const soli = new Set(); for (let i = 0; i < 12 * 60; i++) { const k = m.h.ospite(); if (k) soli.add(k); m.passa(2); } assert.deepEqual([...soli], ['coniglio']);
  m.h.state.cura.arredi = { ...tutto }; const visti = new Set(); let turni = 0, pieni = 0;
  for (let i = 0; i < 12 * 370; i++) { const k = m.h.ospite(); turni++; if (k) { pieni++; if (!visti.has(k)) { visti.add(k); m.fa({ k: 'saluta', ospite: k }); } } m.passa(2); }
  assert.deepEqual([...visti].sort(), Object.keys(OSPITI).sort()); assert.ok(pieni / turni > 0.3 && pieni / turni < 0.95, `${pieni} turni su ${turni}`);
});

test('con ora, stagione e tempo sbagliati non viene nessuno', () => {
  const d = (mese, g, h) => new Date(2026, mese - 1, g, h).getTime(), con = (at, tempo = 'sole') => Object.keys(OSPITI).filter((k) => gradisce(k, { at, arredi: tutto, tempo }));
  assert.deepEqual(con(d(1, 10, 3)), ['gufo']); assert.ok(!con(d(1, 10, 21)).includes('riccio')); assert.ok(con(d(5, 10, 2)).includes('riccio')); assert.ok(con(d(1, 10, 0)).includes('volpe'));
  assert.ok(!con(d(6, 1, 12)).includes('rana')); assert.ok(con(d(6, 1, 12), 'pioggia').includes('rana')); assert.ok(!con(d(6, 1, 12), 'pioggia').includes('farfalla')); assert.ok(!con(d(6, 1, 12), null).includes('farfalla'));
  assert.ok(con(d(12, 28, 18)).includes('cerbiatto')); assert.ok(!con(d(7, 28, 18)).includes('cerbiatto'));
});

test('il saluto: una volta per visita, venti gocce la prima, alla terza un regalo che non si ripete', () => {
  const m = mondo(); assert.equal(m.h.ospite(), null, 'giardino vuoto'); m.seme('Leo'); const c = m.h.state.cura;
  assert.throws(() => m.fa({ k: 'saluta', ospite: 'gufo' }), /andato per la sua strada/); assert.throws(() => m.fa({ k: 'saluta', ospite: 'constructor' }), /non c'è/);
  for (let n = 1; n <= 5; n++) {
    assert.ok(aspetta(m, 'coniglio')); const prima = c.rugiada, r = m.fa({ k: 'saluta', ospite: 'coniglio' });
    assert.equal(r.primo, n === 1); assert.equal(r.volte, n); assert.equal(c.rugiada, prima + r.dai); if (n === 1) assert.equal(r.dai, 20); if (r.semi) assert.ok(CIBI[r.semi]);
    assert.equal(r.abito, n === AMICO ? 'campanella' : null); assert.equal(m.h.ospite(), 'coniglio', 'dopo il saluto resta'); assert.equal(m.h.ospitiView().qui.salutato, true);
    assert.throws(() => m.fa({ k: 'saluta', ospite: 'coniglio' }), /già salutati/);
  }
  assert.ok(m.h.state.guardaroba.miei.campanella); assert.equal(m.h.ospitiView().visti.coniglio.n, 5);
});

test('chi passa a gioco chiuso lascia le impronte, chi si saluta le cancella, e quelle vecchie spariscono', () => {
  const m = mondo(); m.seme('Leo'); m.h.tick(); assert.deepEqual(m.h.state.ospiti.tracce, []);
  let i = 0; do { m.passa(24); i++; } while (!m.h.state.ospiti.tracce.length && i < 20);
  const [t] = m.h.state.ospiti.tracce; assert.equal(t.k, 'coniglio'); assert.ok(t.at < m.ora() && m.ora() - t.at <= 24 * H + 2 * H); assert.equal(m.h.ospitiView().visti.coniglio, undefined, 'le impronte non sono un incontro');
  assert.ok(aspetta(m, 'coniglio')); m.fa({ k: 'saluta', ospite: 'coniglio' }); assert.deepEqual(m.h.state.ospiti.tracce, []);
  const o = apriOspiti({}, 'a'.repeat(12)); assert.equal(o.sale, 'a'.repeat(12)); const t0 = turnoDi(inizio); assert.equal(t0.a - t0.da, 2 * H); assert.ok(chiCe(o, { at: inizio, arredi: {}, tempo: 'sole' }) === chiCe(o, { at: inizio + 1000, arredi: {}, tempo: 'sole' }));
});

test('il guardaroba: si compra una volta, uno solo per tipo, passa da uno all\'altro', () => {
  const m = mondo(), a = m.seme('Leo'), b = m.seme('Rosa'), g = m.h.state.guardaroba, c = m.h.state.cura; c.rugiada = 100;
  assert.throws(() => m.fa({ k: 'abito', cosa: 'mantello' }), /Servono 220/); assert.throws(() => m.fa({ k: 'abito', cosa: 'campanella' }), /non lo vende/); assert.throws(() => m.fa({ k: 'abito', cosa: 'toString' }), /non c'è/); assert.equal(c.rugiada, 100);
  m.fa({ k: 'abito', cosa: 'paglia' }); assert.equal(c.rugiada, 40); assert.throws(() => m.fa({ k: 'abito', cosa: 'paglia' }), /già tuo/);
  assert.throws(() => m.fa({ k: 'vesti', id: a.id, cosa: 'mago' }), /non è ancora tuo/); assert.throws(() => m.fa({ k: 'vesti', id: a.id }), /non è ancora tuo/);
  assert.equal(m.fa({ k: 'vesti', id: a.id, cosa: 'paglia' }).creature.wear, 'paglia'); m.fa({ k: 'vesti', id: b.id, cosa: 'paglia' }); assert.equal(m.h.view(b).wear, 'paglia'); assert.notEqual(m.h.view(a).wear, 'paglia'); assert.deepEqual(g.addosso, { [b.id]: 'paglia' });
  m.fa({ k: 'vesti', id: b.id, cosa: '' }); m.h.weather = { at: m.ora(), condition: 'pioggia', temp: 2 }; assert.equal(m.h.view(b).wear, null, 'niente vuol dire niente'); m.fa({ k: 'vesti', id: b.id, cosa: 'libero' }); assert.deepEqual(g.addosso, {});
  a.place = 'viaggio'; assert.throws(() => m.fa({ k: 'vesti', id: a.id, cosa: 'paglia' }), /in viaggio/);
});

test('chi sceglie da sé segue il tempo, e ogni tanto pesca nell\'armadio: mai in due la stessa cosa', () => {
  const miei = Object.fromEntries(Object.keys(ABITI).map((k) => [k, 1])), ids = ['a', 'b', 'c', 'd']; let presi = 0;
  for (let i = 0; i < 300; i++) { const oggi = spontanei({ miei, addosso: { d: 'mago' } }, `g${i}`, ids); presi += Object.keys(oggi).length; assert.equal(new Set(Object.values(oggi)).size, Object.values(oggi).length); assert.ok(!oggi.d && !Object.values(oggi).includes('mago')); assert.deepEqual(oggi, spontanei({ miei, addosso: { d: 'mago' } }, `g${i}`, [...ids].reverse())); }
  assert.ok(presi > 300); assert.deepEqual(spontanei({ miei: {}, addosso: {} }, 'g', ids), {});
});

test('nei viaggi si trova l\'accessorio di quel posto, una volta sola, e il resto dello zaino non cambia', () => {
  const g = newGenome('leo'); let trovati = 0;
  for (let i = 0; i < 400; i++) { const x = { meta: 'lago', sorte: i.toString(16).padStart(12, '0') }, senza = zaino(x, g, 'Leo', {}, { conchiglie: 1 }), con = zaino(x, g, 'Leo', {}, {}); assert.deepEqual(con.cose.filter((y) => y.tipo !== 'abito'), senza.cose); assert.equal(con.storia, senza.storia); const a = con.cose.filter((y) => y.tipo === 'abito'); if (a.length) { trovati++; assert.equal(a[0].cosa, 'conchiglie'); } }
  assert.ok(trovati > 80 && trovati < 160, String(trovati)); assert.ok(!zaino({ meta: 'lago', sorte: '0'.repeat(12), presto: true }, g, 'Leo', {}, {}).cose.some((y) => y.tipo === 'abito'));
});

test('ogni accessorio si disegna su tutti, a ogni età, e il tetto di cose addosso resta quello', () => {
  for (const k of Object.keys(ABITI)) {
    assert.match(abitoSolo(k), /^<svg/); assert.doesNotMatch(abitoSolo(k), /NaN|undefined/, k);
    for (let i = 0; i < 30; i++) for (const stage of [0, 1, 2, 3]) {
      const g = newGenome(`prova${i}`), axes = [AXES[i % AXES.length], AXES[(i + 2) % AXES.length]], e = extrasFor(g, { stage, axes, wear: k }), nudo = drawGermoglio(g, { stage, axes, luce: null }), s = drawGermoglio(g, { stage, axes, wear: k, luce: null });
      assert.ok(e.count <= (stage === 3 ? MAX_EXTRAS.adult : MAX_EXTRAS.young), k); assert.doesNotMatch(s, /NaN|undefined/, k); assert.notEqual(s, nudo, k);
      if (ABITI[k].posto === 'testa') assert.equal(e.ears, false); if (ABITI[k].posto === 'schiena') assert.equal(e.tail, false);
    }
  }
});

test('stati rovinati o vecchi si aprono puliti, e un accessorio regalato non resta addosso a chi parte per un altro giardino', () => {
  const m = mondo(), a = m.seme('Leo'), s = structuredClone(m.h.state); delete s.ospiti; delete s.guardaroba; const v = mondo(inizio, s).h; assert.deepEqual(v.state.guardaroba, { miei: {}, addosso: {} }); assert.match(v.state.ospiti.sale, /^[0-9a-f]{12}$/);
  const r = structuredClone(m.h.state); r.guardaroba = { miei: { paglia: 1, mago: 'x', constructor: 1 }, addosso: { [a.id]: 'mago', zzz: 'paglia' } }; r.ospiti = { sale: 3, visti: { volpe: { at: 1, n: 0 }, drago: { at: 1 }, gufo: 7 }, tracce: [null, { k: 'drago', at: 1 }, { k: 'gufo', at: 5 }], fino: 'ieri' };
  const h = mondo(inizio, r).h; assert.deepEqual(h.state.guardaroba, { miei: { paglia: 1 }, addosso: {} }); assert.deepEqual(h.state.ospiti.visti, { volpe: { at: 1, n: 1, turno: 0 } }); assert.deepEqual(h.state.ospiti.tracce, [{ k: 'gufo', at: 5 }]);
  m.h.state.guardaroba.miei.paglia = 1; const adulto = m.h.get(a.id); adulto.stage = 3; adulto.form ??= { name: 'x', axes: [] }; m.fa({ k: 'vesti', id: a.id, cosa: 'paglia' }); m.fa({ k: 'dona', id: a.id, a: 'Zoe', tx: 'a'.repeat(32) }); assert.deepEqual(m.h.state.guardaroba.addosso, {}); assert.ok(m.h.state.guardaroba.miei.paglia);
});

test('fuori casa: le stesse azioni ripetute dall\'altra parte danno lo stesso giardino', () => {
  const m = mondo(); m.seme('Leo'); const copia = structuredClone(m.h.state), azioni = []; m.h.state.cura.rugiada = copia.cura.rugiada = 100;
  assert.ok(aspetta(m, 'coniglio')); for (const a of [{ k: 'saluta', ospite: 'coniglio' }, { k: 'abito', cosa: 'baffi' }, { k: 'vesti', id: Object.keys(copia.creatures)[0], cosa: 'baffi' }]) { m.fa(a); azioni.push({ ...a, at: m.ora() }); }
  const altro = new House(copia, { now: () => m.ora() + 3 * H }); for (const a of azioni) { altro.past = a.at; altro.act(altro.state.devices.t, a, null); altro.past = null; }
  assert.deepEqual(altro.state.guardaroba, m.h.state.guardaroba); assert.deepEqual(altro.state.ospiti.visti, m.h.state.ospiti.visti); assert.equal(altro.state.cura.rugiada, m.h.state.cura.rugiada);
});

test('ogni ospite ha il suo disegno', () => { const s = readFileSync(new URL('../web/ospiti-disegni.js', import.meta.url), 'utf8'); for (const k of Object.keys(OSPITI)) assert.match(s, new RegExp(`^  ${k}: A\\(`, 'm')); });
