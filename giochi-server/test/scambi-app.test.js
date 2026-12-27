// Due app vere (app/scambi.js) con telefoni finti: il tocco, il codice amico, e cosa resta se si chiude tutto a metà.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { House, randomHex } from '../comune/house.js';
import { Postino } from '../postino/postino.js';

// Nell'app gli indirizzi partono dalla radice del gioco: qui diventano file.
const root = new URL('../', import.meta.url), file = join(mkdtempSync(join(tmpdir(), 'scambi-')), 'scambi.mjs');
writeFileSync(file, readFileSync(new URL('app/scambi.js', root), 'utf8').replaceAll(/from '\/(comune\/[^']+)'/g, (_, p) => `from '${new URL(p, root)}'`));
const { exchanges } = await import(pathToFileURL(file));
globalThis.document = { hidden: false };

function phone(nick, post = null) {
  const house = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, lastTick: Date.now() });
  const device = house.state.devices.io, disk = {}, p = { house, said: [], online: true };
  if (nick) house.nameGardener(device, nick);
  const N = {
    versione: () => JSON.stringify({ posta: Boolean(post) }), nfc: () => 'si', condividi: () => '', accendiNfc() {},
    tocca(role, sheet) { p.role = role; p.sheet = sheet; }, foglio(sheet) { p.sheet = sheet; }, finetocco() { p.sheet = null; },
    posta(id, body) { if (!p.online) return p.done(0, ''); post.ask(JSON.parse(body)).then((r) => p.done(200, JSON.stringify(r)), (e) => p.done(e.status ?? 500, JSON.stringify({ errore: e.message }))); },
  };
  p.open = () => {
    p.x = exchanges({
      N, randomHex, read: (k) => JSON.parse(disk[k] ?? 'null'), write: (k, v) => { disk[k] = JSON.stringify(v); },
      ask: (start) => new Promise((done) => { p.done = (status, testo) => done({ status, testo }); start(1); }),
      nick: () => house.state.players[device.player]?.nick ?? null, callMe: (n) => house.nameGardener(device, n),
      house: () => house, act: (a) => house.act(device, { ...a, at: Date.now() }, device.player), room: () => house.list().filter((c) => c.stage < 3).length < 3,
      canGive: (id) => house.canGive(id, device.player, device), notice: (t) => p.said.push(t),
    });
    return p;
  };
  p.plant = (name) => house.plant({ name, by: 'io' }).id;
  p.names = () => house.list().map((c) => c.name).join();
  p.gone = () => house.snapshot().donated.map((c) => `${c.name} a ${c.given.to}`).join();
  return p.open();
}
/** Come Touch.kt: la tessera consegna per prima; cut: il lettore non riceve l'ultima risposta. */
function tap(card, reader, cut = false) {
  assert.deepEqual([card.role, reader.role], ['offre', 'riceve']);
  if (!card.sheet) throw new Error('niente da offrire');
  const [a, b] = [card.sheet, reader.sheet];
  card.x.arrivato(b); if (!cut) reader.x.arrivato(a);
}

test('un dono con un tocco, dall\'inizio alla fine', () => {
  const ada = phone('Ada'), leo = phone('Leo'), id = ada.plant('Pino');
  ada.x.tocco.offri(id, 'dono'); leo.x.tocco.ricevi(); tap(ada, leo);
  assert.deepEqual([ada.x.tocco.stato().passo, leo.x.tocco.stato().passo], ['fatto', 'fatto']);
  assert.deepEqual([ada.names(), ada.gone(), leo.names()], ['', 'Pino a Leo', 'Pino']);
  tap(ada, leo); ada.x.tocco.ferma(); leo.x.tocco.ferma();
  assert.equal(ada.sheet, null); assert.deepEqual([ada.names(), leo.names()], ['', 'Pino']);
  // Dopo si può ricominciare, anche al contrario.
  leo.x.tocco.offri(id, 'dono'); ada.x.tocco.ricevi(); tap(leo, ada);
  assert.deepEqual([ada.names(), ada.gone(), leo.names(), leo.gone()], ['Pino', '', '', 'Pino a Ada']);
});

test('si staccano sull\'ultima risposta e chi dona chiude l\'app: riaprendo si finisce', () => {
  const ada = phone('Ada'), leo = phone('Leo'), id = ada.plant('Pino');
  ada.x.tocco.offri(id, 'dono'); leo.x.tocco.ricevi(); tap(ada, leo, true);
  assert.deepEqual([ada.gone(), leo.names()], ['Pino a Leo', '']);
  ada.open();
  const paused = ada.x.tocco.sospeso(); assert.deepEqual([paused.loro.nick, Boolean(paused.fatto)], ['Leo', true]);
  ada.x.tocco.riprendi(); tap(ada, leo);
  assert.deepEqual([ada.gone(), leo.names()], ['Pino a Leo', 'Pino']);
  assert.equal(phone('Zoe').x.tocco.sospeso(), null);
});

