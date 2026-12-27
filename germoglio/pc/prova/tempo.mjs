// Prova del tempo e del tema: ogni cielo si disegna, il tema segue il sole o la scelta, girando lo schermo non restano monti tagliati.
// npm run gioco && node prova/tempo.mjs     Usa un giardino finto in una cartella temporanea.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { House } from '../../../giochi-server/comune/house.js';

const root = fileURLToPath(new URL('..', import.meta.url)), data = mkdtempSync(join(tmpdir(), 'germoglio-tempo-')), PORT = 9348, wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);
const now = Date.now(), garden = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now }); garden.plant({ name: 'Peggy', seed: 'peggy' });
mkdirSync(join(data, 'giardino'), { recursive: true }); writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: garden.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');
const child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
let ws, n = 0; const replies = new Map(), errors = [];
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e) => { for (let i = 0; i < 40; i++) { if (await js(e)) return; await wait(250); } throw new Error(`Non succede: ${what}`); };
const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
let orologio = null; const alle = async (quando) => { if (orologio) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: orologio }); const s = new Date(quando).getTime() - Date.now(); orologio = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const V = Date; window.Date = class extends V { constructor(...a) { a.length ? super(...a) : super(V.now() + ${s}); } static now() { return V.now() + ${s}; } }; }` })).result.identifier; await send('Page.reload'); await wait(700); await until("document.querySelectorAll('.vivo').length === 1 && document.body.classList.contains('dipinta')", 'il giardino si apre'); };
const tema = () => js('document.documentElement.dataset.tema');
try {
  for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.url.startsWith('germoglio:')), w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  await send('Runtime.enable'); await send('Page.enable'); await size(1280, 800);
  step('il tema segue il sole: d\'estate alle 20 è chiaro, d\'inverno alle 18 è già scuro');
  await alle('2027-06-21T20:00'); assert.equal(await tema(), 'chiaro'); assert.equal(await js('document.body.dataset.ora'), 'sera');
  await alle('2026-12-21T18:00'); assert.equal(await tema(), 'scuro'); assert.equal(await js('document.body.dataset.ora'), 'notte');
  step('e la scelta della persona vince, anche dopo aver riaperto');
  await js("document.querySelector('#apri-abbina').click()"); await js("document.querySelector('button[data-tema=chiaro]').click()"); assert.equal(await tema(), 'chiaro'); assert.equal(await js("document.querySelector('button[data-tema=chiaro]').getAttribute('aria-pressed')"), 'true');
  const contrasto = await js("(() => { const v = (n) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(n); c.fillRect(0, 0, 1, 1); const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, k = (a, b) => { const [x, y] = [v(a), v(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }; return ['--linfa', '--nebbia', '--foglia', '--sole', '--errore', '--acqua'].flatMap((a) => ['--bosco', '--muschio'].map((b) => [a + b, Math.round(k(a, b) * 10) / 10])); })()");
  for (const [quale, k] of contrasto) assert.ok(k >= 4.5, `si legge male: ${quale} ${k}`);
  await alle('2026-12-21T18:00'); assert.equal(await tema(), 'chiaro'); await js("import('/tema.js').then((m) => m.scegliTema('auto'))"); assert.equal(await tema(), 'scuro');
  step('ogni cielo ha i suoi pezzi, e finito il maltempo spariscono');
  const cieli = await js("(async () => { const m = await import('/meteo.js'), d = document.querySelector('#dietro'), f = document.querySelector('#meteo'), out = {}; for (const [c, w] of [['pioggia'], ['temporale'], ['neve'], ['vento'], ['nebbia'], ['sereno', 'foglie'], ['sereno', 'petali'], ['sereno', 'lucciole'], ['sereno', 'arcobaleno'], ['sereno', 'stelle'], ['sereno']]) { m.showWeather({ condition: c, wonder: w ?? null }, d, f, { ora: 'giorno', tempo: c, afa: false }); out[w ?? c] = [f.children.length, d.children.length - d.querySelectorAll('.nuvola').length]; } return out; })()"); console.log(JSON.stringify(cieli));
  for (const [k, [davanti, dietro]] of Object.entries(cieli)) if (k === 'sereno') assert.deepEqual([davanti, dietro], [0, 0]); else assert.ok(k === 'stelle' ? dietro > 0 : davanti > 0, k); assert.equal(cieli.temporale[1], 4, 'due fulmini col loro bagliore');
  step('girando lo schermo il quadro vecchio sparisce subito e torna intero');
  await size(412, 892); await until("document.body.classList.contains('dipinta') && document.querySelector('#fondali canvas').offsetWidth >= innerWidth", 'in piedi'); await wait(500);
  await size(892, 412); await wait(120); assert.equal(await js("document.body.classList.contains('dipinta')"), false, 'mentre ridipinge non si vede quello tagliato');
  await until("document.body.classList.contains('dipinta')", 'sdraiato'); assert.ok(await js("[...document.querySelectorAll('#fondali canvas')].every((c) => c.offsetWidth >= innerWidth)"), 'i monti arrivano da un bordo all\'altro');
  assert.deepEqual(errors, []); console.log('Tutto bene');
} finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(300); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
