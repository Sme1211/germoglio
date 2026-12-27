// Il catalogo: ogni disegno dell'app, uno accanto all'altro e ingrandito, per vedere se qualcuno è rimasto piatto.
// npm run gioco && node prova/catalogo.mjs [ora] -> prova/schermate/catalogo-*.jpg
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARREDI, CIBI, gustiCibo } from '../../../giochi-server/comune/cura.js';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';
const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-catalogo-')), args = process.argv.slice(2), PORT = Number(args.find((a) => a.startsWith("porta="))?.slice(6) ?? 9356), ora = args.find((a) => ["alba", "sera", "notte"].includes(a)) ?? "giorno";
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);

// ---------- un giardino con tre adulti e un cucciolo, un po' trascurati ----------
const now = Date.now(), garden = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now });
for (const name of ['Peggy', 'Leo', 'Rosa', 'Oliva', 'Timo']) { const c = garden.plant({ name, seed: name.toLowerCase() }); for (let i = 1; i <= 50; i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; garden.settle(c); }
garden.plant({ name: 'Mimosa', seed: 'mimosa' });
const [peggy, leo] = Object.values(garden.state.creatures);
peggy.bisogni = { at: now, linfa: 30, freschezza: 15, riposo: 40, allegria: 50 }; leo.bisogni = { at: now, linfa: 60, freschezza: 90, riposo: 22, allegria: 80 };
const { piace } = gustiCibo(peggy.genome);
garden.state.cura = { rugiada: 400, semi: { ravanello: 2, zucca: 1 }, dispensa: { [piace]: 3, carota: 2, anguria: 5 }, orto: [{ seme: 'pomodoro', at: now - 6 * 3600e3 }, { seme: 'mais', at: now - 3 * 3600e3 }, { seme: 'fragola', at: now - 1.8e6, acqua: true }, null, null, null], arredi: Object.fromEntries(Object.keys(ARREDI).filter((k) => k !== 'mulino').map((k) => [k, k !== 'arco'])) };
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: garden.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');

// ---------- app ----------
let child, ws, n = 0; const replies = new Map(), errors = [];
async function start() {
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, "--disable-features=CalculateNativeWinOcclusion", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(500); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable'); await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 6', 'il giardino si apre');
}
async function stop() { const gone = new Promise((r) => child.once('exit', r)); try { const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; }); main.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child.kill(); } const late = setTimeout(() => child.kill(), 8000); await gone; clearTimeout(late); await wait(500); }
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(250); } await snap('errore'); throw new Error(`Non succede: ${what}. Avviso: ${await js("document.querySelector('#luogo-errore').textContent")}`); };
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); };
const snap = async (name) => { await wait(400); writeFileSync(join(out, `catalogo-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).result.data, 'base64')); };

const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const PAGINE = {
  arredi: [200, 7, "Object.entries(D.ARREDO)"], cose: [190, 7, "[...Object.entries(D.VERDURE), ...Object.keys(D.TAZZA).map((k) => [k, D.tisana(k)]), ...['ravanello', 'zucca'].map((k) => ['semi ' + k, D.SEMI(k)]), ...[0, 0.3, 0.6, 0.9, 1].map((q) => ['pianta ' + q, D.pianta('pomodoro', q, q > 0.5)]), ['posto', D.pianta(null, 0)], ...Object.entries(D.BISOGNO), ['goccia', D.GOCCIA], ...Object.entries(D.VOCI_LUOGHI)]"],
  giochi: [190, 5, "Object.entries(G.ICONS)"],
  figure: [190, 7, "Object.entries(F.FIGURE).map(([k, [, s]]) => [k, s])"],
  fondali: [560, 2, "['orto', 'stagno', 'nido', 'radura', 'serra', 'mercatino'].map((k) => [k, D.FONDALI[k]()])"],
};
try {
  await start(); await size(1450, 1000);
  // I giochi usano le figure come immagini: lì un disegno scritto male non si vede, e nessuno lo dice.
  const rotte = await js(`(async () => { const { FIGURE } = await import('/figure.js'), { illuminaSvg } = await import('/comune/luce.js'), male = []; for (const [k, [, s]] of Object.entries(FIGURE)) { const testo = illuminaSvg(s).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), e = new DOMParser().parseFromString(testo, 'image/svg+xml').querySelector('parsererror'); if (e) male.push(k + ': ' + e.textContent.slice(0, 200)); } return male; })()`);
  for (const r of rotte) console.log('ROTTA ' + r);
  for (const [nome, [lato, colonne, cose]] of Object.entries(PAGINE)) {
    const alto = await js(`(async () => { const D = { ...await import('/luoghi-disegni.js'), ...await import('/arredi-disegni.js') }, G = await import('/giochi-icone.js'), F = await import('/figure.js'), { illuminaSvg } = await import('/comune/luce.js'); document.querySelector('#catalogo')?.remove(); const tutto = document.createElement('div'); tutto.id = 'catalogo'; document.body.append(tutto);
      tutto.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;overflow:auto;height:auto;gap:10px;padding:10px;align-content:start;background:#87a08a;grid-template-columns:repeat(${colonne},1fr);width:1430px;color:#0a140f;font-size:14px;text-align:center';
      tutto.innerHTML = ${cose}.map(([n, s]) => '<div><div class="cella" style="position:relative;height:${lato}px">' + (typeof s === 'string' ? illuminaSvg(s, '${ora}') : '') + '</div>' + n + '</div>').join(''); for (const s of document.querySelectorAll('.cella>svg')) s.style.cssText = 'width:100%;height:100%;overflow:hidden'; return tutto.scrollHeight; })()`);
    await size(1450, Math.min(3000, alto + 20)); await snap(nome);
  }
  assert.deepEqual(errors, []); assert.deepEqual(rotte, []); console.log('Catalogo pronto');
} finally { await stop(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
