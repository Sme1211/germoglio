// Il trasloco dal server di casa al dispositivo, con la finestra vera: server acceso, spento, e app chiusa a metà.
// npm run gioco && node prova/trasloco.mjs [server=cartella di un altro giochi-server, per esempio della 1.0.0] [porta=9385]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), option = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const server = resolve(option('server', join(root, '../../giochi-server'))), PORT = Number(option('porta', 9385)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const { createApp } = await import(pathToFileURL(join(server, 'src/server.js')));
const base = mkdtempSync(join(tmpdir(), 'germoglio-trasloco-')), wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`), errors = [];

async function giro(nome, prova) {
  const dir = join(base, nome, 'casa'), data = join(base, nome, 'app'); mkdirSync(dir, { recursive: true });
  const home = await createApp({ dir, log: () => {} }), port = await new Promise((ok) => { home.server.listen(0, '127.0.0.1', () => ok(home.server.address().port)); });
  let child, ws, n = 0, spento = false; const replies = new Map();
  const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
  const until = async (e, what = e) => { for (let i = 0; i < 60; i++) { if (await js(e)) return; await wait(250); } throw new Error(`Non succede: ${what}. Si legge: ${await js('document.body.innerText.slice(0, 600)')}`); };
  const click = async (q) => { await until(`Boolean(document.querySelector(${JSON.stringify(q)}))`, q); await js(`document.querySelector(${JSON.stringify(q)}).click()`); };
  const fill = (q, v) => js(`(document.querySelector(${JSON.stringify(q)}).value = ${JSON.stringify(v)}, true)`), has = (t) => until(`document.body.innerText.includes(${JSON.stringify(t)})`, t);
  const apri = async () => {
    child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' }); ws = null;
    for (let i = 0; i < 60 && !ws; i++) { await wait(300); try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.url.startsWith('germoglio:')), w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
    ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
    await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }); await until("Boolean(window.Germoglio) && document.readyState === 'complete'", 'si apre');
  };
  // Si chiude con le buone: altrimenti Windows non fa in tempo a scrivere la chiave con cui è cifrato il token.
  const chiudi = async () => {
    if (child.exitCode !== null || child.signalCode) return;
    const via = new Promise((r) => child.once('exit', r)), tardi = setTimeout(() => child.kill(), 8000);
    try { const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(), b = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r, x) => { b.onopen = r; b.onerror = x; }); b.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child.kill(); }
    await via; clearTimeout(tardi); await wait(400);
  };
  const spegni = async () => { if (spento) return; spento = true; await home.close?.(); if (home.server.listening) await new Promise((ok) => { home.server.close(ok); home.server.closeAllConnections(); }); };
  const giardino = () => js("JSON.parse(Nativo.leggi('giardino'))"), foto = async (f) => { await wait(400); writeFileSync(join(out, `trasloco-${f}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64')); };
  const semina = async (x) => { await click('#apri-semina'); await fill('#nome-seme', x); await click('#pianta'); await has(x); };
  const libera = () => js("(document.querySelectorAll('dialog[open]').forEach((d) => d.close()), true)");
  try {
    await apri(); await fill('#primo-nome', 'Anna'); await fill('#primo-giorno', '2'); await fill('#primo-mese', '7'); await click('#presentazioni .si'); await wait(500); await libera();
    await js(`Nativo.cambiaIndirizzo('http://127.0.0.1:${port}')`); await click('#apri-abbina'); await until("Boolean(document.querySelector('#profilo details'))"); await js("(document.querySelector('#profilo details').open = true)"); await click('[data-entra]'); await click('[data-modo=nuovo]');
    for (const [q, v] of [['#codice', await home.newCode()], ['#nickname', 'Prova'], ['#password', 'semi-di-zucca'], ['#ripeti', 'semi-di-zucca']]) await fill(q, v);
    await click('#conferma-abbina'); await until("document.querySelector('#apri-abbina').textContent === 'Prova'", 'profilo creato');
    await semina('Uno'); await semina('Due'); for (let i = 0; i < 60 && Object.keys(home.garden.state.creatures).length < 2; i++) await wait(200);
    // "Due" se lo porta in giro un altro schermo della stessa persona, che resta sul server.
    const due = home.garden.list().find((c) => c.name === 'Due'), mio = Object.values(home.garden.state.devices)[0];
    home.garden.state.devices.altro = { id: 'altro', name: 'Online', kind: 'browser', player: mio.player, createdAt: Date.now(), days: {} }; home.garden.move(due.id, 'con-me', home.garden.state.devices.altro);
    await chiudi(); { const f = join(data, 'giardino', 'giardino.json'), d = JSON.parse(readFileSync(f, 'utf8')); delete d.proposto; writeFileSync(f, JSON.stringify(d)); } // come il giorno dopo
    const prima = () => JSON.stringify(Object.values(home.garden.state.creatures).map((c) => [c.name, c.genome.seed, c.plantedAt]));
    await prova({ home, js, until, click, has, giardino, apri, chiudi, spegni, foto, libera, prima, semina });
    // Comune a tutti: dopo il trasloco si gioca da soli, anche chiudendo e riaprendo.
    await spegni(); await chiudi(); await apri(); await until("document.querySelectorAll('.vivo').length === 2", 'due Germogli'); await wait(3500);
    assert.equal(await js("Boolean(document.querySelector('dialog[open] [data-scelta]'))"), false, 'la domanda non torna');
    let g = await giardino(); assert.equal(await js('Nativo.abbinato()'), false); assert.deepEqual(Object.keys(g.stato.devices), [g.mia]); assert.equal(g.io, null);
    assert.deepEqual(Object.values(g.stato.creatures).map((c) => [c.name, c.place]).sort(), [['Due', 'giardino'], ['Uno', 'giardino']]); assert.equal(g.stato.players[g.stato.devices[g.mia].player].nick, 'Prova'); assert.ok(Object.keys(g.stato.collection).length > 0);
    await libera(); await semina('Tre'); g = await giardino(); assert.equal(Object.keys(g.stato.creatures).length, 3);
    await click('#apri-abbina'); await has('Copia di sicurezza'); assert.equal(await js("Boolean(document.querySelector('#indirizzo'))"), false, 'il server non si propone più'); await foto(`${nome}-profilo`);
  } catch (e) { console.error(nome, e); process.exitCode = 1; } finally { await chiudi().catch(() => {}); await spegni().catch(() => {}); }
}

