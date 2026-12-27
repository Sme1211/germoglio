// Il compleanno di chi gioca: chi lo cambia, chi lo vede, e il seme che porta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compie, compleannoDa } from '../comune/compleanno.js';
import { House } from '../comune/house.js';
import { Garden } from '../src/garden.js';
import { emptyState } from '../src/store.js';
import { createApp } from '../src/server.js';
import { makeEnvelope } from '../comune/busta.js';

const D = (y, m, d, h = 10) => new Date(y, m - 1, d, h).getTime();

test('giorno e mese, anche il 29 febbraio; l\'anno che mandava l\'app di prima si butta', () => {
  assert.deepEqual(compleannoDa({ g: 3, m: 5, a: 1998 }), { g: 3, m: 5 }); assert.deepEqual(compleannoDa({ g: '29', m: '2' }), { g: 29, m: 2 });
  const n = { g: 29, m: 2 }; assert.ok(compie(n, D(2026, 2, 28)) && !compie(n, D(2028, 2, 28)) && compie(n, D(2028, 2, 29))); assert.equal(compie(null, D(2026, 2, 28)), false);
  for (const x of [null, {}, { g: 1, m: 13 }, { g: 1.5, m: 1 }, { g: 31, m: 4 }, { g: '<b>', m: 1 }, { g: '', m: '' }]) assert.throws(() => compleannoDa(x), /giorno e mese/);
});

test('vale il primo detto, finché non lo si corregge', () => {
  const h = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, collection: {}, records: {}, lastTick: 0 }, { now: () => D(2026, 12, 23) }), io = h.state.devices.io, nasce = (n, cambia) => h.act(io, { k: 'nascita', ...n, cambia });
  assert.throws(() => nasce({ g: 1, m: 6 }), /nome da giardiniere/); h.nameGardener(io, 'Leo'); nasce({ g: 1, m: 6 }); nasce({ g: 9, m: 9 });
  assert.deepEqual(h.state.players.io.nascita, { g: 1, m: 6 }, 'la copia arrivata in ritardo da un altro schermo non lo cambia'); assert.deepEqual(nasce({ g: 2, m: 7 }, true), { g: 2, m: 7 });
  h.state.players.io.nascita.a = 2014; assert.deepEqual(new House(structuredClone(h.state)).state.players.io.nascita, { g: 2, m: 7 }, 'un giardino di prima perde l\'anno e tiene il resto');
});

test('compleanno: un seme per ciascuno, uno all\'anno, uguale sul telefono e sul server', () => {
  let t = D(2027, 4, 30); const g = new Garden(emptyState(), { now: () => t }), id = g.addDevice('Telefono', 'telefono', 'aa').id, d = g.state.devices[id];
  g.state.players = { aa: { id: 'aa', nick: 'Anna', createdAt: t }, bb: { id: 'bb', nick: 'Ugo', createdAt: t, nascita: { g: 4, m: 5 } } };
  g.act(d, { k: 'nascita', g: 3, m: 5 }, 'aa'); const semi = () => g.state.serra.semi.filter((x) => x.festa === 'compleanno'); assert.equal(semi().length, 0);
  t = D(2027, 5, 1); const copia = structuredClone(g.copy(id)), fuori = new House(copia, { now: () => t }); g.tick(); fuori.tick();
  assert.equal(semi().length, 1); assert.deepEqual(fuori.state.serra.semi.map((x) => [x.id, x.chiave, x.genome.mutation]), semi().map((x) => [x.id, x.chiave, x.genome.mutation]));
  t = D(2027, 5, 3); g.tick(); g.tick(); assert.equal(semi().length, 2); assert.equal(new Set(semi().map((x) => x.genome.mutation)).size, 2, 'due varianti diverse');
  t = D(2028, 5, 3); g.tick(); assert.equal(semi().length, 4); const x = semi()[0]; assert.match(x.chiave, /^[a-z]+-[0-9a-f]{1,10}$/);
  t = D(2028, 5, 4); const c = g.act(d, { k: 'serra-pianta', chiave: x.chiave, nome: 'Torta' }, 'aa'); assert.equal(c.genome.mutation, x.genome.mutation);
});

test('il compleanno resta a chi l\'ha detto', () => {
  const t = D(2026, 12, 23), g = new Garden(emptyState(), { now: () => t }), a = g.addDevice('Telefono', 'telefono', 'aa').id;
  g.state.players = { aa: { id: 'aa', nick: 'Anna', createdAt: t, nascita: { g: 3, m: 5 } }, bb: { id: 'bb', nick: 'Ugo', createdAt: t, nascita: { g: 4, m: 5 } } };
  const c = g.plant({ name: 'Timo', by: 'bb' }), mia = g.copy(a); assert.deepEqual(mia.players.aa.nascita, { g: 3, m: 5 }); assert.equal(mia.players.bb.nascita, undefined);
  for (const x of [g.snapshot(), g.collection(), makeEnvelope(g, c.id)]) assert.doesNotMatch(JSON.stringify(x), /nascita/);
});

test('server: si dice dal profilo', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'compleanno-')), app = await createApp({ dir, log: () => {}, fetcher: async () => { throw new Error('spento'); } }); await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`, post = async (path, body, token) => { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  const [, { token }] = await post('/api/abbina', { codice: await app.newCode(), nickname: 'Leo', password: 'una-parola-lunga', nome: 'PC', tipo: 'browser' }), io = async () => (await (await fetch(`${base}/api/io`, { headers: { authorization: `Bearer ${token}` } })).json());
  assert.equal((await io()).player.nascita, null); assert.equal((await post('/api/nascita', { g: 1, m: 1 }))[0], 401); assert.equal((await post('/api/nascita', { g: 1, m: 1 }, token))[0], 200); assert.deepEqual((await io()).player.nascita, { g: 1, m: 1 });
  assert.equal((await io()).idee, undefined); assert.equal((await post('/api/idee', {}, token))[0], 403, 'senza postino la pagina dei suggerimenti non esiste');
  await app.close(); rmSync(dir, { recursive: true, force: true });
});
