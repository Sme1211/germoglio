import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Garden, localDay } from '../src/garden.js';
import { House } from '../comune/house.js';
import { Store, emptyState } from '../src/store.js';
import { createApp } from '../src/server.js';
import { newGenome, sexOf } from '../comune/genome.js';
import * as G from '../comune/growth.js';

const HOUR = 3600_000, DAY = 24 * HOUR;
const start = new Date(2026, 0, 10, 9).getTime();
function world() {
  let t = start;
  const g = new Garden(emptyState(), { now: () => t });
  const watch = g.state.devices[g.addDevice('Orologio', 'orologio').id];
  return { g, watch, pass: (ms) => { t += ms; g.tick(); }, date: () => localDay(t) };
}

test('i passi mandati due volte contano una volta sola', () => {
  const { g, watch, date } = world();
  const c = g.plant({ name: 'Pino' });
  g.move(c.id, 'con-me', watch);
  g.walk(watch, [{ date: date(), steps: 3000 }]);
  g.walk(watch, [{ date: date(), steps: 3000 }]);
  g.walk(watch, [{ date: date(), steps: 4200, floors: 2 }]);
  assert.equal(c.days[date()].steps, 4200);
  assert.equal(c.days[date()].floors, 2);
});

test('le cure fatte fuori casa arrivano una volta sola e rispettano il limite', () => {
  const { g, watch, date } = world();
  const c = g.plant({ name: 'Peggy' });
  g.care(c.id, 'acqua');
  g.move(c.id, 'con-me', watch);
  for (let i = 0; i < 3; i++) g.walk(watch, [{ date: date(), steps: 100, acqua: 2, carezza: 1 }]);
  assert.deepEqual([c.days[date()].acqua, c.days[date()].carezza], [2, 1]);
});

test('i passi fatti prima di prenderlo con sé non sono suoi', () => {
  const { g, watch, date } = world();
  const c = g.plant({ name: 'Peggy' });
  g.walk(watch, [{ date: date(), steps: 6000 }]);
  g.move(c.id, 'con-me', watch);
  g.walk(watch, [{ date: date(), steps: 6500 }]);
  assert.equal(c.days[date()].steps, 500);
});

test('una partita salvata prima degli umori continua senza perdere niente', () => {
  const { g, watch, date } = world();
  const c = g.plant({ name: 'Peggy' });
  delete c.known; delete c.touch; g.state.people = {};
  const again = new Garden(JSON.parse(JSON.stringify(g.state)), { now: () => g.now() });
  const v = again.view(again.get(c.id));
  assert.ok(v.moodName && v.points >= 0 && Number.isFinite(v.progress));
  again.walk(again.state.devices[watch.id], [{ date: date(), steps: 10, sleepMinutes: 480 }]);
  assert.equal(again.state.people.casa.sleep[date()], 480);
  assert.equal(again.get(c.id).days[date()].sleepMinutes, undefined);
});

test('meteo, coccole e gusti scoperti', () => {
  const { g } = world();
  const c = g.plant({ name: 'Peggy' });
  g.weather = { condition: 'pioggia', temp: 12, at: g.now() };
  assert.equal(g.snapshot().weather.condition, 'pioggia');
  g.care(c.id, 'carezza');
  const v = g.view(c);
  assert.ok(['innamorato', 'felice'].includes(v.mood) && v.reason === 'coccole');
  assert.ok(v.likes.find((l) => l.key === 'pets').text);
  for (let i = 0; i < 14; i++) g.care(c.id, 'carezza');
  assert.equal(g.view(c).reason, 'troppe-coccole');
  const out = g.outing(c.id);
  assert.ok(out.says.length >= 4 && out.walk.every((w) => w.says.length && w.steps > 0));
});

test('orologio e telefono non sommano la stessa passeggiata nella media', () => {
  const { g, watch, date } = world();
  const phone = g.state.devices[g.addDevice('Telefono', 'telefono').id];
  g.walk(watch, [{ date: date(), steps: 5000 }]);
  g.walk(phone, [{ date: date(), steps: 4800 }]);
  assert.equal(g.state.people.casa.steps[date()], 5000);
});

