// Gli scambi: la busta, il giardino di chi dona e di chi riceve, il tocco tra due telefoni e il postino.
import test from 'node:test';
import assert from 'node:assert/strict';
import { House, localDay } from '../comune/house.js';
import { makeEnvelope, openEnvelope, ownerOf } from '../comune/busta.js';
import { accept, answerWith, checkRoom, deedsOf, meet, openTouch, sheetOf } from '../comune/scambi.js';
import { drawGermoglio } from '../comune/draw.js';
import { emptyDay } from '../comune/growth.js';
import { daFirmare, LIMITS, Postino, cleanCode } from '../postino/postino.js';

const NOW = new Date(2026, 11, 22, 18).getTime(), DAY = 864e5;
/** Un giardino senza server, con il suo giardiniere. */
function garden(nick) {
  const h = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, lastTick: NOW }, { now: () => h.t ?? NOW });
  h.t = NOW; h.io = h.state.devices.io;
  h.nameGardener(h.io, nick);
  h.does = (a) => h.act(h.io, { at: h.t, ...a }, h.io.player);
  return h;
}
function grown(h, name, days = 50, seed = name) {
  const c = h.plant({ name, seed, by: 'io' });
  c.plantedAt = NOW - days * DAY;
  for (let i = 1; i <= days; i++) c.days[localDay(NOW - i * DAY)] = { ...emptyDay(), usual: 5000, steps: 6000.4, acqua: 2, carezza: 3, games: 2, gardenHours: 12.3456 };
  h.settle(c);
  return c;
}
const wire = (x) => JSON.parse(JSON.stringify(x));
const TX = 'ab'.repeat(16);

test('la busta porta tutta la storia, e di là il disegno è identico', () => {
  const ada = garden('Ada'), leo = garden('Leo'), c = grown(ada, 'Pino');
  assert.equal(c.stage, 3);
  const before = ada.view(c), e = wire(makeEnvelope(ada, c.id));
  assert.ok(JSON.stringify(e).length < 12_000, `la busta pesa ${JSON.stringify(e).length}`);
  leo.does({ k: 'ricevi', id: c.id, busta: e, da: 'Ada', tx: TX });
  ada.does({ k: 'dona', id: c.id, a: 'Leo', tx: TX });
  const after = leo.view(leo.get(c.id));
  for (const k of ['id', 'name', 'stage', 'kind', 'points', 'look', 'plantedAt', 'sex']) assert.deepEqual(after[k], before[k], k);
  assert.deepEqual([after.by, after.owner, after.origin.from], ['Ada', 'Leo', 'Ada'], 'chi l\'ha creato resta scritto');
  assert.equal(drawGermoglio(after.genome, { stage: 3, axes: after.form.axes }).replace(/g\d+/g, ''), drawGermoglio(before.genome, { stage: 3, axes: before.form.axes }).replace(/g\d+/g, ''));
  assert.deepEqual(after.phases.map((p) => p.at), before.phases.map((p) => p.at), 'le foto delle fasi');
});

test('chi dona non ce l\'ha più, ma nell\'Erbario resta con il nome di chi lo ha', () => {
  const ada = garden('Ada'), c = grown(ada, 'Rosa');
  ada.play(c.id, 'lucciole', 12, 'io');
  ada.does({ k: 'dona', id: c.id, a: 'Leo <b>', tx: TX });
  ada.does({ k: 'dona', id: c.id, a: 'Leo', tx: TX }); // ripetuta: niente cambia
  const s = ada.snapshot();
  assert.equal(s.creatures.length, 0);
  assert.deepEqual([s.donated.length, s.donated[0].name, s.donated[0].given.to, s.donated[0].given.swap], [1, 'Rosa', 'Leo b', false]);
  assert.equal(s.records.lucciole.who, 'Rosa', 'il record ricorda chi l\'ha fatto');
  assert.ok(Object.values(ada.collection().found).some((f) => f.by === 'Rosa'), 'anche la Collezione');
  assert.throws(() => ada.care(c.id, 'acqua'), /non esiste/);
});

