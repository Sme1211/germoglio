// Il vivaio e il torneo: richieste sempre possibili, vassoio, semi rari, settimane che girano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { House, localDay, MAX_GROWING } from '../comune/house.js';
import { normale } from '../comune/cura.js';
import { GAMES } from '../comune/games.js';
import { crossGenomes, sexOf } from '../comune/genome.js';
import { emptyDay } from '../comune/growth.js';
import * as T from '../comune/torneo.js';
import * as W from '../comune/vivaio.js';

const H = 3600_000, G = 24 * H, inizio = new Date(2026, 5, 10, 10, 5).getTime();
const vuoto = () => ({ version: 2, devices: { t: { id: 't', name: 'T', kind: 'telefono', createdAt: 0, days: {} } }, players: {}, people: {}, creatures: {}, collection: {} });
function mondo({ adulti = 4, quando = inizio, stato = vuoto() } = {}) {
  let now = quando; const h = new House(stato, { now: () => now }), dev = h.state.devices.t;
  h.state.vivaio.sale = '0123456789ab'; h.state.torneo.sale = 'ba9876543210'; h.state.torneo.settimana = null;
  const cresci = (c) => { for (let i = 1; i <= 50; i++) c.days[localDay(now - i * G)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; h.settle(c); return c; };
  let femmine = 0; for (let i = 0; h.list().length < adulti; i++) { const c = h.plant({ name: `N${i}`, seed: `n${i}` }), f = sexOf(c.genome).sex === 'femmina'; if (f ? femmine >= adulti / 2 : h.list().length - femmine > adulti / 2) { delete h.state.creatures[c.id]; continue; } femmine += f; c.plantedAt -= 60 * G; cresci(c); }
  now += 1000; h.tick();
  return { h, cresci, fa: (a) => h.act(dev, a, null), passa: (ms) => { now += ms; h.tick(); }, ora: () => now, v: () => h.snapshot().vivaio, t: () => h.snapshot().torneo, sesso: (x) => h.adulti().filter((c) => sexOf(c.genome).sex === x) };
}
/** Un seme di quella coppia che ha tutto quello che la richiesta vuole. */
function giusto(m, r) {
  for (const a of m.sesso('femmina')) for (const b of m.sesso('maschio')) for (let i = 0; i < 700; i++) {
    const g = crossGenomes(a.genome, b.genome, `prova${i}`); if (W.risponde({ at: 0, voglie: r.voglie.map((x) => x.id) }, { genome: g, parents: [1, 2], plantedAt: 1, stage: 3 }) === 'ok') return { genome: g, parents: [a.id, b.id] };
  }
  return null;
}

test('vivaio: senza una coppia adulta non bussa nessuno, poi arrivano in tre', () => {
  assert.deepEqual(mondo({ adulti: 0 }).v().richieste, []);
  const m = mondo(), v = m.v(); assert.equal(v.richieste.length, W.RICHIESTE); assert.equal(new Set(v.richieste.map((r) => r.nome)).size, 3); assert.ok(v.richieste.every((r) => r.possibile && r.voglie.length === 1 && r.dai === 40));
  m.passa(40 * G); assert.deepEqual(m.v().richieste.map((r) => r.n), [1, 2, 3], 'le richieste non scadono');
});

test('vivaio: ogni richiesta si può accontentare con un figlio della coppia, anche quelle da tre parti', () => {
  for (const fatte of [0, 3, 20]) for (let i = 0; i < 6; i++) {
    const m = mondo(); m.h.state.vivaio = W.apriVivaio({ fatte }, `${i}${fatte % 10}`.padStart(12, 'a')); m.h.state.vivaio.sale = `${i}`.repeat(12); m.passa(1000);
    for (const r of m.v().richieste) assert.ok(giusto(m, r), `${fatte} ${i} ${r.voglie.map((x) => x.id)}`);
    if (fatte >= 3) assert.ok(m.v().richieste.some((r) => r.voglie.length === 1), 'una facile resta sempre');
  }
});

test('vivaio: si mostra un figlio nato dopo la richiesta, quando la parte si vede; resta nel giardino', () => {
  const m = mondo(), r = m.v().richieste[0], prima = m.h.state.cura.rugiada, s = giusto(m, r);
  for (const c of m.h.adulti()) assert.throws(() => m.fa({ k: 'vivaio-mostra', n: r.n, id: c.id }), /non è quello che cerca/);
  m.passa(H); const c = m.h.sow(s.genome, { name: 'Bimbo', parents: s.parents });
  assert.throws(() => m.fa({ k: 'vivaio-mostra', n: r.n, id: c.id }), /ancora piccol/); assert.deepEqual(m.v().richieste[0].crescono, [c.id]);
  m.cresci(c); assert.deepEqual(m.v().richieste[0].pronti, [c.id]);
  const x = m.fa({ k: 'vivaio-mostra', n: r.n, id: c.id }); assert.equal(x.dai, 40); assert.ok(x.grazie); assert.equal(m.h.state.cura.rugiada, prima + 40); assert.ok(m.h.get(c.id));
  assert.equal(m.v().fatte, 1); assert.equal(m.v().album[0].nome, 'Bimbo'); assert.equal(m.v().album[0].vicino, r.nome);
  assert.throws(() => m.fa({ k: 'vivaio-mostra', n: r.n, id: c.id }), /non c'è più/); assert.equal(m.v().richieste.length, 2); m.passa(8 * H); assert.equal(m.v().richieste.length, 3);
});

test('vivaio: salutare un vicino non costa niente, ma una volta al giorno; se la parte non c\'è più, quando si vuole', () => {
  const m = mondo(), [a, b] = m.v().richieste, gocce = m.h.state.cura.rugiada; m.fa({ k: 'vivaio-passa', n: a.n });
  assert.equal(m.v().richieste.length, 3); assert.ok(!m.v().richieste.some((r) => r.n === a.n)); assert.equal(m.h.state.cura.rugiada, gocce); assert.throws(() => m.fa({ k: 'vivaio-passa', n: b.n }), /domani/);
  for (const c of m.h.list()) if (b.voglie.some((x) => x.chi.some((y) => y.id === c.id))) delete m.h.state.creatures[c.id];
  assert.equal(m.v().richieste.find((r) => r.n === b.n).possibile, false); m.fa({ k: 'vivaio-passa', n: b.n }); m.passa(G); assert.equal(m.v().passata, false);
});

test('vassoio: sei semi della coppia, il primo del giorno gratis, uno solo va in serra', () => {
  const m = mondo(), [f] = m.sesso('femmina'), [p] = m.sesso('maschio'), prova = (seme = '00000000000a') => m.fa({ k: 'vivaio-prova', madre: f.id, padre: p.id, seme }); m.h.state.cura.rugiada = 20;
  assert.throws(() => m.fa({ k: 'vivaio-prova', madre: f.id, seme: '00000000000a' }), /femmina e un maschio/); assert.throws(() => m.fa({ k: 'vivaio-prova', madre: p.id, padre: f.id, seme: '00000000000a' }), /femmina e un maschio/);
  assert.equal(prova().costo, 0); assert.equal(m.v().vassoio.semi.length, 6); assert.equal(m.h.state.cura.rugiada, 20); const primo = structuredClone(m.h.state.vivaio.vassoio);
  assert.equal(prova('00000000000b').costo, W.COSTO_VASSOIO); assert.equal(m.h.state.cura.rugiada, 8); assert.throws(() => prova('00000000000c'), /gratis/); assert.notDeepEqual(m.h.state.vivaio.vassoio, primo);
  const g = m.h.state.vivaio.vassoio.semi[2]; m.fa({ k: 'vivaio-scegli', quale: 2 }); assert.equal(m.v().vassoio, null); assert.throws(() => m.fa({ k: 'vivaio-scegli', quale: 1 }), /non c'è più/);
  const s = m.h.serraView().semi.at(-1); assert.deepEqual(s.genome, g); const c = m.fa({ k: 'serra-pianta', chiave: s.chiave, nome: 'Vasetto' }); assert.deepEqual(c.parents, [f.id, p.id]);
  m.passa(G); assert.equal(prova('00000000000d').costo, 0);
  // Il cartellino dice il vero: chi ha la parte richiesta la mostrerà davvero.
  for (const x of m.v().vassoio.semi) for (const q of x.chiede) assert.ok(q.ha.length);
});

test('vivaio: ogni cinque vicini arriva un seme raro, e aspetta se la serra è piena', () => {
  const m = mondo(); for (let i = 0; m.h.serraView().occupati < 10; i++) m.fa({ k: 'serra-metti', id: i.toString(16).padStart(10, '0'), seme: `s${i}` });
  m.h.state.vivaio.fatte = 4; const r = m.v().richieste.find((x) => x.voglie.length === 1), s = giusto(m, r); m.passa(H); const c = m.cresci(m.h.sow(s.genome, { name: 'X', parents: s.parents }));
  assert.equal(m.fa({ k: 'vivaio-mostra', n: r.n, id: c.id }).raro, true); assert.equal(m.v().rari, 1); assert.ok(!m.h.state.serra.semi.some((x) => x.genome.mutation));
  m.fa({ k: 'serra-pianta', chiave: 'messo-0000000000', nome: 'Y' }); m.passa(1000); const raro = m.h.state.serra.semi.at(-1); assert.ok(raro.genome.mutation); assert.match(raro.chiave, /^raro-/); assert.equal(m.v().rari, 0); assert.ok(MAX_GROWING >= 1);
});

test('stato rovinato o assente: si riparte puliti, e quello buono non cambia', () => {
  for (const r of [null, 7, 'x', { richieste: [{ n: 1, at: 1, voglie: ['body:99', 'niente', 7] }], vassoio: { semi: [1] }, n: -3, album: 'no' }]) { const s = W.apriVivaio(r, 'a'.repeat(12)); assert.deepEqual([s.richieste, s.vassoio, s.album, s.n], [[], null, [], 0]); }
  for (const r of [null, 7, { giochi: ['boh', 'rami', 'torre'], settimana: 'x', punti: 3, esito: {} }]) { const s = T.apriTorneo(r, 'a'.repeat(12)); assert.deepEqual([s.settimana, s.giochi, s.punti, s.esito], [null, [], {}, null]); }
  const m = mondo(); m.fa({ k: 'vivaio-prova', madre: m.sesso('femmina')[0].id, padre: m.sesso('maschio')[0].id, seme: '00000000000a' }); const copia = JSON.parse(JSON.stringify(m.h.state));
  assert.deepEqual(W.apriVivaio(copia.vivaio, 'x'), m.h.state.vivaio); assert.deepEqual(T.apriTorneo(copia.torneo, 'x'), m.h.state.torneo);
});

test('torneo: tre giochi da lunedì a domenica, mai gli stessi della settimana prima', () => {
  const m = mondo(); let prima = []; for (let i = 0; i < 30; i++) { const t = m.t(), k = t.giochi.map((g) => g.k); assert.equal(new Set(k).size, 3); assert.ok(!k.some((x) => prima.includes(x))); for (const x of k) { const g = GAMES.find((y) => y.key === x); assert.ok(!g.calm && !g.wrist); } assert.equal(new Date(`${t.settimana}T12:00`).getDay(), 1); assert.ok(t.fine > m.ora() && t.giorni <= 7); prima = k; m.passa(7 * G); }
  assert.equal(m.t().giocati, 0, 'chi non gioca non perde e non vince niente');
});

test('torneo: conta la partita migliore di ogni gioco, con un tetto, e solo per i giochi della settimana', () => {
  const m = mondo(), c = m.h.adulti()[0], [a, b] = m.t().giochi.map((g) => g.k), gioca = (gioco, punti) => m.fa({ k: 'gioco', id: c.id, gioco, punti });
  assert.deepEqual(gioca(a, normale(a)).torneo.valore, 100); assert.equal(gioca(a, Math.ceil(normale(a) / 2)).torneo.migliore, false); assert.equal(m.t().punti, 100);
  assert.equal(gioca(b, normale(b) * 9).torneo.valore, T.TETTO); assert.equal(m.t().punti, 300); const altro = GAMES.find((g) => !m.t().giochi.some((x) => x.k === g.key)).key; assert.equal(gioca(altro, 10).torneo, undefined);
});

test('torneo: la settimana finita dà un premio e una coppa, una volta sola; i vicini salgono con i giorni', () => {
  const m = mondo({ quando: new Date(2026, 5, 8, 0, 30).getTime() }), c = m.h.adulti()[0], somma = () => m.t().rivali.reduce((s, r) => s + r.punti, 0), da = somma(); m.passa(4 * G); assert.ok(somma() > da);
  for (const { k } of m.t().giochi) m.fa({ k: 'gioco', id: c.id, gioco: k, punti: normale(k) * 3 }); assert.equal(m.t().posto, 1);
  const prima = m.h.state.cura.rugiada; m.passa(4 * G); const t = m.t(); assert.deepEqual([t.esito.posto, t.esito.punti, t.esito.dai, t.esito.visto], [1, 600, T.PREMI[0], false]); assert.equal(t.coppe.oro, 1); assert.equal(m.h.state.cura.rugiada, prima + T.PREMI[0]); assert.equal(t.punti, 0);
  m.passa(1000); assert.equal(m.h.state.cura.rugiada, prima + T.PREMI[0]); m.fa({ k: 'torneo-visto' }); assert.equal(m.t().esito.visto, true);
  // Con tre partite normali si sta nel mezzo: né ultimi né primi.
  const posti = []; for (let i = 0; i < 30; i++) { m.passa(6 * G); for (const { k } of m.t().giochi) m.fa({ k: 'gioco', id: c.id, gioco: k, punti: normale(k) }); m.passa(G); if (m.t().esito.settimana) posti.push(m.t().esito.posto); } const media = posti.reduce((a, b) => a + b) / posti.length; assert.ok(media > 2.5 && media < 5, `media ${media}`);
});

test('torneo: con l\'orologio spostato indietro la settimana non si rigioca', () => {
  let now = inizio; const h = new House(vuoto(), { now: () => now }); h.tick(); const s = h.state.torneo.settimana; now -= 14 * G; h.tick(); assert.equal(h.state.torneo.settimana, s); assert.equal(T.segna(h.state.torneo, h.state.torneo.giochi[0], 100, now), null);
});