test('un posto solo per creatura, una creatura per dispositivo', () => {
  const { g, watch } = world();
  const phone = g.state.devices[g.addDevice('Telefono', 'telefono').id];
  const a = g.plant({ name: 'A' }), b = g.plant({ name: 'B' });
  g.move(a.id, 'con-me', watch);
  assert.throws(() => g.move(a.id, 'con-me', phone), /già in giro/);
  g.move(b.id, 'con-me', watch);
  assert.equal(a.place, 'giardino');
  g.removeDevice(watch.id);
  assert.equal(b.place, 'giardino');
});

test('il tempo passa anche a server spento e si divide per giorno', () => {
  const { g, pass } = world();
  const c = g.plant({ name: 'A' });
  g.plant({ name: 'B' });
  pass(3 * DAY);
  const hours = Object.values(c.days).map((d) => Math.round(d.gardenHours));
  assert.deepEqual(hours, [15, 24, 24, 9]);
  assert.deepEqual(Object.values(c.days).map((d) => Math.round(d.friendHours)), hours);
});

test('una vita intera: quattro foto, forma fissata, nessun passo indietro', () => {
  const { g, watch, pass, date } = world();
  const c = g.plant({ name: 'Pino' });
  g.move(c.id, 'con-me', watch);
  for (let i = 0; i < 70; i++) {
    g.care(c.id, 'acqua');
    g.walk(watch, [{ date: date(), steps: 7000, floors: 1 }]);
    pass(DAY);
  }
  assert.deepEqual(c.phases.map((p) => p.stage), [0, 1, 2, 3]);
  assert.equal(c.form.name, 'Viandante');
  const form = JSON.stringify(c.form);
  pass(60 * DAY);
  assert.equal(c.stage, 3);
  assert.equal(JSON.stringify(c.form), form);
});

test('DNA nuovo, giardino da zero: il vecchio resta da parte e gli abbinamenti valgono ancora', () => {
  const dir = mkdtempSync(join(tmpdir(), 'germoglio-'));
  const old = { version: 1, devices: { d1: { id: 'd1' } }, people: { steps: {} }, creatures: { a: { name: 'Peggy' } }, lastTick: 5 };
  writeFileSync(join(dir, 'germoglio.json'), JSON.stringify(old));
  const state = new Store(dir).load();
  assert.deepEqual([state.version, Object.keys(state.creatures), Object.keys(state.devices)], [2, [], ['d1']]);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'germoglio-v1.json'), 'utf8')), old);
  new Store(dir).save(state, '2026-12-23');
  assert.equal(new Store(dir).load().version, 2);
});

test('le cure oltre il limite sono gradite ma non contano', () => {
  const { g } = world();
  const c = g.plant({});
  assert.deepEqual([1, 2, 3].map(() => g.care(c.id, 'acqua').counted), [true, true, false]);
  assert.throws(() => g.care(c.id, '__proto__'), /sconosciuta/);
});

test('valori assurdi rifiutati senza lasciare tracce', () => {
  const { g, watch, date } = world();
  for (const bad of [{ steps: -1 }, { steps: 1e9 }, { steps: '9' }, { steps: NaN }, { date: '2030-01-01' }, { date: 'x' }]) {
    assert.throws(() => g.walk(watch, [{ date: date(), steps: 10 }, { date: date(), steps: 1, ...bad }]));
  }
  assert.deepEqual(watch.days, {});
  assert.equal(g.rename(g.plant({}).id, '  <b>Ugo\u202e</b> ').name, 'bUgo/b');
});

test('salvataggio: recupera dalla copia e non riparte mai da zero', () => {
  const dir = mkdtempSync(join(tmpdir(), 'germ-'));
  const s = new Store(dir), st = emptyState();
  s.save(st, '2026-01-01'); s.save({ ...st, lastTick: 7 }, '2026-01-02');
  assert.equal(s.load().lastTick, 7);
  writeFileSync(s.file, '{rotto');
  assert.equal(s.load().lastTick, 0);
  writeFileSync(`${s.file}.bak`, '');
  assert.throws(() => s.load(), /non parto/);
  for (let i = 1; i < 25; i++) s.save(st, `2026-02-${String(i).padStart(2, '0')}`);
  assert.equal(readdirSync(s.daily).length, 14);
});