test('andata e ritorno: torna a casa e la pagina "donato" sparisce', () => {
  const ada = garden('Ada'), leo = garden('Leo'), c = grown(ada, 'Pino'), days = Object.keys(c.days).length;
  leo.does({ k: 'ricevi', id: c.id, busta: wire(makeEnvelope(ada, c.id)), da: 'Ada', tx: TX }); ada.does({ k: 'dona', id: c.id, a: 'Leo', tx: TX });
  leo.care(c.id, 'acqua');
  const tx = 'cd'.repeat(16);
  ada.does({ k: 'ricevi', id: c.id, busta: wire(makeEnvelope(leo, c.id)), da: 'Leo', tx }); leo.does({ k: 'dona', id: c.id, a: 'Ada', tx });
  assert.deepEqual([ada.snapshot().creatures.length, ada.snapshot().donated.length, leo.snapshot().creatures.length, leo.snapshot().donated.length], [1, 0, 0, 1]);
  assert.equal(ada.view(ada.get(c.id)).by, 'Ada');
  assert.ok(Object.keys(ada.get(c.id).days).length >= days);
});

test('due giardinieri della stessa casa: cambia il padrone, in qualunque ordine arrivino le notizie', () => {
  for (const order of [[0, 1], [1, 0]]) {
    const h = new House({ version: 2, devices: { a: { id: 'a', days: {}, player: 'ada' }, l: { id: 'l', days: {}, player: 'leo' } }, players: { ada: { id: 'ada', nick: 'Ada' }, leo: { id: 'leo', nick: 'Leo' } }, people: {}, creatures: {}, lastTick: NOW }, { now: () => NOW });
    const c = h.plant({ name: 'Pino', by: 'ada' }), busta = wire(makeEnvelope(h, c.id));
    const news = [() => h.replay(h.state.devices.a, [{ n: 1, at: NOW, k: 'dona', id: c.id, a: 'Leo', tx: TX }]), () => h.replay(h.state.devices.l, [{ n: 1, at: NOW, k: 'ricevi', id: c.id, busta, da: 'Ada', tx: TX }])];
    for (const i of order) assert.deepEqual(news[i](), []);
    assert.deepEqual([h.list().length, ownerOf(h.get(c.id)), h.get(c.id).by, h.snapshot().donated.length], [1, 'leo', 'ada', 0]);
    assert.throws(() => h.canGive(c.id, 'ada', h.state.devices.a), /di Leo/);
    assert.equal(h.replay(h.state.devices.a, [{ n: 2, at: NOW, k: 'dona', id: c.id, a: 'Zoe', tx: 'ef'.repeat(16) }]).length, 1, 'non si dona quello degli altri');
  }
});

test('una busta rovinata o furba non entra', () => {
  const ada = garden('Ada'), c = grown(ada, 'Pino'), good = wire(makeEnvelope(ada, c.id));
  const change = (run) => { const e = wire(good); run(e); return e; };
  for (const [what, run] of Object.entries({
    versione: (e) => { e.v = 2; }, id: (e) => { e.id = '"><img src=x>'; }, seme: (e) => { e.genome.seed = '<script>'; }, gene: (e) => { e.genome.genes.body = [1.5, 0]; },
    'gene mancante': (e) => { delete e.genome.nature.genes.tail; }, tratto: (e) => { e.genome.traits.hue = 7; }, mutazione: (e) => { e.genome.mutation = 'inventata'; },
    giorno: (e) => { e.days['oggi'] = []; }, valore: (e) => { e.days[Object.keys(e.days)[0]][3] = 1e99; }, data: (e) => { e.plantedAt = 9e15; }, passato: (e) => { e.plantedAt = 5; }, niente: (e) => { delete e.genome; },
  })) assert.throws(() => openEnvelope(change(run), NOW), { name: 'Error', message: /non si può leggere/ }, what);
  for (const no of [null, 5, 'x', [], {}]) assert.throws(() => openEnvelope(no), /non si può leggere/);
  assert.equal(openEnvelope(change((e) => { e.plantedAt = NOW + 9 * DAY; }), NOW).plantedAt, NOW, 'un orologio avanti non fa perdere il Germoglio');
  // Quello che si può ricalcolare si ricalcola.
  const fake = openEnvelope(change((e) => { e.days = {}; e.name = '<b>Pino</b>'; e.form = { name: '<img>' }; e.look = 'x'; }), NOW);
  assert.deepEqual([fake.stage, fake.form, fake.name, fake.look], [0, null, 'bPino/b', 'normale'], 'senza giorni vissuti è un seme');
});

