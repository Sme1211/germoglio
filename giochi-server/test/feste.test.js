import test from 'node:test';
import assert from 'node:assert/strict';
import { Garden } from '../src/garden.js';
import { House } from '../comune/house.js';
import { emptyState } from '../src/store.js';
import { FESTE, festeDi, mamma, pasqua } from '../comune/feste.js';
import { SEMI_FESTA, semeFesta } from '../comune/feste-semi.js';
import { eSegnoFesta, FESTE_SEMI } from '../comune/feste-nomi.js';
import { POSTI_SERRA } from '../comune/serra.js';
import { crossGenomes, newGenome, sexOf } from '../comune/genome.js';
import { COLLECTION, sampleOf, shadowOf } from '../comune/collection.js';
import { makeEnvelope, openEnvelope } from '../comune/busta.js';
import { drawGermoglio } from '../comune/draw.js';

const D = (y, m, d, h = 10) => new Date(y, m - 1, d, h).getTime(), HEX = 'abcdef0123';
const quali = (at, nato) => festeDi(at, nato).map((f) => `${f.festa}-${f.anno}`);
function mondo(at) { let t = at; const g = new Garden(emptyState(), { now: () => t }); return { g, a: (nuovo) => { t = nuovo; g.tick(); }, semi: () => g.state.serra.semi, tel: g.state.devices[g.addDevice('Telefono', 'telefono').id] }; }
/** Una femmina e un maschio già adulti. */
function coppia(g) { const out = {}; for (let i = 0; !out.femmina || !out.maschio; i++) { const s = sexOf(newGenome(`c${i}`)).sex; if (out[s]) continue; const c = g.plant({ name: s, seed: `c${i}` }); c.stage = 3; out[s] = c; } return out; }

test('calendario: Pasqua, mamma e i giorni di ogni festa', () => {
  assert.deepEqual([2024, 2025, 2026, 2027, 2038].map((y) => { const d = pasqua(y); return `${d.getDate()}/${d.getMonth() + 1}`; }), ['31/3', '20/4', '5/4', '28/3', '25/4']);
  assert.deepEqual([2026, 2027].map((y) => mamma(y).getDate()), [10, 9]);
  assert.deepEqual(quali(D(2026, 12, 19)), []); assert.deepEqual(quali(D(2026, 12, 20, 0)), ['natale-2026']);
  assert.deepEqual(quali(D(2027, 1, 1)), ['capodanno-2026', 'natale-2026']); assert.deepEqual(quali(D(2027, 1, 6, 23)), ['epifania-2027', 'natale-2026']); assert.deepEqual(quali(D(2027, 1, 7, 0)), []);
  assert.deepEqual(quali(D(2026, 10, 27)), []); assert.deepEqual(quali(D(2026, 10, 28)), ['halloween-2026']); assert.deepEqual(quali(D(2026, 11, 1)), ['ognissanti-2026', 'halloween-2026']);
  assert.deepEqual(quali(D(2027, 2, 4)), ['carnevale-2027']); assert.deepEqual(quali(D(2027, 2, 9)), ['carnevale-2027']); assert.deepEqual(quali(D(2027, 2, 10)), []);
  assert.deepEqual(quali(D(2027, 3, 18), { g: 20, m: 3 }), ['compleanno-2027', 'papa-2027']); assert.deepEqual(quali(D(2027, 1, 1), { g: 31, m: 12 })[0], 'compleanno-2026');
  assert.deepEqual(quali(D(2027, 2, 28), { g: 29, m: 2 }), ['compleanno-2027']);
  for (const [k, f] of Object.entries(FESTE)) assert.equal(Boolean(f.seme), k in SEMI_FESTA, k);
  for (const k of Object.keys(SEMI_FESTA)) { assert.equal(SEMI_FESTA[k].length, 6); assert.ok(k === 'compleanno' || FESTE[k].seme, k); }
});

test('un regalo per festa e per anno, mai doppio finché ne mancano', () => {
  const { g, a, semi } = mondo(D(2026, 12, 1)); a(D(2026, 12, 19)); assert.equal(semi().length, 0);
  a(D(2026, 12, 20)); a(D(2026, 12, 27)); a(D(2027, 1, 5)); assert.deepEqual(semi().filter((s) => s.festa === 'natale').map((s) => s.chiave), ['natale-2026']);
  for (let y = 2027; y < 2032; y++) a(D(y, 12, 24));
  const natale = semi().filter((s) => s.festa === 'natale').map((s) => s.genome.mutation); assert.equal(new Set(natale).size, 6);
  a(D(2032, 12, 24)); assert.equal(semi().filter((s) => s.festa === 'natale').length, 7, 'dal settimo anno si ricomincia');
  const s = semi()[0], c = g.serra({ k: 'serra-pianta', chiave: s.chiave, nome: 'Neve' }, null);
  assert.equal(c.genome.mutation, s.genome.mutation); assert.ok(semeFesta(c.genome.mutation)); assert.ok(g.state.collection[`festa:${c.genome.mutation}`]);
  assert.throws(() => g.serra({ k: 'serra-pianta', chiave: s.chiave }, null), /già stato piantato/); a(D(2032, 12, 28)); assert.ok(!semi().some((x) => x.chiave === s.chiave));
});

