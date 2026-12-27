// Prova degli avvisi di versione nuova, con una pagina finta: npm run gioco && node prova/versioni.mjs
// Usa un giardino finto in una cartella temporanea: quello di chi usa il PC non si tocca, e la pagina vera non viene mai chiamata.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-versioni-')), PORT = 9349;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);

let foglio = { pc: { nome: '99.0.0', url: 'http://altrove/x.exe', novita: ['Neve sul mulino', '<b>niente codice</b>'] } }, chieste = [];
const pagina = http.createServer((q, r) => { chieste.push(q.url); if (!foglio) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(foglio)); });
await new Promise((ok) => pagina.listen(0, '127.0.0.1', ok));

let child, ws, n = 0; const replies = new Map(), errors = [];
async function start() {
  ws = null;
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_VERSIONI: `http://127.0.0.1:${pagina.address().port}/` }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(500); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  if (!ws) throw new Error('La finestra non si apre');
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  await send('Runtime.enable'); await until('Boolean(window.Germoglio)');
}
async function stop() { const gone = new Promise((r) => child.once('exit', r)); try { const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; }); main.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child.kill(); } const late = setTimeout(() => child.kill(), 8000); await gone; clearTimeout(late); ws?.close(); await wait(500); }
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const snap = async (name) => { await wait(400); writeFileSync(join(out, `versioni-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).result.data, 'base64')); };
const until = async (e, what = e) => { for (let i = 0; i < 40; i++) { if (await js(e)) return; await wait(250); } await snap('errore'); throw new Error(`Non succede: ${what}`); };
const has = (t) => until(`document.body.innerText.includes(${JSON.stringify(t)})`, t);
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s})`, q); await js(`document.querySelector(${s}).click()`); };
const fill = (q, v) => js(`document.querySelector(${JSON.stringify(q)}).value = ${JSON.stringify(v)}`);
const aperta = () => js("document.querySelector('#novita').open"), segno = () => js("document.querySelector('#apri-abbina').dataset.attese");

try {
  step('primo avvio: prima ci si presenta, poi arriva la versione nuova');
  await start(); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }); await has('Un giardino tutto tuo'); assert.equal(await aperta(), false, 'la finestra non copre la presentazione');
  await fill('#primo-nome', 'Anna'); await fill('#primo-giorno', '2'); await fill('#primo-mese', '7'); await click('#presentazioni .si');
  await has('È uscito Germoglio 99.0.0'); await has('<b>niente codice</b>'); await has('Apri la pagina'); assert.equal(await segno(), '1'); await snap('telefono');
  assert.deepEqual([...new Set(chieste)], ['/latest/download/aggiornamenti.json'], 'chiede solo il foglio');
  step('chiusa e riaperta: non insiste, ma resta segnata nel profilo');
  await click('#chiudi-novita'); await stop(); await start(); await wait(4000); assert.equal(await aperta(), false); assert.equal(await segno(), '1');
  await click('#apri-abbina'); await has('È uscita la 99.0.0'); await js("document.querySelector('[data-app=cerca]').scrollIntoView({ block: 'center' })"); await snap('profilo'); await click('[data-app=cerca]'); await has('È uscito Germoglio 99.0.0'); await click('#chiudi-novita');
  step('niente di nuovo, e pagina irraggiungibile');
  foglio = { pc: { nome: '0.0.1' } }; await click('[data-app=cerca]'); await has("Hai già l'ultima versione"); await until("document.querySelector('#apri-abbina').dataset.attese === ''", 'il segno sparisce');
  foglio = null; await click('[data-app=cerca]'); await has('Non riesco a controllare');
  assert.deepEqual(errors, []); step('tutto a posto');
} catch (e) { console.error(e); process.exitCode = 1; }
await stop(); pagina.close(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); process.exit();