/** Un telefono finto: un giardino e il suo foglio. */
let n = 0;
const sid = () => (++n).toString(16).padStart(16, '0');
const phone = (h, o) => ({ h, s: openTouch({ sid: sid(), nick: h.state.players.io.nick, ...o }) });
/** Un tocco: i fogli si incrociano. cut: il secondo telefono non sa di averlo consegnato, come se si fossero staccati. */
function tap(a, b, cut = false) {
  const [fa, fb] = [wire(sheetOf(a.s)), wire(sheetOf(b.s))], out = [];
  for (const [p, sheet, skip] of [[a, fb, false], [b, fa, cut]]) {
    if (skip) continue;
    const was = p.s.fatto, step = meet(p.s, sheet);
    if (step === 'fatto' && !was) for (const d of deedsOf(p.s)) p.h.does(d);
    out.push(step);
  }
  return out;
}
const names = (h) => h.list().map((c) => c.name).join();

test('un dono: un tocco solo, e se si interrompe si ripete senza doppioni', () => {
  const ada = garden('Ada'), leo = garden('Leo'), c = grown(ada, 'Pino');
  const a = phone(ada, { ruolo: 'offre', tipo: 'dono', busta: makeEnvelope(ada, c.id) }), l = phone(leo, { ruolo: 'riceve' });
  assert.deepEqual(tap(a, l, true), ['fatto']);
  assert.deepEqual([names(ada), names(leo)], ['', ''], 'per ora è solo partito');
  // Un terzo telefono non può prendersi quello promesso a Leo.
  const zoe = phone(garden('Zoe'), { ruolo: 'riceve' });
  assert.throws(() => meet(zoe.s, wire(sheetOf(a.s))), /già finito/);
  assert.throws(() => meet(a.s, wire(sheetOf(zoe.s))), /già finito/);
  assert.deepEqual(tap(a, l), ['fatto', 'fatto']); assert.deepEqual(tap(a, l), ['fatto', 'fatto']);
  assert.deepEqual([names(ada), names(leo), ada.snapshot().donated.length], ['', 'Pino', 1]);
  assert.equal(ada.snapshot().donated[0].given.to, 'Leo');
});

test('uno scambio: si propone, si risponde, si accetta', () => {
  const ada = garden('Ada'), leo = garden('Leo'), pino = grown(ada, 'Pino'), rosa = grown(leo, 'Rosa'), viola = grown(leo, 'Viola');
  const a = phone(ada, { ruolo: 'offre', tipo: 'scambio', busta: makeEnvelope(ada, pino.id) }), l = phone(leo, { ruolo: 'riceve' });
  assert.deepEqual(tap(a, l), ['aspetta', 'scegli']);
  answerWith(l.s, makeEnvelope(leo, rosa.id), sid());
  assert.deepEqual(tap(a, l), ['guarda', 'aspetta']);
  accept(a.s);
  // Leo ci ripensa: il sì di Ada valeva per Rosa, non per Viola.
  answerWith(l.s, makeEnvelope(leo, viola.id), sid());
  assert.deepEqual(tap(a, l), ['guarda', 'aspetta']);
  assert.deepEqual([names(ada), names(leo)], ['Pino', 'Rosa,Viola']);
  accept(a.s);
  assert.deepEqual(tap(a, l, true), ['fatto']); assert.deepEqual(tap(a, l), ['fatto', 'fatto']);
  assert.deepEqual([names(ada), names(leo)], ['Viola', 'Rosa,Pino']);
  assert.ok(leo.snapshot().donated[0].given.swap);
});

