// Le immagini della pagina pubblica, dal gioco vero e in stagioni diverse: npm run gioco && node prova/vetrina.mjs
// Escono in prova/schermate/vetrina-*.jpg; le composizioni finali le fa vetrina-composta.mjs. Giardino finto, in una cartella temporanea.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gustiCibo } from '../../../giochi-server/comune/cura.js';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), solo = process.argv.slice(2);
/** Un giardino di tre adulti e un cucciolo, curati, con qualche arredo e l'orto avviato, alla data chiesta. */
function giardino(now) {
  const g = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Anna', createdAt: now, nascita: { g: 2, m: 11, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now });
  g.now = () => now;
  for (const name of ['Peggy', 'Leo', 'Rosa', 'Oliva']) { const c = g.plant({ name, seed: name.toLowerCase() }); for (let i = 1; i <= (name === 'Oliva' ? 4 : 50); i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; g.settle(c); c.bisogni = { at: now, linfa: 88, freschezza: 90, riposo: 84, allegria: 92 }; }
  const { piace } = gustiCibo(Object.values(g.state.creatures)[0].genome);
  g.state.cura = { rugiada: 180, semi: { ravanello: 2, zucca: 1 }, dispensa: { [piace]: 3, carota: 2, anguria: 5 }, orto: [{ seme: 'pomodoro', at: now - 6 * 3600e3 }, { seme: 'mais', at: now - 3 * 3600e3 }, { seme: 'fragola', at: now - 1.8e6, acqua: true }, null, null, null], arredi: { funghi: true, fontana: true, panchina: true, lanterna: true } };
  return g.state;
}
async function posa(nome, porta, quando, lavoro) {
  const data = mkdtempSync(join(tmpdir(), 'germoglio-vetrina-')), at = new Date(quando).getTime(); mkdirSync(join(data, 'giardino'), { recursive: true });
  writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: giardino(at) })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');
  const child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${porta}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
  let ws, n = 0; const replies = new Map(), send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
  const until = async (e) => { for (let i = 0; i < 60; i++) { if (await js(e)) return; await wait(250); } throw new Error(`Non succede: ${e}`); };
  try {
    for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const p = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((x) => x.url.startsWith('germoglio:')), w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
    ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const V = Date, s = ${at} - V.now(); window.Date = class extends V { constructor(...a) { a.length ? super(...a) : super(V.now() + s); } static now() { return V.now() + s; } }; }` });
    const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
    const pronta = async () => { await until("document.body?.classList.contains('dipinta') && document.querySelectorAll('.vivo').length === 4"); await wait(900); };
    const snap = async (come) => { await wait(500); writeFileSync(join(out, `vetrina-${come}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64')); };
    await lavoro({ send, js, until, size, pronta, snap, ricarica: async () => { await send('Page.reload'); await wait(800); await pronta(); } });
    console.log(nome);
  } finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(300); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
}
const pc = (k) => async (t) => { await t.size(1280, 800, 1.25); await t.ricarica(); await t.snap(k); };
const nudo = "document.head.insertAdjacentHTML('beforeend', '<style>#barra,#dove,#avviso,#regalo,#scheda,.vivo,#menu,body>nav{display:none!important}</style>')";
const POSE = {
  primavera: ['2027-04-14T11:00', pc('primavera')], estate: ['2027-07-09T19:40', pc('estate')], autunno: ['2027-10-09T16:30', pc('autunno')], inverno: ['2027-01-20T12:00', pc('inverno')], natale: ['2026-12-24T16:10', pc('natale')],
  sfondo: ['2027-04-14T11:00', async (t) => { await t.size(1600, 482, 1); await t.ricarica(); await t.js(nudo); await t.snap('sfondo'); }],
  telefono: ['2027-05-20T10:30', async (t) => {
    await t.size(390, 844, 2); await t.ricarica(); await t.snap('tel-giardino');
    await t.js("document.querySelector('.vivo').click()"); await t.snap('tel-scheda'); await t.js("document.querySelector('#scheda [data-fai=chiudi]')?.click()");
    await t.js("document.querySelector('#apri-cura').click()"); await wait(500); for (const k of ['orto', 'stagno', 'nido', 'mercatino']) { await t.js(`document.querySelector('#luogo-voci [data-luogo=${k}]').click()`); await wait(700); await t.snap(`tel-${k}`); }
  }],
};
await Promise.all(Object.entries(POSE).filter(([k]) => !solo.length || solo.includes(k)).map(async ([k, [q, f]], i) => { await wait(i * 700); await posa(k, 9371 + i, q, f); }));
process.exit(0);