test('i genitori: il primo subito, poi uno ogni due mesi, e a serra piena si salta', () => {
  const { g, a, semi } = mondo(D(2026, 5, 31)); a(D(2026, 6, 10)); assert.equal(semi().length, 0, 'senza adulti niente');
  const { femmina, maschio } = coppia(g); a(D(2026, 6, 10, 12)); assert.equal(semi().length, 1); assert.deepEqual(semi()[0].parents, [femmina.id, maschio.id]);
  const nati = () => semi().filter((s) => !s.festa).length; a(D(2026, 8, 9)); assert.equal(nati(), 1); a(D(2026, 8, 10, 13)); assert.equal(nati(), 2); assert.ok(semi().some((s) => s.chiave === 'ferragosto-2026'));
  a(D(2030, 8, 10)); assert.equal(semi().filter((s) => !s.festa).length, POSTI_SERRA); assert.ok(g.state.serra.prossimo > D(2030, 8, 10));
  assert.throws(() => g.serra({ k: 'serra-metti', id: HEX, seme: 'x' }, null), /piena/);
  a(D(2030, 12, 24)); assert.ok(semi().some((s) => s.festa), 'i regali entrano lo stesso');
});

test('il seme scelto dalla pagina è quello che nasce: si sa già se è maschio o femmina', () => {
  for (const seme of ['0123456789ab', 'ba9876543210', 'a1b2c3d4e5f6']) {
    const { g } = mondo(D(2030, 3, 3)), { femmina, maschio } = coppia(g);
    for (const c of [g.plant({ seed: seme }), g.cross({ mother: femmina.id, father: maschio.id, seed: seme })]) assert.equal(sexOf(c.genome).sex, sexOf({ seed: seme }).sex);
  }
});

test('mettere un seme e piantarlo dopo: stesso DNA, stessi genitori, tetto rispettato', () => {
  const { g, semi } = mondo(D(2026, 6, 1)); const { femmina, maschio } = coppia(g);
  g.serra({ k: 'serra-metti', id: HEX, seme: 'abc', incrocio: true, madre: femmina.id, padre: maschio.id }, null);
  const s = semi().find((x) => x.id === HEX), c = g.serra({ k: 'serra-pianta', chiave: s.chiave, nome: 'Pino' }, null);
  assert.deepEqual([c.genome, c.parents, c.name], [s.genome, [femmina.id, maschio.id], 'Pino']);
  g.plant({}); g.plant({}); g.serra({ k: 'serra-metti', id: '0123456789', seme: 'y' }, null);
  assert.throws(() => g.serra({ k: 'serra-pianta', chiave: 'messo-0123456789' }, null), /Stai già crescendo/); assert.ok(semi().some((x) => x.id === '0123456789'), 'il seme resta');
  const v = g.snapshot().serra; assert.equal(v.posti, 10); assert.equal(v.occupati, semi().length);
});

test('fuori casa: telefono e server trovano lo stesso regalo, e piantarlo due volte non si può', () => {
  const { g, a, tel, semi } = mondo(D(2026, 12, 18));
  const casa = structuredClone(g.copy(tel.id)); let t = D(2026, 12, 24); const fuori = new House(casa, { now: () => t }); fuori.tick(); a(D(2026, 12, 24));
  assert.deepEqual(fuori.state.serra.semi[0].genome, semi()[0].genome); assert.equal(fuori.state.serra.semi[0].id, semi()[0].id);
  const c = fuori.serra({ k: 'serra-pianta', chiave: 'natale-2026', nome: 'Stella' }, null), azione = { n: 1, at: t, k: 'serra-pianta', chiave: 'natale-2026', nome: 'Stella', id: c.id, dna: c.genome, genitori: [] };
  a(D(2026, 12, 25)); assert.deepEqual(g.replay(tel, [azione]), []); assert.equal(g.get(c.id).name, 'Stella'); assert.equal(semi().length, 0);
  assert.equal(g.replay(tel, [{ ...azione, n: 2 }]).length, 1); assert.equal(g.list().length, 1);
});