test('tocchi sbagliati: due che offrono, versione diversa, giardino pieno', () => {
  const ada = garden('Ada'), leo = garden('Leo'), seme = ada.plant({ name: 'Seme', by: 'io' });
  const offre = () => phone(ada, { ruolo: 'offre', tipo: 'dono', busta: makeEnvelope(ada, seme.id) });
  assert.throws(() => meet(offre().s, wire(sheetOf(offre().s))), /tocca Ricevi/);
  assert.throws(() => meet(phone(leo, { ruolo: 'riceve' }).s, wire(sheetOf(phone(ada, { ruolo: 'riceve' }).s))), /scegli un Germoglio/);
  for (const no of [null, {}, { v: 2 }, { ...wire(sheetOf(phone(leo, { ruolo: 'riceve' }).s)), impronta: 'altra' }]) assert.throws(() => meet(offre().s, no), /versioni diverse/);
  const a = offre(), l = phone(leo, { ruolo: 'riceve', pieno: true });
  assert.throws(() => tap(a, l), /solo un adulto/); assert.throws(() => meet(l.s, wire(sheetOf(a.s))), /solo un adulto/);
  assert.equal(a.s.fatto, null);
  const full = [{ id: 'x', stage: 0 }, { id: 'y', stage: 1 }, { id: 'z', stage: 2 }];
  assert.throws(() => checkRoom(full, 3, { stage: 0 }), /diventi adulto/);
  checkRoom(full, 3, { stage: 0 }, 'x'); checkRoom(full, 3, { stage: 3 });
});

// ---------- il postino ----------
function office() {
  const kept = new Map(), o = { t: NOW, kept };
  const post = new Postino({ get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); }, delete: async (k) => { kept.delete(k); } }, () => o.t);
  o.join = async (nick) => { const id = await post.ask({ azione: 'iscrivi', nick }); return Object.assign((azione, more = {}) => post.ask(wire({ ...id, azione, ...more })), id); };
  o.post = post;
  return o;
}
async function friends(o) { const ada = await o.join('Ada'), leo = await o.join('Leo'); await ada('amicizia', { con: `${leo.codice.slice(0, 4)}-${leo.codice.slice(4)}`.toLowerCase(), si: true }); await leo('amicizia', { con: ada.codice, si: true }); return [ada, leo]; }

test('postino: un suggerimento si lascia senza dire chi si è', async () => {
  const o = office(), manda = (x) => o.post.ask(wire({ azione: 'suggerimento', ...x }));
  await assert.rejects(manda({ testo: '  ah ' }), /qualche parola/); await assert.rejects(manda({}), /qualche parola/);
  assert.deepEqual(await manda({ testo: ' Vorrei\nun gatto\u0007 ', versione: '0.12.1 16', schermo: 'telefono', codice: 'ABCD2345', nick: 'Ada' }), { preso: true });
  assert.match(o.kept.get('suggerimenti')[0].id, /^[0-9a-f]{16}$/); assert.deepEqual(o.kept.get('suggerimenti').map(({ id, ...s }) => s), [{ at: NOW, testo: 'Vorrei\nun gatto', versione: '0.12.1 16', schermo: 'telefono' }]);
  await manda({ testo: 'x'.repeat(5000), versione: '<b>', schermo: 'frigo' }); const [, s] = o.kept.get('suggerimenti'); assert.deepEqual([s.testo.length, s.versione, s.schermo], [600, '', '']);
  for (let i = 0; i < 205; i++) await manda({ testo: `idea numero ${i}` }); assert.equal(o.kept.get('suggerimenti').length, 200); assert.equal(o.kept.get('suggerimenti').at(-1).testo, 'idea numero 204');
});
test('postino: i suggerimenti li legge solo chi ha la chiave gemella', async () => {
  const { publicKey, privateKey } = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']), b64 = (b) => Buffer.from(b).toString('base64');
  const firma = async (at, k = privateKey) => ({ azione: 'leggi-suggerimenti', at, firma: b64(await crypto.subtle.sign('Ed25519', k, daFirmare(at))) });
  const o = office(), chiuso = new Postino({ get: async (k) => o.kept.get(k), put: async () => {}, delete: async () => {} }, () => NOW); await o.post.ask({ azione: 'suggerimento', testo: 'Un laghetto' });
  await assert.rejects(chiuso.ask(await firma(NOW)), { status: 403 }, 'senza chiave pubblica nessuno legge'); o.post.lettore = b64(await crypto.subtle.exportKey('raw', publicKey));
  assert.equal((await o.post.ask(await firma(NOW))).suggerimenti[0].testo, 'Un laghetto');
  const altra = (await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])).privateKey;
  for (const no of [await firma(NOW, altra), await firma(NOW - 6 * 60_000), { ...await firma(NOW), at: NOW + 1 }, { azione: 'leggi-suggerimenti' }, { azione: 'leggi-suggerimenti', at: NOW, firma: '%%' }]) await assert.rejects(o.post.ask(no), { status: 403 });
});
test('postino: codici amico, amicizia solo se la vogliono tutti e due', async () => {
  const o = office(), ada = await o.join('Ada'), leo = await o.join('Leo');
  assert.match(ada.codice, /^[2-9A-HJKMNP-Z]{8}$/); assert.equal(cleanCode(' abcd-2345 '), 'ABCD2345');
  assert.ok(!JSON.stringify([...o.kept]).includes(ada.segreto), 'il segreto non si conserva');
  await assert.rejects(o.post.ask({ azione: 'stato', codice: ada.codice, segreto: leo.segreto }), { status: 401 });
  await assert.rejects(ada('amicizia', { con: 'ZZZZ2222', si: true }), { status: 404 });
  await assert.rejects(ada('amicizia', { con: ada.codice, si: true }), /tuo codice/);
  assert.equal((await ada('amicizia', { con: leo.codice, si: true })).amici[0].stato, 'chiesta');
  assert.deepEqual((await leo('stato')).amici, [{ codice: ada.codice, stato: 'ricevuta', nick: 'Ada' }]);
  assert.equal((await leo('amicizia', { con: ada.codice, si: true })).amici[0].stato, 'amici');
  assert.equal((await ada('nick', { nick: 'Adele' })).nick, 'Adele');
  assert.deepEqual([(await leo('amicizia', { con: ada.codice, si: false })).amici, (await ada('stato')).amici], [[], []]);
  for (const no of [null, {}, { azione: '__proto__', ...ada }]) await assert.rejects(o.post.ask(no));
  await assert.rejects(ada('constructor'), /sconosciuta/);
});