test('uno scambio con un tocco; chi è promesso non si offre altrove', () => {
  const ada = phone('Ada'), leo = phone('Leo'), pino = ada.plant('Pino'), rosa = leo.plant('Rosa');
  ada.x.tocco.offri(pino, 'scambio'); leo.x.tocco.ricevi(); tap(ada, leo);
  assert.deepEqual([ada.x.tocco.stato().passo, leo.x.tocco.stato().passo], ['aspetta', 'scegli']);
  assert.match(ada.x.puoDare(pino), /tocco con Leo/);
  leo.x.tocco.scegli(rosa); tap(ada, leo); assert.equal(ada.x.tocco.stato().passo, 'guarda');
  ada.x.tocco.accetta(); tap(ada, leo);
  assert.deepEqual([ada.names(), leo.names(), ada.gone(), leo.gone()], ['Rosa', 'Pino', 'Pino a Leo', 'Rosa a Ada']);
  assert.equal(ada.x.puoDare(rosa), '');
});

test('tocchi che non vanno: si dice perché e non cambia niente', () => {
  const ada = phone('Ada'), leo = phone('Leo'), id = ada.plant('Pino');
  for (const n of ['A', 'B', 'C']) leo.plant(n);
  ada.x.tocco.offri(id, 'dono'); leo.x.tocco.ricevi(); tap(ada, leo);
  assert.match(ada.x.tocco.stato().problema, /solo un adulto/); assert.match(leo.x.tocco.stato().problema, /solo un adulto/);
  ada.x.arrivato('{rotto'); assert.match(ada.x.tocco.stato().problema, /interrotto/);
  ada.x.tocco.staccati(''); assert.match(ada.x.tocco.stato().problema, /staccati/);
  // Nati nello stesso istante: l'ordine fra loro non conta.
  assert.deepEqual([ada.names(), leo.names().split(',').sort().join()], ['Pino', 'A,B,C']);
  assert.throws(() => phone(null).x.tocco.ricevi(), /nome da giardiniere/);
  ada.x.tocco.ferma(true); assert.equal(ada.x.puoDare(id), '');
});

test('codice amico: amicizia, dono e scambio anche se l\'altro si collega dopo', async () => {
  const kept = new Map(), post = new Postino({ get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); }, delete: async (k) => { kept.delete(k); } });
  const ada = phone('Ada', post), leo = phone('Leo', post), pino = ada.plant('Pino'), rosa = leo.plant('Rosa');
  await ada.x.posta.apri(); await leo.x.posta.apri();
  await ada.x.posta.amico(leo.x.posta.codice()); await leo.x.posta.apri();
  assert.equal(leo.x.attese(), 1); assert.match(leo.said.at(-1), /Ada vuole essere tuo amico/);
  await leo.x.posta.amico(ada.x.posta.codice()); await ada.x.posta.apri();
  assert.equal(ada.x.posta.stato().amici[0].stato, 'amici');

  await ada.x.posta.proponi(leo.x.posta.codice(), pino, 'scambio');
  assert.match(ada.x.puoDare(pino), /proposta a Leo/); assert.throws(() => ada.x.posta.proponi(leo.x.posta.codice(), pino, 'dono'), /proposta a Leo/);
  await leo.x.posta.apri(); await leo.x.posta.rispondi(leo.x.posta.stato().proposte[0], rosa);
  await ada.x.posta.apri(); assert.equal(ada.x.attese(), 1);
  await ada.x.posta.accetta(ada.x.posta.stato().proposte[0]);
  assert.deepEqual([ada.names(), leo.names()], ['Rosa', 'Rosa'], 'Leo lo saprà quando si collega');
  ada.open(); leo.open(); await leo.x.posta.apri(); await ada.x.posta.apri();
  assert.deepEqual([ada.names(), leo.names(), ada.gone(), leo.gone()], ['Rosa', 'Pino', 'Pino a Leo', 'Rosa a Ada']);
  assert.deepEqual([ada.x.posta.stato().proposte, leo.x.posta.stato().proposte, [...kept.keys()].filter((k) => k.startsWith('p:'))], [[], [], []]);

  // Un dono rifiutato torna libero; senza rete si dice e basta.
  await ada.x.posta.proponi(leo.x.posta.codice(), rosa, 'dono'); await leo.x.posta.apri(); await leo.x.posta.annulla(leo.x.posta.stato().proposte[0]);
  await ada.x.posta.apri(); assert.match(ada.said.at(-1), /Rosa resta con te/); assert.equal(ada.x.puoDare(rosa), '');
  ada.online = false; await assert.rejects(ada.x.posta.apri(), /Serve Internet/);
  // Cambiare nome si vede anche dagli amici.
  ada.online = true; ada.house.nameGardener(ada.house.state.devices.io, 'Adele'); await ada.x.posta.apri(); await leo.x.posta.apri();
  assert.equal(leo.x.posta.stato().amici[0].nick, 'Adele');
});