test('rete: senza un dispositivo riconosciuto non si vede e non si fa niente; il codice vale una volta', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'germ-'));
  const app = await createApp({ dir, log() {} });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = (path, body, token) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
  try {
    for (const p of ['stato', 'collezione', 'eventi', 'io', 'germogli/ffff/disegno', 'germogli/ffff/fuori', 'boh']) { const r = await fetch(`${base}/api/${p}`); assert.equal(r.status, 401, p); assert.deepEqual(Object.keys(await r.json()), ['errore']); }
    for (const p of ['semi', 'codice', 'ritorno', 'passi', 'profilo']) assert.equal((await post(`/api/${p}`, {})).status, 401, p);
    assert.equal((await fetch(`${base}/api/stato`, { headers: { authorization: 'Bearer inventato' } })).status, 401);
    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.equal((await post('/api/abbina', { codice: '000000' })).status, 403);
    const code = await app.newCode();
    const wrong = code === '111111' ? '222222' : '111111';
    assert.equal((await post('/api/abbina', { codice: wrong })).status, 403);
    const paired = await (await post('/api/abbina', { codice: code, nome: 'PC', tipo: 'pc', nickname: 'Tullio', password: 'semi-di-zucca' })).json();
    assert.equal((await post('/api/abbina', { codice: code })).status, 403);
    const { creature } = await (await post('/api/semi', { nome: 'Pino', seme: '8750' }, paired.token)).json();
    assert.equal(creature.name, 'Pino');
    assert.equal((await post(`/api/germogli/${creature.id}/cura`, { tipo: 'acqua' }, paired.token)).status, 200);
    const mine = { headers: { authorization: `Bearer ${paired.token}` } };
    const art = await fetch(`${base}/api/germogli/${creature.id}/disegno?sonno=1`, mine);
    assert.equal(art.headers.get('content-type'), 'image/svg+xml');
    assert.match(await art.text(), /^<svg /);
    assert.equal((await fetch(`${base}/api/germogli/ffff/disegno`, mine)).status, 404);
    const saved = readFileSync(join(dir, 'germoglio.json'), 'utf8');
    assert.ok(!saved.includes(paired.token), 'il token non si salva in chiaro');
    assert.ok(!saved.includes('semi-di-zucca'), 'la password non si salva in chiaro');
    assert.ok(!(await (await fetch(`${base}/api/stato`, mine)).text()).includes('hash'));
    // Il filo aperto si chiude appena lo schermo viene tolto dal profilo.
    const altro = await (await post('/api/entra', { nickname: 'Tullio', password: 'semi-di-zucca', nome: 'Tablet', tipo: 'tablet' })).json();
    const filo = await fetch(`${base}/api/eventi`, { headers: { authorization: `Bearer ${altro.token}` } }), letto = filo.text();
    assert.equal((await post(`/api/dispositivi/${altro.id}/togli`, {}, paired.token)).status, 200);
    assert.match(await letto, /^retry: 3000\ndata: /);
    for (const p of ['/../package.json', '/%2e%2e/package.json', '/comune/..%2fpackage.json', '/src/server.js']) assert.equal((await fetch(base + p)).status, 404, p);
    assert.equal((await fetch(`${base}/comune/draw.js`)).status, 200);
    await app.newCode();
    const five = app.garden.state;
    for (let i = 0; i < 5; i++) await post('/api/abbina', { codice: 'abc' });
    assert.match((await (await post('/api/abbina', { codice: 'abc' })).json()).errore, /Nessun codice/);
    assert.equal(Object.keys(five.devices).length, 1);
  } finally { await app.close(); }
});

test('collezione: si riempie crescendo, ricorda il primo e non perde niente', () => {
  const { g, pass } = world();
  const c = g.plant({ name: 'Peggy', seed: 'a1' });
  const first = Object.keys(g.collection().found);
  assert.ok(first.some((id) => id.startsWith('color:')) && !first.some((id) => id.startsWith('eyes:')));
  for (let i = 0; i < 130; i++) { g.care(c.id, 'acqua'); g.care(c.id, 'carezza'); pass(DAY); }
  const now = g.collection().found;
  assert.equal(c.stage, 3);
  for (const key of ['body', 'eyes', 'mouth', 'top', 'arms', 'detail', 'form']) assert.ok(Object.keys(now).some((id) => id.startsWith(`${key}:`)), key);
  for (const id of first) assert.ok(now[id]);
  g.plant({ name: 'Bruno', seed: 'a1' });
  assert.equal(g.collection().found[first.find((id) => id.startsWith('color:'))].by, 'Peggy');
  const again = new Garden(JSON.parse(JSON.stringify(g.state)), { now: () => g.now() });
  assert.deepEqual(again.collection(), g.collection());
});

