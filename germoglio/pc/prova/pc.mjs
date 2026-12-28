// Prova dell'app per PC vera, con il server vero: npm run prova [-- percorso\Germoglio.exe]
// Senza percorso prova il codice sorgente. Usa cartelle temporanee: il giardino di chi usa il PC non si tocca.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../../giochi-server/src/server.js';
import { startPostino } from '../../../giochi-server/postino/locale.js';
import { House, randomHex } from '../../../giochi-server/comune/house.js';
import { makeEnvelope } from '../../../giochi-server/comune/busta.js';

const here = fileURLToPath(new URL('.', import.meta.url)), root = join(here, '..');
const installed = process.argv[2];
const exe = installed ?? createRequire(import.meta.url)('electron');
const out = join(here, 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-pc-')), casa = mkdtempSync(join(tmpdir(), 'germoglio-casa-'));
const PORT = 9341;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);

// ---------- casa ----------
let home, port = 0;
async function startHome() {
  home = await createApp({ dir: casa, posta: postino?.url, log: (x) => { if (/Errore/.test(x)) console.log(x); } });
  if (postino) postino.post.lettore = home.idee.pubblica;
  await new Promise((ok) => home.server.listen(port, '127.0.0.1', ok));
  port = home.server.address().port;
}
/** Il numero della finestra visibile dell'app secondo Windows: 0 se non ce n'è. */
const windowOf = () => spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${child.pid}).MainWindowHandle`]).stdout.toString().trim();
const stopHome = () => home.close();
const creatures = () => Object.values(home.garden.state.creatures);
const water = () => Object.values(creatures().find((c) => c.name === 'Fuori').days).reduce((n, d) => n + (d.acqua ?? 0), 0);

// ---------- un amico lontano ----------
// L'app installata prende l'indirizzo del postino dal gioco: qui se ne può usare uno finto solo dal codice sorgente.
const postino = installed ? null : await startPostino(), copia = join(data, 'copia.json');

// ---------- app ----------
let child, ws, last = 0; const replies = new Map(), errors = [];
const run = (...args) => spawn(exe, [...(installed ? [] : [root]), `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion', ...args], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_COPIA: copia, ...(postino && { GERMOGLIO_POSTA: postino.url }), ELECTRON_RUN_AS_NODE: undefined }, stdio: ['ignore', 'ignore', 'pipe'] });
async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const [page] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((p) => p.type === 'page' && p.url.startsWith('germoglio:'));
      ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
      ws.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.id) { replies.get(d.id)?.(d); replies.delete(d.id); }
        if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
        if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url ?? ''}`);
      };
      await send('Runtime.enable'); await send('Log.enable');
      if (await js("document.readyState === 'complete' && Boolean(window.Germoglio)")) return;
    } catch { /* non ancora pronta */ }
    await wait(500);
  }
  throw new Error('La pagina non si apre');
}
const send = (method, params = {}) => new Promise((r, x) => { const id = ++last; const late = setTimeout(() => x(new Error(`Nessuna risposta: ${method} ${params.expression ?? ''}`)), 15_000); replies.set(id, (d) => { clearTimeout(late); r(d); }); ws.send(JSON.stringify({ id, method, params })); });
async function js(code) {
  const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${code}))()`, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? code);
  return result.result.value;
}
async function until(code, text = code, times = 40) { for (let i = 0; i < times; i++) { if (await js(code)) return; await wait(400); } throw new Error(`Non succede: ${text}`); }
const has = (text) => until(`document.body.innerText.includes(${JSON.stringify(text)})`, text);
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); };
const fill = (q, v) => js(`document.querySelector(${JSON.stringify(q)}).value = ${JSON.stringify(v)}`);
async function shot(name) { const { result } = await send('Page.captureScreenshot', { format: 'png' }); if (result?.data) writeFileSync(join(out, `${name}.png`), Buffer.from(result.data, 'base64')); }
async function start(...args) { child = run(...args); child.stderr.on('data', (b) => { if (/Error|error:/.test(b) && !/gpu|cache|DevTools/i.test(b)) console.log(String(b).trim()); }); await connect(); }
/** Chiude come "Esci": uno spegnimento di colpo nei primi secondi perde la chiave con cui Windows cifra l'accesso. */
async function stop() {
  const gone = new Promise((r) => child.once('exit', r));
  try {
    const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl);
    await new Promise((r, x) => { main.onopen = r; main.onerror = x; });
    main.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
  } catch { child.kill(); }
  const late = setTimeout(() => { console.log('Non si è chiusa da sola'); child.kill(); }, 8000);
  await gone; clearTimeout(late); ws?.close(); await wait(500);
}
const queueEmpty = "JSON.parse(Nativo.leggi('coda')).azioni.length === 0";

