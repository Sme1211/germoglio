// Prova degli oggetti da spostare e della casella dei suggerimenti, dentro l'app per PC vera: npm run gioco && node prova/disponi.mjs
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
import { startPostino } from '../../../giochi-server/postino/locale.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-disponi-')), PORT = 9358;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);

// ---------- un giardino con tre adulti e un cucciolo, un po' trascurati ----------
const now = Date.now(), garden = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now });
for (const name of ['Peggy', 'Leo', 'Rosa']) { const c = garden.plant({ name, seed: name.toLowerCase() }); for (let i = 1; i <= 50; i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; garden.settle(c); }
garden.plant({ name: 'Mimosa', seed: 'mimosa' });
const [peggy, leo] = Object.values(garden.state.creatures);
peggy.bisogni = { at: now, linfa: 30, freschezza: 15, riposo: 40, allegria: 50 }; leo.bisogni = { at: now, linfa: 60, freschezza: 90, riposo: 22, allegria: 80 };
const { piace } = gustiCibo(peggy.genome);
garden.state.cura = { rugiada: 400, semi: { ravanello: 2, zucca: 1 }, dispensa: { [piace]: 3, carota: 2, anguria: 5 }, orto: [{ seme: 'pomodoro', at: now - 6 * 3600e3 }, { seme: 'mais', at: now - 3 * 3600e3 }, { seme: 'fragola', at: now - 1.8e6, acqua: true }, null, null, null], arredi: Object.fromEntries(Object.keys(ARREDI).filter((k) => k !== 'mulino').map((k) => [k, k !== 'arco'])) };
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: garden.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');

const posta = await startPostino();

// ---------- app ----------
let child, ws, n = 0; const replies = new Map(), errors = [];
async function start() {
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_POSTA: posta.url }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(500); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable'); await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 4', 'il giardino si apre');
}
async function stop() { const gone = new Promise((r) => child.once('exit', r)); try { const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; }); main.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child.kill(); } const late = setTimeout(() => child.kill(), 8000); await gone; clearTimeout(late); await wait(500); }
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(250); } await snap('errore'); throw new Error(`Non succede: ${what}. Avviso: ${await js("document.querySelector('#luogo-errore').textContent")}`); };
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); };
const snap = async (name) => { await wait(400); writeFileSync(join(out, `disponi-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).result.data, 'base64')); };
const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const saved = () => JSON.parse(readFileSync(join(data, 'giardino', 'giardino.json'), 'utf8')).stato, one = (name) => Object.values(saved().creatures).find((c) => c.name === name);

const mouse = (type, [x, y]) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const dove = (k) => js(`(() => { const r = document.querySelector('#arredi [data-cosa=${k}]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.bottom]; })()`), posti = () => saved().cura.posti ?? {};
const porta = async (k) => { await js(`(() => { const v = document.querySelector('#vista'), r = document.querySelector('#arredi [data-cosa=${k}]').getBoundingClientRect(); v.scrollTo({ left: v.scrollLeft + r.left + r.width / 2 - innerWidth / 2, behavior: 'instant' }); })()`); await wait(300); };
const trascina = async (k, dx, dy) => { const [x, y] = await dove(k); await mouse('mousePressed', [x, y]); for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', [x + dx * i / 8, y + dy * i / 8]); await wait(16); } await mouse('mouseReleased', [x + dx, y + dy]); await wait(300); };
const sistema = () => js("document.body.classList.contains('sistema')");

try {
  await start(); await size(412, 780, 2); await wait(1200);
  step('dal Mercatino si passa a sistemare il giardino');
  await click('#apri-cura'); await click('#luogo-voci [data-luogo=mercatino]'); await click('[data-banco=arredi]'); await wait(300); await snap('mercatino'); await click('[data-l=disponi]');
  await until("document.body.classList.contains('sistema') && !document.querySelector('#luogo').open && !document.querySelector('#disponi').hidden", 'si comincia');
  step('un oggetto si trascina e resta dove lo metti');
  await porta('panchina'); const a = await dove('panchina'); await trascina('panchina', -70, 60); const b = await dove('panchina');
  assert.ok(Math.abs(b[0] - a[0] + 70) < 6, `segue il dito di lato: ${a} -> ${b}`); assert.ok(Math.abs(b[2] - a[2] - 60) < 22, `segue il dito in basso: ${a} -> ${b}`); assert.ok(posti().panchina, 'salvato'); await snap('trascinata');
  await porta('mongolfiera'); await trascina('mongolfiera', 60, 400); assert.equal(posti().mongolfiera[1], -0.9, 'quella che vola resta in cielo');
  step('vicino al bordo il giardino scorre');
  await porta('panchina'); const s0 = await js("document.querySelector('#vista').scrollLeft"), p0 = posti().panchina[0], [px, py] = await dove('panchina'); await mouse('mousePressed', [px, py]); for (let i = 1; i <= 6; i++) await mouse('mouseMoved', [px + (400 - px) * i / 6, py]); await wait(900); await mouse('mouseReleased', [400, py]); await wait(300);
  assert.ok(await js("document.querySelector('#vista').scrollLeft") > s0 + 100, 'scorre'); assert.ok(posti().panchina[0] > p0 + 0.1, 'e l\'oggetto con lui');
  step('con la tastiera, e un germoglio non si apre per sbaglio');
  const k0 = posti().panchina; await js("document.querySelector('#arredi [data-cosa=panchina]').focus()"); for (let i = 0; i < 3; i++) await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }); await wait(900);
  assert.ok(Math.abs(posti().panchina[0] - k0[0] + 0.03) < 0.002, 'tre passi a sinistra'); assert.equal(await js("document.activeElement.dataset.cosa"), 'panchina', 'il fuoco resta lì');
  assert.ok(await js("getComputedStyle(document.querySelector('#prato .vivo')).pointerEvents === 'none'"));
  await click('#disponi [data-fine]'); assert.equal(await sistema(), false); await snap('fatto');
  step('chiuso e riaperto, il posto è quello'); const prima = posti(); await stop(); ws = null; await start(); await size(412, 780, 2); await wait(1000); assert.deepEqual(posti(), prima); await porta('panchina'); await snap('riaperto');
  step('tenere premuto un oggetto; scorrere no');
  await js("document.querySelectorAll('#prato .vivo').forEach((v) => { v.style.pointerEvents = 'none'; })"); const [lx, ly] = await dove('panchina');
  await mouse('mousePressed', [lx, ly]); for (let i = 1; i <= 5; i++) await mouse('mouseMoved', [lx - i * 12, ly]); await wait(800); await mouse('mouseReleased', [lx - 60, ly]); assert.equal(await sistema(), false, 'chi scorre non sistema'); await wait(900); await porta('panchina');
  const [mx, my] = await dove('panchina'); await mouse('mousePressed', [mx, my]); await wait(800); await mouse('mouseReleased', [mx, my]); assert.equal(await sistema(), true, 'premuto a lungo');
  await click('#disponi [data-partenza]'); await until("true"); await wait(900); assert.deepEqual(posti(), {}, 'tutto com\'era'); assert.equal(await js('Germoglio.indietro?.() ?? "manca"') === 'manca', false, 'il tasto indietro c\'è'); await wait(200); if (await sistema()) await click('#disponi [data-fine]');
  step('schermo largo e sdraiato: la barra ci sta'); for (const [nome, w, h] of [['largo', 1280, 800], ['sdraiato', 800, 360], ['piccolo', 360, 640]]) { await size(w, h); await wait(500); await click('#apri-cura'); await click('#luogo-voci [data-luogo=mercatino]'); await click('[data-banco=arredi]'); await click('[data-l=disponi]'); await wait(300); await snap(nome); const r = await js("(() => { const r = document.querySelector('#disponi').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })()"); assert.ok(r, nome); await click('#disponi [data-fine]'); }
  step('la finestra morbida: chi passa dietro si vede');
  await size(412, 780, 2); await wait(500); await js("document.querySelectorAll('.vivo').forEach((v) => { v.style.pointerEvents = ''; })"); await porta('fontana');
  const maschera = (q) => js(`document.querySelector('${q}').style.maskImage`), F = "#arredi [data-cosa=fontana]";
  const metti = (z, sposta = 0) => js(`(() => { const v = [...document.querySelectorAll('.vivo')].find((b) => b.textContent.includes('Peggy')), m = document.querySelector('#mondo').getBoundingClientRect(), r = document.querySelector('${F}').getBoundingClientRect(); v.style.transitionDuration = '0s'; v.style.setProperty('--lato', '116px'); v.style.transform = 'translate(' + (r.left - m.left + r.width / 2 - 58 + ${sposta}) + 'px,' + (r.bottom - m.top - 122) + 'px)'; v.style.zIndex = ${z}; for (const o of document.querySelectorAll('.vivo')) if (o !== v) o.style.display = 'none'; })()`);
  await metti(1); await until(`document.querySelector('${F}').style.maskImage.includes('radial-gradient')`, 'si apre la finestra'); await wait(500); const aperta = await maschera(F); assert.match(aperta, /0\.2\)/, 'velata, non sparita'); assert.equal(await maschera('#arredi [data-cosa=mongolfiera]'), '', 'gli altri restano pieni'); await snap('finestra');
  await metti(1, 26); await wait(400); assert.notEqual(await maschera(F), aperta, 'la finestra lo segue'); await metti(99); await wait(900); assert.equal(await maschera(F), '', 'davanti: la fontana torna piena');
  await metti(1); await wait(500); await metti(1, 400); await wait(900); assert.equal(await maschera(F), '', 'passato oltre: torna piena'); await js("document.querySelectorAll('.vivo').forEach((o) => { o.style.display = ''; })");
  step('un suggerimento parte dal profilo');
  await size(412, 780, 2); await wait(400); await click('#apri-abbina'); await until("document.querySelector('#suggerimento')", 'la casella c\'è'); await js("document.querySelector('#suggerimento').scrollIntoView({ block: 'center' })"); await snap('suggerimento'); await click('[data-suggerisci]'); await until("/qualche parola/.test(document.querySelector('#profilo .errore').textContent)", 'vuota non parte');
  await js("document.querySelector('#suggerimento').value = 'Vorrei un laghetto con le rane'"); await click('[data-suggerisci]'); await until("!document.querySelector('#profilo').open", 'mandato'); const [idea] = posta.kept.get('suggerimenti'); assert.equal(idea.testo, 'Vorrei un laghetto con le rane'); assert.equal(idea.schermo, 'pc'); assert.match(idea.versione, /^\d+\.\d+\.\d+ \d+$/); assert.deepEqual(Object.keys(idea).sort(), ['at', 'id', 'schermo', 'testo', 'versione'], 'niente nome');
  step('senza Internet il testo non si perde'); await posta.close(); await click('#apri-abbina'); await until("document.querySelector('#suggerimento')"); await js("document.querySelector('#suggerimento').value = 'Questo non deve sparire'"); await click('[data-suggerisci]'); await until("/Internet/.test(document.querySelector('#profilo .errore').textContent)", 'lo dice'); assert.equal(await js("document.querySelector('#suggerimento').value"), 'Questo non deve sparire');
  assert.deepEqual(errors, [], 'niente errori nella pagina'); console.log('Tutto bene');
} catch (e) { console.error(e); console.error(errors); process.exitCode = 1; } finally { await stop(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); process.exit(); }
