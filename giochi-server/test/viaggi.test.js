// I viaggi: chi parte, quando torna, cosa porta; e i desideri e traguardi di ogni giorno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { House, localDay } from '../comune/house.js';
import { emptyDay } from '../comune/growth.js';
import { emptyState } from '../src/store.js';
import * as C from '../comune/cura.js';
import * as D from '../comune/desideri.js';
import * as V from '../comune/viaggi.js';
import { GAMES } from '../comune/games.js';
import { CHARACTERS, characterOf, newGenome } from '../comune/genome.js';

const ORA = 3600_000, inizio = new Date(2026, 5, 10, 9).getTime(), S1 = 'aaaaaaaaaaaa';
const sorte = (n) => n.toString(16).padStart(12, '0');
function mondo(state = emptyState(), da = inizio) {
  let t = da; const h = new House(state, { now: () => t }); h.state.devices.d ??= { id: 'd', name: 'Telefono', kind: 'telefono', player: null, days: {} };
  const d = h.state.devices.d;
  const adulto = (name, seed = name) => { const c = h.plant({ name, seed }); for (let i = 1; i <= 50; i++) c.days[localDay(t - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; h.settle(c); assert.equal(c.stage, 3); return c; };
  return { h, d, adulto, passa: (ore) => { t += ore * ORA; h.tick(); }, salta: (ore) => { t += ore * ORA; }, ora: () => t, fa: (a) => h.act(d, { at: t, ...a }, null), vista: (id) => h.view(h.get(id)) };
}

test('un viaggio: parte, non è in casa, torna da solo e lo zaino si apre una volta sola', () => {
  const { h, fa, adulto, passa, vista, ora } = mondo(), c = adulto('Leo'), g = h.state.cura.rugiada;
  const r = fa({ k: 'parti', id: c.id, meta: 'prato', sorte: S1 }); assert.equal(r.torna, ora() + V.durata(c.genome, 'prato')); assert.equal(vista(c.id).place.name, 'Prato lungo');
  for (const a of [{ k: 'cura', tipo: 'acqua' }, { k: 'gioco', gioco: 'merenda', punti: 9 }, { k: 'bagno' }, { k: 'luogo', dove: 'con-me' }, { k: 'luogo', dove: 'giardino' }]) assert.throws(() => fa({ ...a, id: c.id }), /in viaggio/);
  assert.throws(() => h.canGive(c.id, null, h.state.devices.d), /in giro/); assert.equal(h.parents('maschio').length + h.parents('femmina').length, 0, 'chi è via non fa da genitore');
  assert.throws(() => fa({ k: 'zaino', id: c.id }), /già stato aperto/); assert.throws(() => fa({ k: 'parti', id: c.id, meta: 'bosco', sorte: S1 }), /già in viaggio/);
  passa(2); assert.equal(c.place, 'giardino'); assert.equal(h.snapshot().viaggi.zaini.length, 1); assert.equal(h.snapshot().viaggi.fatti, 1);
  assert.throws(() => fa({ k: 'parti', id: c.id, meta: 'prato', sorte: S1 }), /zaino/);
  const z = fa({ k: 'zaino', id: c.id, sorte: S1 }); assert.ok(z.cose.some((x) => x.tipo === 'ricordo' && x.nuovo)); assert.match(z.storia, /Leo/); assert.ok(h.state.cura.rugiada >= g);
  assert.throws(() => fa({ k: 'zaino', id: c.id, sorte: S1 }), /già stato aperto/); assert.equal(h.snapshot().viaggi.diario.length, 1); assert.equal(Object.keys(h.state.viaggi.ricordi).length, z.cose.filter((x) => x.tipo === 'ricordo').length);
});
test('nessuno torna triste, e le ore nel giardino sono quelle giuste', () => {
  const { h, fa, adulto, passa, vista } = mondo(), c = adulto('Leo'), oggi = localDay(inizio); passa(1);
  c.bisogni = { ...C.pieni(inizio + ORA), linfa: 30, freschezza: 12, riposo: 30, allegria: 11 };
  const prima = c.days[oggi].gardenHours, ore = V.durata(c.genome, 'bosco') / ORA; fa({ k: 'parti', id: c.id, meta: 'bosco', sorte: S1 });
  passa(1); assert.equal(c.days[oggi].gardenHours, prima, 'via non conta'); passa(6); assert.ok(Math.abs(c.days[oggi].gardenHours - prima - (7 - ore)) < 1e-6, 'conta dal rientro vero');
  const b = vista(c.id).bisogni; assert.ok(b.allegria > 70 && b.linfa > 40 && b.riposo > 35, JSON.stringify(b));
});
test('chi può partire: adulti, sazi, svegli, due alla volta, e le strade si imparano viaggiando', () => {
  const { h, fa, adulto, passa } = mondo(), [a, b, c] = ['Leo', 'Rosa', 'Pia'].map((n) => adulto(n)), piccolo = h.plant({ name: 'Uno' }); let n = 1;
  const va = (x, meta = 'prato') => fa({ k: 'parti', id: x.id, meta, sorte: sorte(n++) });
  assert.throws(() => va(piccolo), /piccolo/); assert.throws(() => va(a, 'luna'), /mappa/); assert.throws(() => va(a, 'lago'), /ancora 3 viaggi/); assert.throws(() => va(a, 'constructor'), /mappa/); assert.throws(() => fa({ k: 'parti', id: a.id, meta: 'prato', sorte: 'x' }), /non valido/);
  a.bisogni = { ...C.pieni(inizio), linfa: 12 }; assert.throws(() => va(a), /fame/); a.bisogni = { ...C.pieni(inizio), riposo: 12 }; assert.throws(() => va(a), /sonno/); a.bisogni = C.pieni(inizio);
  fa({ k: 'nanna', id: a.id, si: true }); assert.throws(() => va(a), /dormendo/); fa({ k: 'nanna', id: a.id, si: false });
  va(a); va(b); assert.throws(() => va(c), /già via in due/); passa(3);
  for (const x of [a, b]) fa({ k: 'zaino', id: x.id }); assert.deepEqual(h.snapshot().viaggi.mete.map((m) => m.mancano), [0, 0, 1, 6]); va(c); passa(3); fa({ k: 'zaino', id: c.id }); va(c, 'lago'); assert.equal(c.place, 'viaggio');
});
test('chi è con il telefono parte da lì; richiamato torna subito, con poco', () => {
  const { h, d, fa, adulto, passa } = mondo(), c = adulto('Leo'); fa({ k: 'luogo', id: c.id, dove: 'con-me' }); assert.equal(c.place, d.id);
  fa({ k: 'parti', id: c.id, meta: 'bosco', sorte: S1 }); passa(1); fa({ k: 'torna', id: c.id }); assert.equal(c.place, 'giardino'); assert.throws(() => fa({ k: 'torna', id: c.id }), /non è in viaggio/);
  const z = fa({ k: 'zaino', id: c.id }); assert.deepEqual(z.cose.map((x) => x.tipo), ['rugiada']); assert.equal(h.snapshot().viaggi.fatti, 0, 'un viaggio a metà non insegna la strada');
});
test('la merenda si paga e serve; il piatto preferito serve di più, e si scopre', () => {
  const { h, fa, adulto, passa } = mondo(), c = adulto('Leo'), { piace } = C.gustiCibo(c.genome); h.state.cura.dispensa = {};
  assert.throws(() => fa({ k: 'parti', id: c.id, meta: 'prato', sorte: S1, merenda: piace }), /dispensa/); assert.equal(c.place, 'giardino');
  h.state.cura.dispensa = { [piace]: 1 }; fa({ k: 'parti', id: c.id, meta: 'prato', sorte: S1, merenda: piace }); assert.deepEqual(h.state.cura.dispensa, {}); assert.equal(c.assaggi[piace], 1); passa(3);
  const peso = (m) => V.zaino({ meta: 'prato', sorte: S1, merenda: m }, c.genome, 'Leo', {}).cose.reduce((s, x) => s + (x.n || 1), 0); assert.ok(peso(2) >= peso(1) && peso(1) >= peso(0));
});
test('lo zaino è deciso alla partenza; mille viaggi: tutto ha senso, e la mensola si completa', () => {
  const avuti = {}, visti = new Set(), caratteri = new Set(); let semi = 0;
  for (let i = 0; i < 1000; i++) {
    const g = newGenome(`v${i}`), meta = Object.keys(V.METE)[i % 4], x = { meta, sorte: sorte(i), merenda: [0, 1, 2][i % 3] }, z = V.zaino(x, g, 'Leo', avuti); caratteri.add(characterOf(g));
    assert.deepEqual(V.zaino(x, g, 'Leo', avuti), z); assert.ok(z.cose.length && z.cose.length <= 9);
    for (const y of z.cose) { assert.ok(y.n >= 0 && y.n < 60); if (y.tipo === 'ricordo') { assert.equal(V.RICORDI[y.cosa].meta, meta); assert.equal(y.nuovo, !avuti[y.cosa]); visti.add(y.cosa); } if (y.tipo === 'semi' || y.tipo === 'cibo') assert.ok(C.CIBI[y.cosa]); if (y.tipo === 'germoglio') semi++; }
    for (const y of z.cose) if (y.tipo === 'ricordo') avuti[y.cosa] = true;
    assert.doesNotMatch(z.storia, /undefined|null|[{}]| a (i|gli|le|il|la) |\.\./); assert.ok(z.storia.length > 60 && z.storia.length < 560, `${z.storia.length}`);
  }
  assert.equal(visti.size, Object.keys(V.RICORDI).length); assert.equal(caratteri.size, CHARACTERS.length); assert.ok(semi > 30 && semi < 160, `semi: ${semi}`);
});
test('un seme di Germoglio nello zaino va nella serra e si pianta; con la serra piena aspetta', () => {
  const { h, fa, adulto, passa } = mondo(), c = adulto('Leo'); let i = 0; while (!V.zaino({ meta: 'prato', sorte: sorte(i) }, c.genome, 'Leo', {}).cose.some((x) => x.tipo === 'germoglio')) i++;
  fa({ k: 'parti', id: c.id, meta: 'prato', sorte: sorte(i) }); passa(2); const suoi = h.state.serra.semi.length; for (let n = 0; n < 10; n++) fa({ k: 'serra-metti', id: n.toString(16).padStart(10, '0'), seme: `x${n}` });
  assert.throws(() => fa({ k: 'zaino', id: c.id }), /serra è piena/); assert.equal(h.state.viaggi.zaini.length, 1); h.state.serra.semi = h.state.serra.semi.slice(0, suoi);
  const z = fa({ k: 'zaino', id: c.id }), seme = z.cose.find((x) => x.tipo === 'germoglio'); const nuovo = fa({ k: 'serra-pianta', chiave: seme.cosa, nome: 'Trovatello' }); assert.equal(nuovo.name, 'Trovatello'); assert.equal(nuovo.stage, 0);
});
test('fuori casa: il server rivive il viaggio, trova le stesse cose, e rimandarlo non raddoppia', () => {
  const base = mondo(), c = base.adulto('Leo'); base.h.snapshot();
  const copia = () => mondo(structuredClone(base.h.state)), tel = copia(), srv = copia(), azioni = []; let n = 0;
  const fa = (a) => { const r = tel.fa(a); azioni.push({ ...a, n: ++n, at: tel.ora() }); return r; };
  fa({ k: 'parti', id: c.id, meta: 'bosco', sorte: S1 }); tel.passa(5); const z = fa({ k: 'zaino', id: c.id, sorte: S1 }); tel.passa(1); fa({ k: 'gioco', id: c.id, gioco: 'merenda', punti: 100 });
  srv.passa(9); assert.deepEqual(srv.h.replay(srv.d, azioni), []); assert.deepEqual(srv.h.replay(srv.d, azioni), []);
  for (const k of ['ricordi', 'fatti', 'zaini', 'via']) assert.deepEqual(srv.h.state.viaggi[k], tel.h.state.viaggi[k], k); assert.equal(srv.h.state.viaggi.diario[0].storia, z.storia); assert.equal(srv.h.state.cura.rugiada, tel.h.state.cura.rugiada);
});
test('uno scambio già deciso richiama chi è via; lo zaino di chi è partito resta', () => {
  const { h, fa, adulto, passa } = mondo(), c = adulto('Leo'), b = adulto('Rosa'); fa({ k: 'parti', id: c.id, meta: 'bosco', sorte: S1 }); fa({ k: 'dona', id: c.id, a: 'Zoe', tx: 'a'.repeat(32) }); assert.deepEqual(h.state.viaggi.via, {});
  fa({ k: 'parti', id: b.id, meta: 'prato', sorte: S1 }); passa(3); fa({ k: 'dona', id: b.id, a: 'Zoe', tx: 'b'.repeat(32) }); assert.equal(h.snapshot().viaggi.zaini[0].nome, 'Rosa'); assert.ok(fa({ k: 'zaino', id: b.id }).cose.length);
});
test('un file toccato a mano non rompe niente e nessuno resta per strada', () => {
  const m = mondo(), c = m.adulto('Leo'), s = m.h.state; c.place = 'viaggio';
  s.viaggi = { fatti: { prato: -3, luna: 9, bosco: 'x' }, via: { zzz: { meta: 'prato', sorte: S1, da: 1, a: 2 }, [c.id]: { meta: 'luna' } }, zaini: [null, { id: c.id, meta: 'prato' }, 7], ricordi: { piuma: { at: 'x' }, drago: { at: 1 } }, diario: 'no' };
  s.desideri = { giorni: { oggi: [], '2026-06-10': [null, { id: c.id, tipo: 'viaggio', cosa: 'luna' }, { id: c.id, tipo: 'constructor', cosa: '' }] }, conti: { esauditi: 'tanti' }, premi: { adulti: 99, x: 1 } };
  const h = new House(structuredClone(s), { now: () => inizio }); assert.equal(h.get(c.id).place, 'giardino'); assert.deepEqual(h.state.viaggi, { fatti: {}, via: {}, zaini: [], ricordi: {}, diario: [] }); assert.deepEqual(h.state.desideri.premi, { adulti: 4 }); h.snapshot();
});

test('desideri: tre al giorno, da Germogli e tipi diversi, uguali per tutti e nuovi domani', () => {
  const { h, adulto, passa } = mondo(); for (const n of ['Leo', 'Rosa', 'Pia', 'Uno', 'Due']) adulto(n); passa(24); const oggi = h.snapshot().desideri.oggi;
  assert.equal(oggi.length, 3); assert.equal(new Set(oggi.map((x) => x.id)).size, 3); assert.equal(new Set(oggi.map((x) => x.tipo)).size, 3); for (const x of oggi) assert.ok(x.testo && x.dai && !/undefined/.test(x.testo));
  const altra = mondo(structuredClone({ ...h.state, desideri: undefined }), inizio + 24 * ORA); assert.deepEqual(altra.h.snapshot().desideri.oggi, oggi, 'telefono e server sentono le stesse richieste');
  passa(24); assert.notDeepEqual(h.snapshot().desideri.oggi, oggi); assert.equal(h.state.cura.rugiada, 15, 'saltare un giorno non toglie niente');
});
test('esaudire: ogni tipo si può fare davvero, paga una volta sola, e tutti e tre insieme danno di più', () => {
  for (const tipo of D.TIPI_DESIDERI) {
    const m = mondo(), { h, fa, adulto } = m, c = adulto('Leo'), cosa = { cibo: 'carota', gioco: 'zen', punti: 'merenda', tisana: 'menta', viaggio: 'prato' }[tipo] ?? '', oggi = localDay(inizio);
    h.state.desideri.giorni[oggi] = [{ id: c.id, tipo, cosa, fatti: 0 }]; h.state.cura.rugiada = 100; h.state.cura.dispensa = { carota: 9 }; h.state.cura.orto = Array.from({ length: 6 }, () => ({ seme: 'carota', at: inizio - 9 * ORA })); c.bisogni = { ...C.pieni(inizio), linfa: 50, riposo: 50 };
    const { testo, n } = h.snapshot().desideri.oggi[0]; assert.ok(testo);
    const gesti = { cibo: { k: 'cibo', cibo: 'carota' }, gioco: { k: 'gioco', gioco: 'zen', punti: 0 }, punti: { k: 'gioco', gioco: 'merenda', punti: 500 }, carezza: { k: 'cura', tipo: 'carezza' }, acqua: { k: 'cura', tipo: 'acqua' }, bagno: { k: 'bagno' }, nanna: { k: 'nanna', si: true }, tisana: { k: 'tisana', tisana: 'menta' }, viaggio: { k: 'parti', meta: 'prato', sorte: S1 } };
    if (tipo === 'punti') { fa({ k: 'gioco', id: c.id, gioco: 'merenda', punti: 3 }); assert.equal(h.snapshot().desideri.oggi[0].fatto, false); }
    for (let i = 0; i < n; i++) { assert.equal(h.snapshot().desideri.oggi[0].fatto, false); fa(tipo === 'raccolto' ? { k: 'raccogli', posto: i } : { ...gesti[tipo], id: c.id }); }
    assert.equal(h.snapshot().desideri.oggi[0].fatto, true, tipo); assert.equal(h.state.desideri.conti.esauditi, 1); if (tipo === 'carezza') { const g = h.state.cura.rugiada; fa({ ...gesti.carezza, id: c.id }); assert.equal(h.state.cura.rugiada, g); }
  }
  const { h, fa, adulto } = mondo(), l = ['Leo', 'Rosa', 'Pia'].map((n) => adulto(n)); h.state.desideri.giorni[localDay(inizio)] = l.map((c) => ({ id: c.id, tipo: 'bagno', cosa: '', fatti: 0 })); for (const c of l) fa({ k: 'bagno', id: c.id }); assert.equal(h.state.cura.rugiada, 15 + 24 + 10);
});
test('un desiderio esaudito ieri fuori casa vale per ieri', () => {
  const base = mondo(), c = base.adulto('Leo'); base.h.state.desideri.giorni[localDay(inizio)] = [{ id: c.id, tipo: 'bagno', cosa: '', fatti: 0 }];
  const srv = mondo(structuredClone(base.h.state)); srv.passa(24); srv.h.snapshot(); const g = srv.h.state.cura.rugiada; srv.h.replay(srv.d, [{ k: 'bagno', id: c.id, n: 1, at: inizio + ORA }]); assert.equal(srv.h.state.cura.rugiada, g + 8);
});
test('mille giorni di desideri: sempre possibili, mai due uguali, e un piccolo non chiede di partire', () => {
  const { h } = mondo(), piccolo = h.plant({ name: 'Uno' }), visti = new Set(); assert.deepEqual(h.snapshot().desideri.oggi, [], 'un seme non chiede niente');
  piccolo.stage = 1; for (let i = 0; i < 1000; i++) { const x = D.lista({ giorni: {} }, `g${i}`, 'sale', [piccolo], h.state)[0]; visti.add(x.tipo); assert.ok(D.mostra(x).testo); } assert.ok(!visti.has('viaggio')); assert.equal(visti.size, D.TIPI_DESIDERI.length - 1);
});
test('traguardi: si contano da soli e il premio si ritira una volta', () => {
  const { h, fa, adulto } = mondo(); const di = (k) => h.snapshot().desideri.traguardi.find((x) => x.k === k);
  for (const x of h.snapshot().desideri.traguardi) { assert.ok(x.nome && x.testo && x.su > 0 && x.livelli === 4); const l = D.TRAGUARDI[x.k].livelli; assert.ok(l.every((n, i) => !i || n > l[i - 1]), x.k); }
  assert.throws(() => fa({ k: 'premio', quale: 'adulti', livello: 1 }), /Non ci sei/); adulto('Leo'); assert.equal(di('adulti').pronto, true); assert.deepEqual(fa({ k: 'premio', quale: 'adulti', livello: 1 }), { dai: 10 }); assert.equal(h.state.cura.rugiada, 25);
  assert.throws(() => fa({ k: 'premio', quale: 'adulti', livello: 1 }), /già ritirato/); assert.throws(() => fa({ k: 'premio', quale: 'toString', livello: 1 }), /sconosciuto/); assert.deepEqual([di('adulti').livello, di('adulti').su, di('adulti').pronto], [1, 5, false]);
  for (const g of GAMES.slice(0, 3)) h.state.records[g.key] = { points: 1, at: 1 }; assert.equal(di('record').pronto, true); assert.equal(di('passi').pronto, true, 'i passi fatti insieme contano già');
});
