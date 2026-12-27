// Prova della stampa 3D dentro l'app per PC vera: npm run gioco && node prova/statuina.mjs cartella-dove-salvare
// I file 3MF restano nella cartella, per aprirli con lo slicer. Il giardino è finto, in una cartella temporanea.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-stampa-')), pezzi = resolve(process.argv[2] ?? join(tmpdir(), 'germoglio-pezzi')), PORT = 9347; mkdirSync(pezzi, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const now = Date.now(), garden = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now });
for (const name of ['Peggy', 'Leo', 'Rosa', 'Ugo']) { const c = garden.plant({ name, seed: name.toLowerCase() }); for (let i = 1; i <= 50; i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; garden.settle(c); }
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: garden.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');

let child, ws, n = 0; const replies = new Map(), errors = [];
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 160) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(250); } await snap('errore'); throw new Error(`Non succede: ${what}`); };
const snap = async (name) => { await wait(300); writeFileSync(join(out, `stampa-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64')); };
const click = (q) => js(`document.querySelector(${JSON.stringify(q)}).click()`), ready = () => until("document.querySelector('[data-salva]') && !document.querySelector('[data-salva]').disabled", 'pezzo pronto');

try {
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_COPIA: join(pezzi, 'copia.json') }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(500); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable'); await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 4', 'il giardino si apre'); await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 1000, deviceScaleFactor: 1, mobile: false });
  for (const [name, pezzo, colori] of [['Peggy', 'portachiavi', 4], ['Peggy', 'statuina', 1], ['Leo', 'medaglia', 3], ['Leo', 'statuina', 3], ['Rosa', 'portachiavi', 4], ['Rosa', 'statuina', 1], ['Ugo', 'portachiavi', 4], ['Ugo', 'statuina', 2]]) {
    await js("document.querySelectorAll('dialog[open]').forEach((d) => d.close())"); await click('#apri-erbario'); await until("document.querySelector('#erbario .album button')", 'erbario');
    await js(`[...document.querySelectorAll('#erbario .album button')].find((b) => b.textContent.includes('${name}')).click()`); await until("document.querySelector('[data-stampa]')", 'tasto'); await click('[data-stampa]'); await ready();
    const t = Date.now(); await click(`[data-pezzo=${pezzo}]`); await ready(); await click(`[data-colori="${colori}"]`); await wait(80); await ready(); const took = Date.now() - t; await snap(`${name}-${pezzo}`.toLowerCase());
    const alto = await js("document.querySelector('[data-alto][aria-pressed=true]').dataset.alto"), file = join(pezzi, `${name.toLowerCase()}-${pezzo}-${alto}mm.3mf`); rmSync(file, { force: true }); await click('[data-salva]'); for (let i = 0; i < 120 && !existsSync(file); i++) await wait(250);
    assert.ok(existsSync(file), `${file} salvato`); await wait(300); console.log(name, pezzo, colori, `${took} ms`, `${Math.round(readFileSync(file).length / 1024)} KB`, await js("document.querySelector('#stampa-corpo [role=status]').textContent")); await wait(200);
  }
  assert.deepEqual(errors, []); console.log('Tutto bene');
} catch (e) { console.error(e, errors); process.exitCode = 1; }
try { const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; }); main.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child?.kill(); }
await wait(1500); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); process.exit();