test('fuori casa: un telefono che non aveva ancora il giardino di casa non raddoppia il regalo', () => {
  const { g, a, tel, semi } = mondo(D(2026, 12, 24)); a(D(2026, 12, 24, 11));
  const suo = { ...newGenome('altro'), mutation: 'natale:3' };
  assert.deepEqual(g.replay(tel, [{ n: 1, at: D(2026, 12, 24, 10), k: 'serra-pianta', chiave: 'natale-2026', id: HEX, dna: suo, genitori: [], nome: 'Uno' }]), []);
  assert.equal(g.get(HEX).genome.mutation, 'natale:3'); assert.equal(semi().length, 0); a(D(2026, 12, 26)); assert.equal(semi().length, 0);
  const n = g.replay(tel, [{ n: 2, at: D(2026, 12, 24), k: 'serra-pianta', chiave: 'nido-1', id: '9876543210', dna: { ...suo, mutation: 'natale:9' }, nome: 'X' }]); assert.equal(n.length, 1, 'un DNA inventato non entra');
});

test('i nomi delle feste per il postino sono gli stessi dei semi, nello stesso ordine', () => {
  assert.deepEqual(FESTE_SEMI, Object.keys(SEMI_FESTA));
  for (const k of FESTE_SEMI) for (let i = 0; i < 9; i++) assert.equal(eSegnoFesta(`${k}:${i}`), Boolean(semeFesta(`${k}:${i}`)), `${k}:${i}`);
  assert.ok(!eSegnoFesta('constructor:1') && !eSegnoFesta(null));
});

test('i semi delle feste: non passano ai figli, viaggiano nella busta, hanno disegno e pagina', () => {
  const f = { ...newGenome('c0'), mutation: 'natale:2' }; let m = null; for (let i = 0; !m; i++) { const x = newGenome(`c${i}`); if (sexOf(x).sex !== sexOf(f).sex) m = { ...x, mutation: 'natale:4' }; }
  for (let i = 0; i < 300; i++) assert.ok(!crossGenomes(f, m, i).mutation?.includes(':'));
  const { g } = mondo(D(2026, 12, 24)); g.tick(); const c = g.serra({ k: 'serra-pianta', chiave: g.state.serra.semi[0]?.chiave ?? (g.germoglia(), g.state.serra.semi[0].chiave), nome: 'A' }, null);
  assert.equal(openEnvelope(makeEnvelope(g, c.id), D(2026, 12, 25)).genome.mutation, c.genome.mutation);
  const voci = COLLECTION.filter((x) => x.key.startsWith('festa-')).flatMap((x) => x.items); assert.equal(voci.length, Object.keys(SEMI_FESTA).length * 6);
  for (const v of voci) { assert.match(sampleOf(v.id).svg, /^<svg/); assert.match(shadowOf(v.id), /^<svg/); }
  for (const [k, l] of Object.entries(SEMI_FESTA)) l.forEach((_, i) => { for (const stage of [0, 1, 2, 3]) assert.doesNotMatch(drawGermoglio({ ...newGenome(`${k}${i}`), mutation: `${k}:${i + 1}` }, { stage }), /NaN|undefined/); });
});

test('addobbi: di notte le luci restano accese e nessun pezzo si perde', async () => {
  const { mkdtemp, readFile, rm, writeFile } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { pathToFileURL } = await import('node:url'), dir = await mkdtemp(join(tmpdir(), 'addobbi-'));
  for (const f of ['materia.js', 'feste-mattoni.js', 'feste-disegni-anno.js', 'feste-disegni.js']) await writeFile(join(dir, f.replace('.js', '.mjs')), (await readFile(new URL(`../web/${f}`, import.meta.url), 'utf8')).replaceAll("'/comune/", `'${new URL('../comune/', import.meta.url)}`).replaceAll(/'\.\/([\w-]+)\.js'/g, "'./$1.mjs'"));
  const { ADDOBBI, accesi } = await import(pathToFileURL(join(dir, 'feste-disegni.mjs'))); await rm(dir, { recursive: true, force: true });
  for (const k of [...Object.keys(FESTE), 'compleanno']) assert.ok(ADDOBBI[k]?.().length > 7, `${k} ha i suoi addobbi`);
  for (const [festa, lista] of Object.entries(ADDOBBI)) for (const a of lista()) for (const ora of ['giorno', 'sera', 'notte']) {
    const s = accesi(a.d, ora); assert.doesNotMatch(s, /NaN|undefined|data-luce/, festa); assert.equal(s.match(/<g\b/g)?.length, s.match(/<\/g>/g)?.length, festa);
    assert.equal((s.match(/class="lucina/g) ?? []).length, (a.d.match(/class="lucina/g) ?? []).length, festa);
  }
  assert.match(accesi(ADDOBBI.natale()[0].d, 'notte') + ADDOBBI.natale().map((a) => accesi(a.d, 'notte')).join(''), /#fff0b8/);
});