test('profili: nickname, password, più dispositivi e passi separati', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'germ-'));
  let t = Date.now();
  const app = await createApp({ dir, log() {}, now: () => t });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = async (path, body, token) => { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  const io = async (token) => (await fetch(`${base}/api/io`, { headers: { authorization: `Bearer ${token}` } })).json();
  const ada = { nickname: 'Ada', password: 'una-password' };
  try {
    // Un dispositivo di prima dei profili può solo scegliere il nickname.
    const old = app.garden.addDevice('PC', 'pc');
    assert.equal((await post('/api/semi', { nome: 'Pino' }, old.token)).status, 403);
    assert.equal((await post('/api/abbina', { codice: await app.newCode(), nome: 'Orologio' })).status, 409);
    assert.equal((await post('/api/profilo', { nickname: 'Ada', password: 'corta' }, old.token)).status, 400);
    assert.equal((await post('/api/profilo', ada, old.token)).player.nick, 'Ada');
    assert.equal((await post('/api/profilo', ada, old.token)).status, 409);
    const { creature } = await post('/api/semi', { nome: 'Pino' }, old.token);
    assert.equal(creature.by, 'Ada');

    // Secondo dispositivo con la password, orologio con il codice del profilo.
    assert.equal((await post('/api/entra', { nickname: 'Ada', password: 'sbagliata' })).status, 403);
    const phone = await post('/api/entra', { ...ada, nickname: ' ada ', nome: 'Telefono', tipo: 'telefono' });
    assert.equal(phone.status, 200);
    const watch = await post('/api/abbina', { codice: (await post('/api/codice', {}, phone.token)).codice, nome: 'Orologio', tipo: 'orologio' });
    assert.deepEqual((await io(watch.token)).devices.map((d) => d.name), ['PC', 'Telefono', 'Orologio']);

    // Un codice di profilo invita un altro giocatore, ma non cambia le password.
    const { codice } = await post('/api/codice', {}, phone.token);
    assert.equal((await post('/api/abbina', { codice, nickname: 'Ada', password: 'rubata-tutta', dimenticata: true })).status, 403);
    assert.equal((await post('/api/abbina', { codice, nickname: 'ADA', password: 'altra-password' })).status, 409);
    const bob = await post('/api/abbina', { codice, nickname: 'Bob', password: 'altra-password', nome: 'PC di Bob' });
    assert.equal(bob.status, 200, 'dopo un errore nel profilo il codice vale ancora');
    assert.equal((await post(`/api/dispositivi/${phone.id}/togli`, {}, bob.token)).status, 404);

    // I passi di Bob non cambiano la media di Ada.
    const date = localDay(t);
    await post('/api/passi', { giorni: [{ date, steps: 9000 }] }, bob.token);
    await post('/api/passi', { giorni: [{ date, steps: 3000 }] }, watch.token);
    assert.deepEqual(Object.values(app.garden.state.people).map((p) => p.steps[date]).sort(), [3000, 9000]);

    // Cinque errori fermano solo quel profilo; il codice del server cambia la password dimenticata.
    for (let i = 0; i < 5; i++) await post('/api/entra', { nickname: 'Ada', password: `errore-${i}` });
    assert.equal((await post('/api/entra', ada)).status, 429);
    assert.equal((await post('/api/entra', { nickname: 'Bob', password: 'altra-password' })).status, 200);
    t += 11 * 60_000;
    assert.equal((await post('/api/entra', ada)).status, 200);
    assert.equal((await post('/api/abbina', { codice: await app.newCode(), nickname: 'Ada', password: 'nuova-password', dimenticata: true })).status, 200);
    assert.equal((await post('/api/entra', ada)).status, 403);

    assert.equal((await post(`/api/dispositivi/${phone.id}/togli`, {}, watch.token)).status, 200);
    assert.equal((await io(phone.token)).errore, 'Dispositivo non abbinato');
    const text = JSON.stringify(await (await fetch(`${base}/api/stato`, { headers: { authorization: `Bearer ${watch.token}` } })).json());
    assert.ok(!text.includes('salt') && !readFileSync(join(dir, 'germoglio.json'), 'utf8').includes('una-password'));
  } finally { await app.close(); }
});