test('postino: dono e scambio, tutto o niente, e alla fine non resta niente', async () => {
  const o = office(), [ada, leo] = await friends(o), A = garden('Ada'), L = garden('Leo');
  const pino = makeEnvelope(A, grown(A, 'Pino').id), rosa = makeEnvelope(L, grown(L, 'Rosa').id), id = 'a'.repeat(32), id2 = 'b'.repeat(32);
  const zoe = await o.join('Zoe');
  await assert.rejects(zoe('proponi', { id, a: ada.codice, tipo: 'dono', busta: pino }), /essere amici/);
  await ada('proponi', { id, a: leo.codice, tipo: 'dono', busta: pino }); await ada('proponi', { id, a: leo.codice, tipo: 'dono', busta: pino });
  await assert.rejects(ada('proponi', { id: id2, a: leo.codice, tipo: 'dono', busta: pino }), /già in una proposta/);
  await assert.rejects(ada('accetta', { id }), { status: 409 }, 'chi dona non può accettare da solo');
  await assert.rejects(zoe('accetta', { id }), { status: 404 });
  assert.equal((await leo('stato')).proposte[0].con, 'Ada');
  assert.equal((await leo('accetta', { id })).proposte[0].stato, 'fatta');
  await assert.rejects(ada('annulla', { id }), /già fatto/);
  await leo('visto', { id }); assert.equal((await ada('stato')).proposte[0].stato, 'fatta', 'Ada lo saprà anche tra un mese');
  await ada('visto', { id });
  assert.ok(![...o.kept.keys()].some((k) => k.startsWith('p:')), 'finito lo scambio il Germoglio non resta dal postino');

  await ada('proponi', { id: id2, a: leo.codice, tipo: 'scambio', busta: pino });
  await assert.rejects(leo('accetta', { id: id2 }), { status: 409 });
  await leo('rispondi', { id: id2, busta: rosa });
  await assert.rejects(ada('accetta', { id: id2, vista: 'altro' }), /cambiata/);
  assert.deepEqual((await ada('accetta', { id: id2, vista: rosa.id })).proposte.map((p) => [p.stato, p.risposta.name]), [['fatta', 'Rosa']]);
  await assert.rejects(leo('rispondi', { id: id2, busta: rosa }), { status: 409 });
});

