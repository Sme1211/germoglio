// Prova della copia di sicurezza come la vive chi disinstalla: un'app piena salva, un'app vuota riapre e ritrova tutto.
// npm run gioco && node prova/copia.mjs     Due giardini finti in cartelle temporanee.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { House } from '../../../giochi-server/comune/house.js';

const root = fileURLToPath(new URL('..', import.meta.url)), base = mkdtempSync(join(tmpdir(), 'germoglio-copia-')), file = join(base, 'copia.json'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`), errors = [];
/** Apre l'app su una cartella; run riceve gli attrezzi per guidarla. */
async function app(nome, PORT, run) {
  const data = join(base, nome); mkdirSync(data, { recursive: true });
  const child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_COPIA: file }, stdio: 'ignore' }); let ws, n = 0; const replies = new Map();
  try {
    for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.url.startsWith('germoglio:')), w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
    ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
    const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
    const until = async (e, what = e) => { for (let i = 0; i < 40; i++) { if (await js(e)) return; await wait(250); } throw new Error(`Non succede: ${what}`); };
    const click = async (q) => { await until(`Boolean(document.querySelector(${JSON.stringify(q)}))`, q); await js(`document.querySelector(${JSON.stringify(q)}).click()`); };
    await send('Runtime.enable'); await until("Boolean(window.Germoglio) && document.readyState === 'complete'", 'si apre');
    await run({ js, until, click, has: (t) => until(`document.body.innerText.includes(${JSON.stringify(t)})`, t) });
  } finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(400); }
}
const now = Date.now(), garden = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now }); garden.plant({ name: 'Peggy', seed: 'peggy' });
const vecchia = join(base, 'vecchia', 'giardino'); mkdirSync(vecchia, { recursive: true });
for (const [f, d] of Object.entries({ giardino: { mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: garden.state }, visto: 9999 })) writeFileSync(join(vecchia, `${f}.json`), JSON.stringify(d));
try {
  step('app piena: si scrive l\'indirizzo di casa e si salva la copia');
  await app('vecchia', 9351, async ({ js, click, has, until }) => { await js("Nativo.cambiaIndirizzo('http://127.0.0.1:9')"); await click('#apri-abbina'); await until("Boolean(document.querySelector('#indirizzo'))", 'il profilo'); await js("(document.querySelector('#indirizzo').value = 'http://192.168.1.20', document.querySelector('[data-app=indirizzo]').click())"); await has('Indirizzo salvato'); await click('[data-app=salva]'); await has('Copia salvata'); });
  const testo = readFileSync(file, 'utf8'); assert.ok(existsSync(file) && !/segret|AIza|token/i.test(testo), 'nella copia non ci sono chiavi');
  step('app appena installata: "Riapri una copia" alla prima schermata');
  await app('nuova', 9352, async ({ js, click, has, until }) => {
    await click('[data-p=copia]'); await has('il giardino è quello della copia'); await has('Peggy'); await wait(600);
    await click('#apri-abbina'); await until("Boolean(document.querySelector('#indirizzo'))", 'il profilo'); assert.equal(await js("document.querySelector('#indirizzo').value"), 'http://192.168.1.20');
  });
  step('le copie vecchie si aprono ancora: quella col solo giardino e quella con dati che non servono più');
  const { indirizzo, luogo, ...prima } = JSON.parse(testo); assert.ok(indirizzo); writeFileSync(file, JSON.stringify(prima));
  await app('terza', 9353, async ({ click, has }) => { await click('[data-p=copia]'); await has('il giardino è quello della copia'); await has('Peggy'); });
  writeFileSync(file, JSON.stringify({ ...JSON.parse(testo), vecchio: { v: 1, note: [{ id: 'a', testo: 'x' }] } }));
  await app('quarta', 9354, async ({ click, has }) => { await click('[data-p=copia]'); await has('il giardino è quello della copia'); await has('Peggy'); });
  assert.deepEqual(errors, []); console.log('Tutto bene');
} finally { rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