test('incroci: una femmina e un maschio adulti nel giardino, scelti o a caso', () => {
  const { g } = world();
  const sown = (sex, n) => { for (let i = 0, found = 0; ; i++) if (sexOf(newGenome(`${sex}${i}`)).sex === sex && found++ === n) return `${sex}${i}`; };
  const adult = (sex, n) => { const c = g.plant({ name: `${sex}${n}`, seed: sown(sex, n) }); c.stage = 3; c.form = G.formFor(G.totals({}).axes); return c; };
  assert.throws(() => g.cross({}), /manca una femmina/);
  const ada = adult('femmina', 0);
  assert.throws(() => g.cross({ mother: ada.id }), /manca un maschio/);
  const ugo = adult('maschio', 0), pino = adult('maschio', 1);
  const child = g.cross({ mother: ada.id, father: ugo.id, name: 'Pippo', by: 'x' });
  assert.deepEqual([child.parents, child.stage, child.by], [[ada.id, ugo.id], 0, 'x']);
  assert.deepEqual(g.view(child).parents, [{ id: ada.id, name: ada.name }, { id: ugo.id, name: ugo.name }]);
  assert.throws(() => g.cross({ mother: ugo.id, father: ada.id }), /una femmina e un maschio/);
  assert.throws(() => g.cross({ [sexOf(child.genome).sex === 'femmina' ? 'mother' : 'father']: child.id }), /deve ancora diventare/);
  assert.throws(() => g.cross({ mother: 'boh' }), /non esiste/);
  const watch = g.state.devices[g.addDevice('Orologio', 'orologio').id];
  g.move(ugo.id, 'con-me', watch);
  assert.throws(() => g.cross({ father: ugo.id }), /è in giro/);
  assert.deepEqual(g.cross({}).parents, [ada.id, pino.id], 'a caso sceglie solo chi è in casa');
  g.cross({});
  assert.throws(() => g.cross({}), /Stai già crescendo/);
});

test('fuori casa: le azioni tornano con la loro ora, una volta sola', () => {
  let t = new Date(2026, 5, 1, 10).getTime();
  const g = new Garden(emptyState(), { now: () => t });
  const phone = g.state.devices[g.addDevice('Telefono', 'telefono').id];
  const at = t + HOUR;
  t += 30 * HOUR; // il server va avanti da solo mentre il telefono è via
  g.tick();
  const id = 'abcdef0123';
  const actions = [
    { n: 1, k: 'seme', at, id, seme: 'fuori', nome: 'Lontano' },
    { n: 2, k: 'cura', at: at + 60_000, id, tipo: 'acqua' },
    { n: 3, k: 'gioco', at: at + 120_000, id, gioco: 'respiro', punti: 7 },
    { n: 4, k: 'cura', at: at + 25 * HOUR, id, tipo: 'carezza' },
    { n: 5, k: 'cura', at, id: '0000000000', tipo: 'acqua' },
  ];
  assert.deepEqual(g.replay(phone, actions).map((x) => x.n), [5]);
  const c = g.get(id);
  assert.equal(c.plantedAt, at);
  assert.deepEqual(c.genome, newGenome('fuori'));
  assert.equal(c.days['2026-06-01'].acqua, 1);
  assert.equal(c.days['2026-06-01'].calmGames, 1);
  assert.equal(c.days['2026-06-02'].carezza, 1);
  assert.equal(Math.round(c.days['2026-06-01'].gardenHours + c.days['2026-06-02'].gardenHours), 29, 'le ore nel giardino si recuperano');
  assert.equal(g.records().respiro.points, 7);
  // Mandare di nuovo tutto non cambia niente.
  const before = JSON.stringify(c.days);
  assert.deepEqual(g.replay(phone, actions), []);
  assert.equal(JSON.stringify(c.days), before);
  // Portato con sé da fuori: quelle ore non sono di giardino.
  g.replay(phone, [{ n: 6, k: 'luogo', at: t - 5 * HOUR, id, dove: 'con-me' }]);
  assert.equal(Math.round(c.days['2026-06-01'].gardenHours + c.days['2026-06-02'].gardenHours), 24);
  assert.throws(() => g.replay(phone, [{ n: 'x' }]), /Azione non valida/);
  assert.equal(g.clock(), g.now(), 'dopo il ritorno si torna al presente');
});

