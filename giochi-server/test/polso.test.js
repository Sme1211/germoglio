// L'orologio parla con il telefono: le stesse domande che farebbe al server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { House, localDay, randomHex } from '../comune/house.js';
import { Garden } from '../src/garden.js';

// Nell'app gli indirizzi partono dalla radice del gioco: qui diventano file.
const root = new URL('../', import.meta.url), file = join(mkdtempSync(join(tmpdir(), 'polso-')), 'polso.mjs');
writeFileSync(file, readFileSync(new URL('app/polso.js', root), 'utf8').replaceAll(/from '\/(comune\/[^']+)'/g, (_, p) => `from '${new URL(p, root)}'`));
const { polso } = await import(pathToFileURL(file));

function phone(altro = {}) {
  const house = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, collection: {}, records: {}, lastTick: Date.now() });
  const p = { house, coda: [], conto: { n: 0 } };
  const w = polso({
    casa: () => ({ house, mia: 'io', conto: p.conto, nuovo: p.nuovo }), salva() {}, ...altro,
    fai(a, at = Date.now()) {
      const x = { ...a, ...(a.k === 'seme' && { id: randomHex(5), seme: randomHex(6) }), polso: true, at }; if (at < Date.now() - 60_000) house.past = at;
      let r; try { r = house.act(house.state.devices.io, x, null); } finally { house.past = null; } p.coda.push({ ...x, n: p.coda.length + 1 }); return r;
    },
  });
  p.ask = async (m, path, body) => { const r = await w.rispondi(m, path, body ? JSON.stringify(body) : ''); return { status: r.status, ...(r.testo.startsWith('<') ? { svg: r.testo } : { dati: JSON.parse(r.testo) }) }; };
  p.ok = async (m, path, body) => { const r = await p.ask(m, path, body); assert.equal(r.status, 200, JSON.stringify(r)); return r.dati ?? r.svg; };
  return p;
}
const today = () => localDay(Date.now());

test('l\'orologio pianta, porta con sé, cammina e gioca passando dal telefono', async () => {
  const p = phone(), { id: me } = await p.ok('POST', '/api/abbina', { nome: 'Orologio' });
  assert.equal(me, 'io-polso');
  const { creature } = await p.ok('POST', '/api/semi', { nome: 'Timo' });
  await p.ok('POST', `/api/germogli/${creature.id}/luogo`, { dove: 'con-me' });
  let s = await p.ok('GET', '/api/stato');
  assert.deepEqual([s.creatures[0].name, s.creatures[0].place], ['Timo', { id: me, name: 'Orologio' }]);
  assert.equal(s.creatures[0].genome, undefined, 'via Bluetooth viaggia solo quello che serve');
  assert.match(await p.ok('GET', `/api/germogli/${creature.id}/disegno?umore=felice&addosso=&sonno=0`), /^<svg/);
  assert.ok((await p.ok('GET', `/api/germogli/${creature.id}/fuori`)).walk.length);
  await p.ok('POST', '/api/passi', { giorni: [{ date: today(), steps: 3000, floors: 2, acqua: 1 }] });
  await p.ok('POST', '/api/passi', { giorni: [{ date: today(), steps: 3000, floors: 2, acqua: 1 }] });
  s = await p.ok('GET', '/api/stato');
  assert.deepEqual([s.creatures[0].today.steps, s.creatures[0].today.water], [3000, 1], 'i totali non si raddoppiano');
  const game = (n, punti) => ({ n, k: 'gioco', id: creature.id, gioco: 'corda', punti, at: Date.now() - 3 * 3600_000 });
  assert.equal((await p.ok('POST', '/api/ritorno', { azioni: [game(1, 5), game(2, 9)] })).ricevute, 2);
  assert.equal((await p.ok('POST', '/api/ritorno', { azioni: [game(2, 9)] })).ricevute, 2, 'già contata');
  assert.equal(p.coda.filter((a) => a.k === 'gioco').length, 2);
  assert.equal((await p.ok('GET', '/api/stato')).records.corda.points, 9);
  await p.ok('POST', `/api/germogli/${creature.id}/luogo`, { dove: 'giardino' });
  assert.equal(p.house.get(creature.id).place, 'giardino');

  // Lo stesso, rivissuto dal server di casa: il compagno torna al telefono con gli stessi progressi.
  const server = new Garden({ version: 2, devices: {}, players: { ada: { id: 'ada', nick: 'Ada' } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: Date.now() });
  const { id } = server.addDevice('Telefono', 'telefono', 'ada'), device = server.state.devices[id];
  assert.deepEqual(server.replay(device, p.coda), []);
  assert.equal(server.state.creatures[creature.id].days[today()].steps, 3000);
  const copy = server.copy(id); assert.deepEqual([copy.devices[`${id}-polso`].di, copy.devices[`${id}-polso`].days[today()].steps], [id, 3000]);
  assert.equal(server.deviceFor('undefined'), null, 'l\'orologio del telefono non ha una chiave sua');
  server.move(creature.id, 'con-me', server.wrist(device)); server.removeDevice(id);
  assert.deepEqual([server.state.creatures[creature.id].place, Object.keys(server.state.devices)], ['giardino', []]);
});

test('errori detti bene: domande sbagliate, app mai aperta', async () => {
  const p = phone();
  assert.equal((await p.ask('GET', '/api/altro')).status, 404);
  assert.equal((await p.ask('POST', '/api/semi', { nome: '' })).status, 200, 'senza nome se ne trova uno');
  assert.equal((await p.ask('POST', '/api/germogli/abc/luogo', { dove: 'con-me' })).status >= 400, true);
  p.nuovo = true; assert.deepEqual(await p.ask('GET', '/api/stato'), { status: 409, dati: { errore: 'Apri prima Germoglio sul telefono' } });
});

test('l\'orologio che vuole il server di casa chiede al telefono dov\'è', async () => {
  const p = phone({}); assert.deepEqual(await p.ok('GET', '/api/server'), { indirizzo: '' });
});
