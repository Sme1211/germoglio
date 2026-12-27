import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { API, codice, fuoriDa, nuova, safeFile, safeHome, splitToken, Strada } from '../src/regole.js';
import { Files } from '../src/archivio.js';
import { notices } from '../src/avvisi.js';

test('indirizzi: in chiaro solo verso casa', () => {
  assert.equal(safeHome('192.168.1.20'), 'http://192.168.1.20');
  assert.equal(safeHome(' http://192.168.1.20:8080/ '), 'http://192.168.1.20:8080');
  assert.equal(safeHome('germoglio.fritz.box'), 'http://germoglio.fritz.box');
  assert.equal(safeHome('https://esempio.it'), 'https://esempio.it');
  for (const no of ['http://esempio.it', 'http://8.8.8.8', 'http://172.32.0.1', 'ftp://192.168.1.1', 'http://a:b@192.168.1.1', 'http://192.168.1.1/x', 'http://[::1]', 'file:///c:/', '', null]) assert.equal(safeHome(no), null, String(no));
});

test('file del gioco e percorsi del server: solo nomi semplici', () => {
  assert.ok(safeFile('index.html') && safeFile('comune/house.js'));
  for (const no of ['../main.js', 'comune/../x.js', '/etc.txt', 'a\\b.js', 'altro/x.js', '%2e%2e/x.js']) assert.ok(!safeFile(no), no);
  assert.ok(API.test('/api/germogli/0a/cura'));
  for (const no of ['/api/../x', '/api/x?y=1', '//altro/api/', '/api/x\n']) assert.ok(!API.test(no), no);
});

test('versioni: si propone solo una più nuova, e un foglio strano non fa niente', () => {
  assert.ok(codice('0.10.0') > codice('0.9.9') && codice('1.0.0') > codice('0.99.99')); for (const no of ['', null, '1.2', '1.2.3-beta', 'x', '1.2.3\n4']) assert.equal(codice(no), 0, String(no));
  assert.deepEqual(nuova({ pc: { nome: '0.10.0', novita: ['Neve'], url: 'http://altrove/x.exe' } }, '0.9.0'), { codice: 1000, nome: '0.10.0', novita: ['Neve'] }, 'un indirizzo scritto nel foglio non si usa mai');
  for (const no of [{ pc: { nome: '0.9.0' } }, { pc: { nome: '0.8.0' } }, { pc: {} }, {}, null, { pc: { nome: 'altro' } }]) assert.equal(nuova(no, '0.9.0'), null);
});

test('il token non arriva mai alla pagina', () => {
  assert.deepEqual(splitToken('{"token":"abc","id":"1"}'), ['abc', '{"id":"1"}']);
  for (const same of ['{"id":"1"}', 'non json', 'null', '{"token":5}']) assert.deepEqual(splitToken(same), [null, same]);
});

test('archivio: scrive, rilegge e rifiuta nomi strani', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-'));
  const f = new Files(dir);
  assert.equal(f.read('giardino'), '');
  assert.ok(f.write('giardino', '{"a":1}') && f.write('giardino', '{"a":2}'));
  assert.deepEqual(f.json('giardino'), { a: 2 });
  assert.throws(() => f.write('../x', ''));
  rmSync(dir, { recursive: true });
});

const at = (h, d = 22) => new Date(2026, 11, d, h).getTime();
const c = (o = {}) => ({ id: 'a', name: 'Peggy', sex: 'femmina', stage: 0, kind: 'Seme', today: { water: 2, pets: 3 }, ...o });

test('avvisi di cura: uno al giorno, di pomeriggio, mai di notte', () => {
  assert.deepEqual(notices([c()], null, at(10)).avvisi, []);
  assert.deepEqual(notices([c()], null, at(23)).avvisi, []);
  const first = notices([c(), c({ id: 'b', name: 'Tito' })], null, at(17));
  assert.deepEqual(first.avvisi.map((a) => a.testo), ['Peggy e Tito gradirebbero un po\' d\'acqua.']);
  assert.deepEqual(notices([c()], first.memoria, at(18)).avvisi, []);
  assert.equal(notices([c()], first.memoria, at(17, 23)).avvisi.length, 1);
  assert.equal(notices([c({ today: { water: 1, pets: 3 } })], null, at(17)).avvisi[0].testo, 'Peggy gradirebbe una carezza.');
  assert.deepEqual(notices([c({ today: { water: 1, pets: 2 } })], null, at(17)).avvisi, []);
});

test('crescita: si annuncia una volta, e non quello che c\'era già', () => {
  const m = notices([c({ stage: 1 })], null, at(9));
  assert.deepEqual(m.avvisi, []);
  const grown = notices([c({ stage: 3, kind: 'Quercia' }), c({ id: 'n', stage: 2 })], m.memoria, at(9));
  assert.deepEqual(grown.avvisi, [{ titolo: 'Peggy è cresciuta', testo: 'È adulta: Quercia.' }]);
  assert.deepEqual(notices([c({ stage: 3 })], grown.memoria, at(9)).avvisi, []);
});

const F = { url: 'https://giardino.esempio.it', id: `${'a1'.repeat(16)}.access`, segreto: 'b2'.repeat(32), casa: 'c3'.repeat(12) };
test('la strada da fuori casa: solo https e chiavi fatte bene', () => {
  assert.deepEqual(fuoriDa(JSON.stringify({ fuori: { ...F, altro: 1 } })), F);
  const nuova = { ...F, segreto: `cfast_${'aZ9b'.repeat(12)}` }; assert.deepEqual(fuoriDa(JSON.stringify({ fuori: nuova })), nuova);
  for (const segreto of ['x'.repeat(40) + '\r\nA: b', 'x y'.repeat(20), 'x'.repeat(200)]) assert.equal(fuoriDa(JSON.stringify({ fuori: { ...F, segreto } })), null);
  for (const bad of [{ url: 'http://192.168.1.2' }, { url: 'https://a.it/x' }, { id: 'x' }, { segreto: 'b2' }, { casa: null }]) assert.equal(fuoriDa(JSON.stringify({ fuori: { ...F, ...bad } })), null);
  for (const none of ['', '{"fuori":null}', 'null', '[]']) assert.equal(fuoriDa(none), null);
});
test('casa o fuori: si riconosce il server di casa, non solo il suo numero', async () => {
  let ora = 0, chi = F.casa, volte = 0;
  const s = new Strada(async () => { volte++; return chi; }, () => ora);
  assert.equal(await s.lontano('http://192.168.1.2', F), false);
  chi = 'd4'.repeat(12); // la rete di un amico, con un altro apparecchio allo stesso indirizzo
  assert.equal(await s.lontano('http://192.168.1.2', F), false); assert.equal(volte, 1);
  ora = 61_000; assert.equal(await s.lontano('http://192.168.1.2', F), true); assert.equal(s.via, 'fuori');
  chi = null; s.dimentica(); assert.equal(await s.lontano('http://192.168.1.2', F), true);
});