test('fuori casa: copia senza segreti, tre semi di troppo entrano, un posto solo per volta', () => {
  let t = new Date(2026, 5, 1, 10).getTime();
  const g = new Garden(emptyState(), { now: () => t });
  const a = g.state.devices[g.addDevice('Telefono', 'telefono').id], b = g.state.devices[g.addDevice('Tablet', 'tablet').id];
  for (let i = 0; i < 3; i++) g.plant({ name: `n${i}` });
  assert.throws(() => g.plant({}), /tre|3/);
  g.replay(a, [{ n: 1, k: 'seme', at: t, id: 'aaaaaaaaaa', seme: 's', nome: 'Quarto' }]);
  assert.equal(g.list().length, 4);
  g.move('aaaaaaaaaa', 'con-me', a);
  assert.match(g.replay(b, [{ n: 1, k: 'luogo', at: t, id: 'aaaaaaaaaa', dove: 'con-me' }])[0].motivo, /già in giro/);
  g.discover({ 'body:0': { at: t, by: 'aaaaaaaaaa' }, 'inventata:9': { at: t, by: 'aaaaaaaaaa' } });
  assert.ok(g.state.collection['body:0'] && !g.state.collection['inventata:9']);
  const text = JSON.stringify(g.copy(a.id));
  assert.ok(!text.includes(a.hash) && !text.includes('hash') && !text.includes('salt'));
  assert.equal(new House(JSON.parse(text), { now: () => t }).snapshot().creatures.length, 4, 'la copia si gioca con le stesse regole');
});

test('minigiochi: tre partite al giorno fanno crescere, il record è di tutti, i calmi calmano', () => {
  const g = new Garden(emptyState(), { now: () => new Date(2026, 5, 1, 10).getTime() });
  const c = g.plant({ name: 'Gigi' });
  g.state.players.p = { id: 'p', nick: 'Ada', createdAt: 0 };
  assert.deepEqual(g.play(c.id, 'lucciole', 12.7, 'p'), { counted: true, left: 2, record: true, rugiada: 5 });
  assert.equal(g.play(c.id, 'lucciole', 9).record, false);
  g.play(c.id, 'respiro', 3);
  assert.equal(g.play(c.id, 'lucciole', 20).counted, false, 'la quarta è solo per il record');
  assert.equal(g.day(c, '2026-06-01').calmGames, 1);
  assert.deepEqual({ ...g.snapshot().records.respiro, at: 0 }, { points: 3, at: 0, by: null, who: 'Gigi' });
  for (const points of [-1, NaN, 1e9, '5']) assert.throws(() => g.play(c.id, 'lucciole', points), /Punteggio/);
  for (const game of ['inventato', '__proto__', undefined]) assert.throws(() => g.play(c.id, game, 1), /sconosciuto/);
});

test('orologio: le partite del polso contano una volta sola e la risposta resta leggera', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'polso-'));
  const app = await createApp({ dir, log: () => {} });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  try {
    app.garden.state.players.p = { id: 'p', nick: 'Ada', createdAt: 0 };
    const watch = app.garden.addDevice('Orologio', 'orologio', 'p');
    const c = app.garden.plant({ name: 'Gigi' });
    const azioni = ['rugiada', 'apine', 'corda', 'respiro'].map((gioco, i) => ({ n: i + 1, k: 'gioco', at: Date.now(), id: c.id, gioco, punti: 5 + i }));
    const back = () => fetch(`http://127.0.0.1:${app.server.address().port}/api/ritorno`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${watch.token}` }, body: JSON.stringify({ azioni, senzaCopia: true }) }).then((r) => r.json());
    for (let i = 0; i < 2; i++) {
      const r = await back();
      assert.equal(r.ricevute, 4);
      assert.deepEqual(r.saltate, []);
      assert.equal(r.copia, undefined);
    }
    const s = app.garden.snapshot();
    assert.equal(s.creatures[0].today.games, 0);
    assert.equal(s.records.corda.points, 7);
    assert.ok(app.garden.outing(c.id).games.length);
  } finally { await app.close(); }
});