step('server acceso: si allinea un\'ultima volta, poi tutto resta qui');
await giro('acceso', async ({ js, click, has, apri, foto, prima, home, giardino }) => {
  const era = prima(); await apri(); assert.equal(await js('Nativo.abbinato()'), true, 'ancora collegato'); await has('Il giardino si trasferisce qui'); await foto('domanda');
  await click('[data-scelta=no]'); await click('#apri-abbina'); await has('Il server di casa non serve più'); await click('[data-app=trasloca]'); await click('[data-scelta=si]');
  await has('Trasloco finito'); await has('2 Germogli vivono'); assert.equal((await js('document.body.innerText')).includes('non rispondeva'), false); await foto('finito'); await click('[data-scelta=no]');
  assert.equal(prima(), era, 'sul server non cambia niente'); assert.equal(home.garden.list().length, 2); assert.equal((await giardino()).trasloco > 0, true);
});
step('server spento: basta la copia che c\'è qui');
await giro('spento', async ({ js, click, has, apri, spegni }) => { await spegni(); await apri(); assert.equal(await js('Nativo.abbinato()'), true, 'ancora collegato'); await has('Il giardino si trasferisce qui'); await click('[data-scelta=si]'); await has('Trasloco finito'); await has('Il server non rispondeva'); await click('[data-scelta=no]'); });
step('app chiusa a metà: alla riapertura il trasloco si completa');
await giro('meta', async ({ js, apri }) => { await apri(); assert.equal(await js('Nativo.abbinato()'), true); await js('Nativo.esci()'); });
if (errors.length) { console.error(errors); process.exitCode = 1; }
rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); console.log(process.exitCode ? 'trasloco: ERRORI' : 'trasloco: ok'); process.exit();
