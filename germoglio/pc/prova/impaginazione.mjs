// Prova dell'impaginazione: apre ogni finestra su sei schermi e controlla che niente esca, si sovrapponga o resti tagliato.
// npm run gioco && node prova/impaginazione.mjs [porta=9347] [foto] [schermo ...] (piccolo telefono sdraiato tablet pc grande)
// Usa un giardino finto in una cartella temporanea: quello di chi usa il PC non si tocca.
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
const data = mkdtempSync(join(tmpdir(), 'germoglio-impagina-')), args = process.argv.slice(2), PORT = Number(args.find((a) => a.startsWith("porta="))?.slice(6) ?? 9347), foto = args.includes("foto");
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
const snap = async (name) => { await wait(400); writeFileSync(join(out, `impagina-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).result.data, 'base64')); };

const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
/** I difetti di quello che si vede adesso. Quello che scorre di suo può essere nascosto a metà. */
const DIFETTI = `(() => {
  const out = [], dialog = [...document.querySelectorAll('dialog[open]')].at(-1), radice = dialog ?? document.body, W = innerWidth, H = innerHeight, nome = (e) => (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName.toLowerCase()) + ' "' + (e.textContent ?? '').trim().replace(/\\s+/g, ' ').slice(0, 26) + '"';
  const scorre = (e, asse) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p)[asse]; if (s === 'auto' || s === 'scroll') return p; if (p === radice) break; } return null; };
  const visibile = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  if (dialog && dialog.scrollWidth > dialog.clientWidth + 1) out.push('la finestra scorre di lato: ' + dialog.scrollWidth + ' in ' + dialog.clientWidth);
  if (document.documentElement.scrollWidth > W + 1) out.push('la pagina scorre di lato');
  const cose = [...radice.querySelectorAll('button,input,select,textarea,h1,h2,h3,p,label,b,span,small,li,td,th')].filter((e) => !e.closest('#mondo,#dove,[aria-hidden=true],svg') && visibile(e) && (dialog || !e.closest('dialog')));
  for (const e of cose) {
    const r = e.getBoundingClientRect(), lato = scorre(e, 'overflowX'), alto = scorre(e, 'overflowY');
    if (!lato && (r.left < -1 || r.right > W + 1)) out.push('esce di lato: ' + nome(e) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    if (!alto && (r.top < -1 || r.bottom > H + 1)) out.push('esce sopra o sotto: ' + nome(e) + ' ' + Math.round(r.top) + '..' + Math.round(r.bottom) + ' su ' + H);
    const s = getComputedStyle(e); if (['hidden', 'clip'].includes(s.overflowX) && e.scrollWidth > e.clientWidth + 1 && e.textContent.trim()) out.push('testo tagliato: ' + nome(e) + ' ' + e.scrollWidth + ' in ' + e.clientWidth);
    if (!e.children.length && e.textContent.trim() && parseFloat(s.fontSize) < 13) out.push('scritta piccola: ' + nome(e) + ' ' + s.fontSize);
    if (e.tagName === 'BUTTON' && r.height < 36 && !e.disabled) out.push('tasto basso: ' + nome(e) + ' ' + Math.round(r.height));
  }
  const tasti = cose.filter((e) => ['BUTTON', 'INPUT', 'SELECT', 'H2', 'H3'].includes(e.tagName));
  const tagliati = (e) => { let r = e.getBoundingClientRect(), b = { l: r.left, t: r.top, r: r.right, b: r.bottom }; for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = p.getBoundingClientRect(); b = { l: Math.max(b.l, q.left), t: Math.max(b.t, q.top), r: Math.min(b.r, q.right), b: Math.min(b.b, q.bottom) }; } if (p === radice) break; } return b; };
  for (let i = 0; i < tasti.length; i++) for (let j = i + 1; j < tasti.length; j++) { const a = tasti[i], b = tasti[j]; if (a.contains(b) || b.contains(a)) continue; const p = tagliati(a), q = tagliati(b), x = Math.min(p.r, q.r) - Math.max(p.l, q.l), y = Math.min(p.b, q.b) - Math.max(p.t, q.t); if (x > 4 && y > 4) out.push('sovrapposti: ' + nome(a) + ' e ' + nome(b) + ' ' + Math.round(x) + 'x' + Math.round(y)); }
  return [...new Set(out)];
})()`;
const SCHERMI = { piccolo: [360, 640, 2], telefono: [412, 892, 2], sdraiato: [860, 400, 2], tablet: [800, 1280, 1.5], pc: [1280, 720, 1], grande: [1920, 1080, 1] };
const chiudi = () => js("(() => { for (let i = 0; i < 6 && document.querySelector('dialog[open]'); i++) { if (document.querySelector('#partita').open) { Germoglio.indietro(); Germoglio.indietro(); } [...document.querySelectorAll('dialog[open]')].at(-1)?.close(); } })()");
const premi = (q) => js(`document.querySelector(${JSON.stringify(q)}).click()`), scegli = () => js("[...document.querySelectorAll('.vivo')].find((b) => b.textContent.includes('Peggy')).click()");
const VISTE = {
  giardino: async () => {}, scheda: async () => { await scegli(); await wait(700); },
  giochi: () => premi('#apri-giochi'), regola: async () => { await premi('#apri-giochi'); await premi('[data-gioco=ninfee]'); }, trasferimenti: () => premi('#apri-trasferimenti'), erbario: () => premi('#apri-erbario'),
  ...Object.fromEntries(['viaggi', 'desideri', 'traguardi', 'ricordi'].map((v) => [v, async () => { await premi('#apri-viaggi'); await wait(200); await js(`document.querySelector('#viaggi-voci [data-voce=${v}]')?.click()`); await wait(300); }])),
  ...Object.fromEntries(['richieste', 'vassoio', 'semi', 'album'].map((l) => [`vivaio-${l}`, async () => { await premi('#apri-cura'); await wait(200); await js("document.querySelector('#luogo-voci [data-luogo=serra]')?.click()"); await wait(300); await premi('[data-l=vivaio]'); await wait(300); if (l !== 'richieste') await premi(`[data-pagina=${l === 'album' ? 'album' : 'vassoio'}]`); if (l === 'semi' && await js("Boolean(document.querySelector('[data-vi=prova]'))")) await premi('[data-vi=prova]'); await wait(300); }])),
  classifica: async () => { await premi('#apri-giochi'); await js("document.querySelector('[data-torneo=lista][aria-expanded=false]')?.click()"); },
  semina: () => premi('#apri-semina'), profilo: () => premi('#apri-abbina'),
  ...Object.fromEntries(['nido', 'orto', 'stagno', 'radura', 'serra', 'mercatino'].map((l) => [l, async () => { await premi('#apri-cura'); await wait(200); await js(`document.querySelector('#luogo-voci [data-luogo=${l}]')?.click()`); await wait(500); }])),
};
let male = 0;
try {
  await start(); const scelti = Object.keys(SCHERMI).filter((s) => !args.some((a) => a in SCHERMI) || args.includes(s));
  for (const s of scelti) {
    const [w, h, d] = SCHERMI[s]; await size(w, h, d); await wait(500);
    for (const [v, apri] of Object.entries(VISTE)) {
      await chiudi(); await js("Germoglio.indietro()"); try { await apri(); } catch (e) { console.log(`${s} ${v}: non si apre, ${e.message.split('\n')[0].slice(0, 160)}`); male++; continue; }
      await wait(350); const d2 = await js(DIFETTI); if (foto) await snap(`${s}-${v}`); if (d2.length) { male += d2.length; console.log(`${s} ${v} (${w}x${h})\n  ${d2.slice(0, 12).join('\n  ')}`); }
    }
  }
  assert.deepEqual(errors, []); console.log(male ? `Difetti: ${male}` : 'Tutto bene');
} finally { await stop(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(male ? 1 : 0);