test('postino: chi annulla libera il Germoglio, le proposte dimenticate scadono, le buste finte si rifiutano', async () => {
  const o = office(), [ada, leo] = await friends(o), A = garden('Ada'), busta = makeEnvelope(A, grown(A, 'Pino').id), id = 'c'.repeat(32);
  await assert.rejects(ada('proponi', { id, a: leo.codice, tipo: 'dono', busta: { ...busta, genome: null } }), /non si può leggere/);
  await ada('proponi', { id, a: leo.codice, tipo: 'dono', busta });
  assert.deepEqual((await leo('annulla', { id })).proposte, []);
  assert.deepEqual((await ada('stato')).proposte.map((p) => [p.stato, p.offerta]), [['annullata', { id: busta.id, name: 'Pino' }]]);
  await ada('visto', { id });
  await ada('proponi', { id, a: leo.codice, tipo: 'dono', busta });
  o.t += LIMITS.scade + 1;
  assert.equal((await leo('stato')).proposte[0].stato, 'annullata'); await assert.rejects(leo('accetta', { id }), { status: 409 });
});

test('postino: due che accettano e annullano nello stesso istante non si pestano i piedi', async () => {
  for (let i = 0; i < 20; i++) {
    const o = office(), [ada, leo] = await friends(o), A = garden('Ada'), busta = makeEnvelope(A, grown(A, 'Pino').id), id = 'd'.repeat(32);
    await ada('proponi', { id, a: leo.codice, tipo: 'dono', busta });
    const results = await Promise.allSettled(i % 2 ? [ada('annulla', { id }), leo('accetta', { id })] : [leo('accetta', { id }), ada('annulla', { id })]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  }
});

test('postino: la stanza è solo per due, ognuno vede il foglio dell\'altro, e quello che è fatto non si annulla', async () => {
  let t = 1e12; const kept = new Map(), p = new Postino({ get: (k) => structuredClone(kept.get(k)), put: (k, v) => { kept.set(k, structuredClone(v)); }, delete: (k) => { kept.delete(k); } }, () => t), ask = (b) => p.ask({ azione: 'stanza', ...b }), no = (b, status) => assert.rejects(ask(b), (e) => e.status === status);
  const a = await ask({}); assert.match(a.codice, /^[2-9A-HJKMNP-Z]{6}$/); assert.deepEqual(await ask({ ...a, foglio: 'A1' }), { altro: false, n: 0, fatto: false });
  await no({ codice: a.codice, chiave: 'indovinata' }, 403); await no({ codice: a.codice, chiave: 7 }, 403); await no({ codice: 'XXXXXX' }, 404);
  const b = await ask({ codice: `${a.codice.slice(0, 3)}-${a.codice.slice(3)}`.toLowerCase() }); await no({ codice: a.codice }, 409);
  assert.deepEqual(await ask({ ...b, foglio: 'B1', visto: 0 }), { altro: true, n: 1, fatto: false, foglio: 'A1' }); assert.equal((await ask({ ...b, visto: 1 })).foglio, undefined, 'solo le novità');
  assert.equal((await ask({ ...a, foglio: 'A2', visto: 0, fatto: true })).fatto, false, 'non si conferma quello che non si è visto'); assert.equal((await ask({ ...b, visto: 0 })).foglio, 'A1');
  assert.equal((await ask({ ...a, foglio: 'A2', visto: 1, fatto: true })).fatto, true); await no({ ...b, esci: true }, 409); assert.equal((await ask({ ...b, foglio: 'B9', visto: 1 })).foglio, 'A2');
  assert.equal((await ask({ ...a, visto: 1 })).n, 1, 'dopo il sì dell\'altro il foglio non cambia più'); t += 50 * 864e5; assert.equal((await ask({ ...b, foglio: 'B2', visto: 2, fatto: true })).fatto, true); assert.equal((await ask({ ...b, foglio: 'B2', visto: 2, fatto: true })).fatto, true, 'ripetere non cambia niente');
  await no({ ...a, foglio: 'x'.repeat(130_000) }, 413).catch(() => {}); t += 20 * 864e5; await ask({}); assert.equal([...kept.keys()].filter((k) => k.startsWith('i:')).length, 1, 'le vecchie spariscono da sole');
  const c = await ask({}); await no({ ...c, foglio: 'x'.repeat(130_000) }, 413); assert.deepEqual(await ask({ ...c, esci: true }), { chiusa: true }); await no(c, 404);
});
