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
// Gli orologi dell'app non tengono in vita la prova quando ha finito.
writeFileSync(file, 'const dolce = (f, ms) => setTimeout(f, ms).unref();\n' + readFileSync(new URL('app/scambi.js', root), 'utf8').replaceAll(/from '\/(comune\/[^']+)'/g, (_, p) => `from '${new URL(p, root)}'`).replace('STANZA_OGNI = 3000', 'STANZA_OGNI = 12').replaceAll('= setTimeout(', '= dolce('));
const { exchanges } = await import(pathToFileURL(file));
globalThis.document = { hidden: false };

function phone(nick, post = null) {
  const house = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, lastTick: Date.now() });
  const device = house.state.devices.io, disk = {}, p = { house, said: [], online: true };
  if (nick) house.nameGardener(device, nick);
  const attese = new Map(); let chieste = 0; // come nell'app: ogni domanda ha il suo numero
  const N = {
    versione: () => JSON.stringify({ posta: Boolean(post) }), nfc: () => 'si', condividi: () => '', accendiNfc() {},
    tocca(role, sheet) { p.role = role; p.sheet = sheet; }, foglio(sheet) { p.sheet = sheet; }, finetocco() { p.sheet = null; },
    posta(id, body) { const di = attese.get(id); if (!p.online) return di(0, ''); post.ask(JSON.parse(body)).then((r) => di(200, JSON.stringify(r)), (e) => di(e.status ?? 500, JSON.stringify({ errore: e.message }))); },
  };
  // Riaprire è un'app nuova: quella di prima non riceve più niente, come quando Android la chiude.
  p.open = () => {
    const vita = p.vita = (p.vita ?? 0) + 1;
    p.x = exchanges({
      N, randomHex, read: (k) => JSON.parse(disk[k] ?? 'null'), write: (k, v) => { disk[k] = JSON.stringify(v); },
      ask: (start) => new Promise((done) => { if (vita !== p.vita) return; const id = ++chieste; attese.set(id, (status, testo) => { attese.delete(id); if (vita === p.vita) done({ status, testo }); }); start(id); }),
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

// ---------- con un codice, senza NFC ----------
const posta = () => { const kept = new Map(), post = new Postino({ get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); }, delete: async (k) => { kept.delete(k); } }, () => Date.now() + post.dopo); post.dopo = 0; post.kept = kept; return post; };
const quando = async (ok, cosa = String(ok)) => { for (let i = 0; i < 400; i++) { if (ok()) return; await new Promise((r) => { setTimeout(r, 5); }); } throw new Error(`Non succede: ${typeof cosa === 'function' ? cosa() : cosa}`); };
const passo = (p) => p.x.tocco.stato()?.passo, codice = (p) => (p.x.tocco.stato() ?? p.x.tocco.sospeso()).stanza.codice;

test('un dono con il codice, su due dispositivi senza NFC', async () => {
  const post = posta(), ada = phone('Ada', post), leo = phone('Leo', post), id = ada.plant('Pino');
  await ada.x.tocco.offriCodice(id, 'dono'); assert.match(codice(ada), /^[2-9A-HJKMNP-Z]{6}$/); assert.equal(ada.sheet, undefined, 'l\'NFC non si accende');
  assert.match(ada.x.puoDare(id), /scambio/); assert.throws(() => ada.x.tocco.offri(id, 'dono'), /già uno scambio in corso/);
  await assert.rejects(leo.x.tocco.riceviCodice(''), /Scrivi il codice/); await assert.rejects(leo.x.tocco.riceviCodice('ZZZZZZ'), /Nessuno scambio/);
  await leo.x.tocco.riceviCodice(` ${codice(ada).toLowerCase().replace(/^.../, '$& ')}`); await quando(() => passo(ada) === 'fatto' && passo(leo) === 'fatto');
  assert.deepEqual([ada.names(), ada.gone(), leo.names()], ['', 'Pino a Leo', 'Pino']);
  const zoe = phone('Zoe', post); await assert.rejects(zoe.x.tocco.riceviCodice(codice(ada)), /già in due/);
  await ada.x.tocco.ferma(); await leo.x.tocco.ferma(); assert.equal(ada.x.tocco.sospeso(), null); assert.equal(leo.x.puoDare(id), '');
});
test('uno scambio con il codice: chi riceve sceglie, chi offre guarda e accetta', async () => {
  const post = posta(), ada = phone('Ada', post), leo = phone('Leo', post), pino = ada.plant('Pino'), rosa = leo.plant('Rosa');
  await ada.x.tocco.offriCodice(pino, 'scambio'); await leo.x.tocco.riceviCodice(codice(ada)); await quando(() => passo(leo) === 'scegli');
  leo.x.tocco.scegli(rosa); await quando(() => passo(ada) === 'guarda'); assert.equal(ada.x.tocco.stato().loro.busta.name, 'Rosa'); assert.deepEqual([ada.names(), leo.names()], ['Pino', 'Rosa']);
  ada.x.tocco.accetta(); await quando(() => passo(ada) === 'fatto' && passo(leo) === 'fatto');
  assert.deepEqual([ada.names(), leo.names(), ada.gone(), leo.gone()], ['Rosa', 'Pino', 'Pino a Leo', 'Rosa a Ada']);
});
test('a finestra chiusa il codice resta valido: l\'altro arriva ore dopo e tutto si conclude', async () => {
  const post = posta(), ada = phone('Ada', post), leo = phone('Leo', post), id = ada.plant('Pino'); await ada.x.tocco.offriCodice(id, 'dono'); const c = codice(ada);
  await ada.x.tocco.ferma(); ada.open(); assert.equal(ada.x.tocco.sospeso().stanza.codice, c); assert.match(ada.x.puoDare(id), /scambio/); post.dopo = 20 * 3600_000;
  await leo.x.tocco.riceviCodice(c); await quando(() => passo(leo) === 'fatto'); assert.equal(leo.names(), 'Pino'); await assert.rejects(ada.x.tocco.ferma(true), /Troppo tardi/, 'è già suo: non si annulla più');
  ada.x.sveglia(); await quando(() => ada.names() === ''); assert.equal(ada.gone(), 'Pino a Leo'); assert.match(ada.said.at(-1), /Pino adesso vive da Leo/); assert.equal(ada.x.tocco.sospeso(), null);
});
test('annullare, scadere, restare senza rete: nessun Germoglio doppio e nessuno perso', async () => {
  const post = posta(), ada = phone('Ada', post), leo = phone('Leo', post), pino = ada.plant('Pino'), rosa = leo.plant('Rosa');
  await ada.x.tocco.offriCodice(pino, 'scambio'); await leo.x.tocco.riceviCodice(codice(ada)); await quando(() => passo(leo) === 'scegli'); leo.x.tocco.scegli(rosa); await quando(() => passo(ada) === 'guarda');
  await ada.x.tocco.ferma(true); await quando(() => /annullato/.test(leo.x.tocco.stato().problema)); await leo.x.tocco.ferma(); assert.deepEqual([ada.names(), leo.names(), ada.x.puoDare(pino), leo.x.puoDare(rosa)], ['Pino', 'Rosa', '', '']); assert.equal([...post.kept.keys()].filter((k) => k.startsWith('i:')).length, 0);
  // Codice mai usato: dopo un giorno non vale più, e il Germoglio torna libero da solo.
  await ada.x.tocco.offriCodice(pino, 'dono'); const c = codice(ada); await ada.x.tocco.ferma(); post.dopo = 25 * 3600_000; await assert.rejects(leo.x.tocco.riceviCodice(c), /Nessuno scambio/); ada.x.sveglia(); await quando(() => ada.x.puoDare(pino) === ''); assert.equal(ada.names(), 'Pino');
  // La rete cade proprio mentre uno conferma: si riprova finché tutti e due lo sanno.
  await ada.x.tocco.offriCodice(pino, 'dono'); ada.online = false; await leo.x.tocco.riceviCodice(codice(ada)); await quando(() => passo(leo) === null || passo(leo) === 'aspetta' || passo(leo) === 'fatto'); await quando(() => /Internet/.test(ada.x.tocco.stato().problema)); await assert.rejects(ada.x.tocco.ferma(true), /Internet/);
  ada.online = true; await quando(() => passo(ada) === 'fatto' && passo(leo) === 'fatto'); assert.deepEqual([ada.names(), leo.names()], ['', leo.names()]); assert.equal(leo.names().split(',').sort().join(), 'Pino,Rosa');
});
test('cento scambi con interruzioni a caso: alla fine ogni Germoglio sta in un giardino solo', async () => {
  let r = 7; const caso = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  await Promise.all(Array.from({ length: 100 }, async (_, i) => {
    const post = posta(), ada = phone('Ada', post), leo = phone('Leo', post), pino = ada.plant('Pino'), rosa = leo.plant('Rosa'), tipo = i % 2 ? 'scambio' : 'dono', ask = post.ask.bind(post);
    // Metà delle volte la richiesta arriva ma la risposta si perde, che è il caso peggiore.
    post.ask = (b) => { const via = b.azione === 'stanza' && b.chiave && caso() < 0.3, prima = caso() < 0.5; if (via && prima) return Promise.reject(Object.assign(new Error('perso'), { status: 0 })); return ask(b).then((x) => { if (via) throw Object.assign(new Error('perso'), { status: 0 }); return x; }); };
    await ada.x.tocco.offriCodice(pino, tipo); await leo.x.tocco.riceviCodice(codice(ada)); const rompe = [ada, leo][Math.floor(caso() * 2)], tra = caso() * 60; let annullato = false;
    if (i % 3 === 0) setTimeout(() => { rompe.x.tocco.ferma(true).then(() => { annullato = true; }, () => {}); }, tra);
    if (i % 3 === 1) setTimeout(() => { rompe.open(); rompe.x.sveglia(); if (rompe.x.tocco.sospeso()) rompe.x.tocco.riprendi(); }, tra);
    const finito = () => { if (passo(leo) === 'scegli') leo.x.tocco.scegli(rosa); if (passo(ada) === 'guarda') ada.x.tocco.accetta(); return (ada.gone() && (tipo === 'dono' ? leo.names().includes('Pino') : leo.gone() && ada.names() === 'Rosa')) 
      // Annullato: chi ha chiuso non ha più niente in corso, l'altro sa che non se ne fa niente. Vale anche se la risposta si è persa per strada.
      || [ada, leo].every((p) => (annullato && p === rompe) || p.x.tocco.stato()?.stanza.persa); };
    await quando(finito, () => `scambio ${i} ${tipo}: ${JSON.stringify([passo(ada), passo(leo), annullato, ada.x.tocco.stato()?.problema, leo.x.tocco.stato()?.problema])}`);
    assert.equal([...ada.names().split(','), ...leo.names().split(',')].filter(Boolean).sort().join(), 'Pino,Rosa', `scambio ${i} ${tipo}`);
  }));
});