try {
  step('prima apertura, senza server');
  await start(); await has('Un giardino tutto tuo'); await wait(1000); await shot('1-benvenuto');
  assert.equal(await js("typeof require + typeof process + Nativo.tipo()"), 'undefinedundefinedpc', 'la pagina non ha poteri di Windows');
  assert.equal(await js("fetch('https://example.com').then(() => 'aperta', () => 'chiusa')"), 'chiusa', 'la pagina non va in rete');
  errors.length = 0; // la riga sopra ne lascia uno, voluto
  assert.equal(await js("Nativo.leggi('impostazioni')"), '', 'le impostazioni non si leggono dalla pagina');
  await fill('#primo-nome', 'Anna'); await fill('#primo-giorno', '2'); await fill('#primo-mese', '7'); await click('#presentazioni .si'); await until("document.querySelector('#apri-abbina').textContent === 'Anna'", 'il nome senza server');
  await click('#apri-semina'); await fill('#nome-seme', 'Fuori'); await click('#pianta'); await has('Fuori');
  await wait(1500); await shot('2-giardino');

  step('chiusa e riaperta: il Germoglio resta');
  await stop(); await start(); await has('Fuori');

  if (!installed) {
    step('copia di sicurezza: salvata, poi riaperta');
    await click('#apri-abbina'); await wait(400); await shot('2-profilo-da-soli'); await click('[data-app=salva]'); await has('Copia salvata');
    await js("document.querySelector('#profilo').close()"); await click('#apri-semina'); await fill('#nome-seme', 'Dopo'); await click('#pianta'); await has('Dopo');
    await click('#apri-abbina'); await click('[data-app=apri]'); await has('Riaprire la copia?'); await shot('2-copia'); await click('[data-scelta=si]');
    await until("!document.body.innerText.includes('Dopo')", 'il giardino è quello della copia'); await has('Fuori');

    step('un amico lontano: amicizia, un dono, uno scambio');
    const leo = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, lastTick: Date.now() }), id = await postino.post.ask({ azione: 'iscrivi', nick: 'Leo' });
    const ask = (azione, more) => postino.post.ask({ ...id, azione, ...more }), rosa = makeEnvelope(leo, leo.plant({ name: 'Rosa', by: 'io' }).id);
    await click('#apri-semina'); await fill('#nome-seme', 'Dono'); await click('#pianta'); await has('Dono');
    await click('#apri-trasferimenti'); await click('[data-scambi]'); await click('[data-azione=codice]'); await until("document.querySelector('.codice')", 'codice amico'); await wait(300); await shot('2-scambi');
    const code = await js("document.querySelector('.codice').textContent");
    await fill('#codice-altrui', id.codice); await click('[data-azione=amico]'); await has('Aspetta la sua risposta');
    await ask('amicizia', { con: code, si: true });
    await click('#chiudi-scambi'); await click('#apri-trasferimenti'); await click('[data-scambi]'); await until("document.querySelector('#scambi-corpo').innerText.includes('Leo') && !document.querySelector('#scambi-corpo').innerText.includes('Aspetta la sua')", 'amici');
    const pick = (name) => js(`[...document.querySelectorAll('#scambi [data-germoglio]')].find((b) => b.innerText.includes('${name}')).click()`);
    await pick('Dono'); await wait(300); await shot('2-dona'); await click('[data-azione=manda]'); await has('Dono per Leo');
    assert.ok(await js("[...document.querySelectorAll('#scambi [data-germoglio]')].find((b) => b.innerText.includes('Dono')).disabled"), 'chi è promesso non si offre due volte');
    const gift = (await ask('stato')).proposte[0]; await ask('accetta', { id: gift.id }); await ask('visto', { id: gift.id });
    await click('#chiudi-scambi'); await click('#apri-trasferimenti'); await click('[data-scambi]'); await has('Dono adesso vive da Leo'); await click('#chiudi-scambi');
    await click('#apri-erbario'); await until("/Donat[oa] a Leo/.test(document.body.innerText)", 'donato a Leo'); await wait(300); await shot('2-erbario'); await js("[...document.querySelectorAll('#erbario .donati button')][0].click()"); await wait(500); await shot('2-pagina-donato'); await js("document.querySelector('#erbario').close()");
    // Leo propone uno scambio: Rosa per Viola.
    await click('#apri-semina'); await fill('#nome-seme', 'Viola'); await click('#pianta'); await has('Viola');
    const swap = randomHex(16); await ask('proponi', { id: swap, a: code, tipo: 'scambio', busta: rosa });
    await click('#apri-trasferimenti'); await click('[data-scambi]'); await click('[data-azione=rispondi]'); await wait(300); await shot('2-rispondi'); await pick('Viola'); await has('aspetta il suo sì');
    const answer = (await ask('stato')).proposte[0]; await ask('accetta', { id: swap, vista: answer.risposta.id }); await ask('visto', { id: swap });
    await click('#chiudi-scambi'); await click('#apri-trasferimenti'); await click('[data-scambi]'); await has('Leo ti ha mandato Rosa'); await click('#chiudi-scambi');
    await stop(); await start(); await has('Rosa'); assert.equal(await js("[...document.querySelectorAll('.vivo')].length"), 2);
  }

  step('entra nel giardino di casa');
  await startHome();
  await js("Nativo.cambiaIndirizzo('http://127.0.0.1:9')"); await click('#apri-abbina'); await fill('#indirizzo', `http://127.0.0.1:${port}`); await click('[data-app=indirizzo]'); await js("(document.querySelector('#profilo details').open = true)"); await wait(400); await shot('3-profilo');
  await click('[data-entra]'); await click('[data-modo=nuovo]');
  for (const [q, v] of [['#codice', await home.newCode()], ['#nickname', 'Prova'], ['#password', 'semi-di-zucca'], ['#ripeti', 'semi-di-zucca']]) await fill(q, v);
  await click('#conferma-abbina');
  await until("document.querySelector('#apri-abbina').textContent === 'Prova'", 'profilo creato');
  await until(queueEmpty, 'coda consegnata');
  await wait(1000); assert.deepEqual(creatures().map((c) => c.name).sort(), installed ? ['Fuori'] : ['Fuori', 'Rosa']);
  if (!installed) assert.deepEqual(home.garden.snapshot().donated.map((c) => `${c.name} a ${c.given.to}`).sort(), ['Dono a Leo', 'Viola a Leo'], 'anche il server sa chi è partito');
  assert.deepEqual(Object.values(home.garden.state.devices).map((d) => [d.name, d.kind]), [['PC', 'pc']]);
  assert.equal(await js("(Nativo.leggi('giardino') + JSON.stringify(localStorage)).includes('token')"), false, 'la pagina non vede il token');
  const settings = JSON.parse(readFileSync(join(data, 'giardino', 'impostazioni.json')));
  assert.ok(settings.token.length > 60 && !/^[\w-]{20,60}$/.test(Buffer.from(settings.token, 'base64').toString()), 'il token su disco è cifrato');

  step('server spento: si gioca, poi arriva tutto');
  await stopHome();
  await js("[...document.querySelectorAll('.vivo')].find((b) => /Fuori/.test(b.textContent + b.getAttribute('aria-label'))).click()"); await click('[data-fai=acqua]'); await wait(700); await shot('4-scheda');
  await click('[data-fai=gioca]'); await wait(500); await shot('5-giochi');
  await click('[data-gioco=lucciole]'); await click('#partita-testo .si'); await wait(3000); await shot('6-lucciole');
  await js('Germoglio.indietro()'); await has('In pausa'); await wait(300); await shot('6-pausa');
  await js('Germoglio.indietro()'); await until("!document.querySelector('#partita').open", 'la partita si chiude');
  await js("document.querySelector('#giochi').close()");
  await startHome(); assert.equal(water(), 0);
  await stop(); await start();
  await until(queueEmpty, 'coda consegnata al ritorno'); await wait(1000);
  assert.equal(water(), 1, 'l\'annaffiatura è arrivata a casa');
  assert.equal(await js("document.querySelector('#apri-abbina').textContent"), 'Prova', 'dopo il riavvio si resta nel profilo');

  if (!installed) {
    step('i suggerimenti: la pagina è solo di chi fa il gioco');
    await postino.post.ask({ azione: 'suggerimento', testo: 'Vorrei un laghetto <b>con le rane</b>', versione: '0.12.2 17', schermo: 'telefono' }); home.idee.at = -Infinity; await home.idee.guarda();
    await click('#apri-abbina'); await until("document.querySelector('[data-idee]')", 'il tasto nel profilo'); await wait(300); await shot('7-profilo'); await click('[data-idee]');
    await until("document.querySelector('#idee').open && document.querySelector('#idee-corpo').innerText.includes('<b>con le rane</b>')", 'il testo si vede così com\'è, senza diventare pagina'); await wait(400); await shot('7-suggerimenti');
    for (let i = 0; i < 40 && home.idee.vista().nuove; i++) await wait(100); assert.equal(home.idee.vista().nuove, 0, 'aperta la pagina, sono letti');
    await click('#idee [data-via]'); await has('Ancora nessun suggerimento'); assert.equal(home.idee.vista().voci.length, 0);
    await js("document.querySelectorAll('dialog[open]').forEach((d) => d.close())");
  }

  step('chiudere la finestra la nasconde, riaprire l\'app la riporta');
  // Come la X della finestra: Windows chiede di chiudere e l'app decide.
  spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${child.pid}).CloseMainWindow()`]); await until('document.hidden', 'finestra nascosta');
  assert.equal(child.exitCode, null, 'l\'app resta viva');
  const second = run(); let heard = ''; second.stderr.on('data', (d) => { heard += d; });
  await Promise.race([new Promise((r) => second.once('exit', r)), wait(15_000).then(() => { second.kill(); throw new Error(`La seconda copia resta aperta: ${heard}`); })]);
  await until('!document.hidden', 'finestra di nuovo visibile'); assert.notEqual(windowOf(), '0');

  step('sguardo periodico per gli avvisi');
  for (let i = 0; i < 60 && !existsSync(join(data, 'giardino', 'avvisi.json')); i++) await wait(500);
  assert.deepEqual(Object.values(JSON.parse(readFileSync(join(data, 'giardino', 'avvisi.json'))).fasi), creatures().map(() => 0));

  step('avvio nascosto, come all\'accensione del PC');
  await stop(); await start('--nascosto'); await wait(1500);
  assert.equal(windowOf(), '0', 'nessuna finestra visibile');
  assert.deepEqual(errors, [], 'nessun errore nella pagina');
  step('tutto a posto');
} catch (e) {
  console.error(e, errors);
  try { console.log(await js("JSON.stringify({ nascosta: document.hidden, coda: Nativo.leggi('coda'), abbinato: Nativo.abbinato(), casa: Nativo.indirizzo() })")); } catch { /* app chiusa */ }
  try { await shot('errore'); } catch { /* app chiusa */ }
  process.exitCode = 1;
}
try { await stop(); } catch { /* già chiusa */ }
try { await stopHome(); } catch { /* già spenta */ }
await postino?.close();
for (const d of [data, casa]) try { rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch { /* file ancora in uso */ }
process.exit();
