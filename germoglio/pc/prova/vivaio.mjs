// Il vivaio e il torneo nell'app vera, con clic veri: npm run gioco && node prova/vivaio.mjs [chiaro]
// Le foto escono in prova/schermate/vivaio-*.jpg. Giardino finto in una cartella temporanea, a una data scelta.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normale } from '../../../giochi-server/comune/cura.js';
import { crossGenomes, sexOf } from '../../../giochi-server/comune/genome.js';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';
import { risponde } from '../../../giochi-server/comune/vivaio.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const chiaro = process.argv.includes('chiaro'), PORT = chiaro ? 9385 : 9384, foto = chiaro ? 'vivaio-chiaro' : 'vivaio';
const data = mkdtempSync(join(tmpdir(), 'germoglio-vivaio-')), wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- quattro adulti e un cucciolo nato apposta per il primo vicino; la settimana scorsa: secondo posto ----------
const now = new Date(chiaro ? '2027-05-20T10:30' : '2026-12-31T17:10').getTime(), G = 864e5; let ora = now - 3 * G;
const g = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: ora - 1 }, { now: () => ora });
const cresci = (c, giorni) => { for (let i = 1; i <= giorni; i++) c.days[localDay(ora - i * G)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; g.settle(c); return c; };
for (const name of ['Peggy', 'Leo', 'Rosa', 'Bruno']) { const c = g.plant({ name, seed: name.toLowerCase() }); c.plantedAt = ora - 60 * G; cresci(c, 50); }
Object.assign(g.state.vivaio, { sale: '0123456789ab', fatte: 4 }); Object.assign(g.state.torneo, { sale: 'ba9876543210', settimana: null }); ora += 1000; g.tick();
const facile = g.state.vivaio.richieste.find((r) => r.voglie.length === 1), adulti = g.adulti(), di = (x) => adulti.filter((c) => sexOf(c.genome).sex === x);
let nato = null; for (const m of di('femmina')) for (const p of di('maschio')) for (let i = 0; i < 400 && !nato; i++) { const genome = crossGenomes(m.genome, p.genome, `prova${i}`); if (risponde({ ...facile, at: 0 }, { genome, parents: [1, 2], plantedAt: 1, stage: 1 }) === 'ok') nato = { genome, parents: [m.id, p.id] }; }
ora += 1000; const oliva = cresci(g.sow(nato.genome, { name: 'Oliva', parents: nato.parents }), 5); ora = now; g.tick();
g.state.cura.rugiada = 210; g.state.torneo.esito = { settimana: '2026-12-21', posto: 2, punti: 351, dai: 65, visto: false }; g.state.torneo.coppe.argento = 1; g.state.torneo.giocati = 1;
{ const [a, b] = g.state.torneo.giochi; g.play(adulti[0].id, a, Math.round(normale(a) * 1.18)); g.play(adulti[0].id, b, Math.round(normale(b) * 0.87)); }
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: { at: now, condition: 'nuvoloso', temp: 9 }, stato: g.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');

// ---------- app ----------
let child, ws, n = 0; const replies = new Map(), errors = [];
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(200); } await snap('errore'); throw new Error(`Non succede: ${what}. ${await js("document.querySelector('#vivaio-errore').textContent + document.querySelector('#avviso').textContent")} ${errors.join('\n')}`); };
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); await wait(120); };
const testo = (q) => js(`document.querySelector(${JSON.stringify(q)}).innerText`);
const snap = async (name) => { await wait(700); writeFileSync(join(out, `${foto}-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 })).result.data, 'base64')); };
const size = (width, height, deviceScaleFactor = 2) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
/** Niente esce di lato, niente testo sotto i 14 pixel, niente tasti troppo bassi. */
const ordine = async (dove) => { const male = await js(`[...document.querySelectorAll('dialog[open] *')].filter((e) => e.getClientRects().length && !e.closest('svg') && !e.closest('.scorre,.giocatori,.chi')).flatMap((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e), t = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()), out = []; if (t && parseFloat(s.fontSize) < 14) out.push('piccolo'); if (t && (r.left < -1 || r.right > innerWidth + 1)) out.push('fuori'); if (t && e.scrollWidth > e.clientWidth + 2 && s.display !== 'inline' && s.overflow !== 'auto') out.push('tagliato'); if (e.tagName === 'BUTTON' && r.height < 43) out.push('basso'); return out.map((x) => x + ' ' + e.tagName + '.' + e.className + ' ' + e.textContent.slice(0, 30)); })`); assert.deepEqual(male, [], dove); };
try {
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable');
  { await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const V = Date, s = ${now} - V.now(); window.Date = class extends V { constructor(...a) { a.length ? super(...a) : super(V.now() + s); } static now() { return V.now() + s; } }; }` }); await send('Page.reload'); await wait(1500); }
  await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 5', 'nel prato ci sono tutti e cinque');
  if (chiaro) await js("import('/tema.js').then((m) => m.scegliTema('chiaro'))");
  await size(390, 844); await wait(900);

  // Dalla serra al vivaio: il tasto Cura avvisa che un vicino si può accontentare.
  assert.equal(await js("document.querySelector('#apri-cura').dataset.attese"), '1'); await click('#apri-cura'); await click('[data-luogo=serra]'); await wait(400); await snap('serra'); await ordine('serra'); assert.match(await testo('.invito-vivaio'), /3 vicini[\s\S]*Ce l'hai/);
  await click('[data-l=vivaio]'); await until("document.querySelector('#vivaio').open"); await wait(500); assert.equal(await js("document.querySelectorAll('[data-vicino]').length"), 3); await snap('richiesta'); await ordine('richiesta');
  const altri = await js("[...document.querySelectorAll('[data-vicino]')].map((b) => b.dataset.vicino)"); await click(`[data-vicino="${altri.find((x) => Number(x) !== facile.n)}"]`); await wait(300); await snap('richiesta-due'); await ordine('richiesta doppia'); assert.ok(await js("document.querySelectorAll('.voglia-parte').length") >= 2);

  // Il vassoio: la coppia proposta, sei semi, uno solo in serra.
  await click('[data-vi=vassoio]'); await wait(300); await snap('genitori'); await ordine('genitori'); await click('[data-vi=prova]'); await until("document.querySelectorAll('#vivaio [data-seme]').length === 6"); await wait(300); await snap('vassoio'); await ordine('vassoio');
  assert.match(await testo('[data-vi=altro]'), /12/); await js("document.querySelector('#vivaio [data-seme][aria-pressed=true]')?.click()"); await click('#vivaio [data-seme="3"]'); await click('[data-vi=serra]'); await until("document.querySelector('#luogo').open && !document.querySelector('#vivaio').open", 'il seme torna in serra con noi'); assert.equal(await js("document.querySelectorAll('.vasi:not(.doni) button').length"), g.state.serra.semi.filter((x) => !x.festa).length + 1); 

  // Il cucciolo giusto davanti al vicino giusto: gocce, un grazie e il seme raro.
  await click('[data-l=vivaio]'); await click(`[data-vicino="${facile.n}"]`); await click(`[data-mostra="${oliva.id}"]`); await until("Boolean(document.querySelector('.ringrazia'))"); await wait(200); await snap('grazie'); await ordine('grazie'); assert.match(await testo('.ringrazia'), /40 gocce[\s\S]*seme raro/);
  await click('[data-vi=bene]'); await click('[data-pagina=album]'); assert.match(await testo('#vivaio-piano'), /5 vicini contenti[\s\S]*Oliva/); await snap('album'); await ordine('album');
  await click('[data-pagina=richieste]'); await click('[data-passa]'); await wait(300); assert.equal(await js("document.querySelectorAll('[data-vicino]').length"), 2); assert.ok(await js("document.querySelector('[data-passa]').disabled"));
  for (const [l, a] of [[320, 568], [844, 390], [820, 1180], [1280, 800]]) { await size(l, a, 1); await wait(400); for (const p of ['richieste', 'vassoio']) { await click(`[data-pagina=${p}]`); await wait(200); await ordine(`${p} a ${l}`); await snap(`${p}-${l}`); } }
  await size(390, 844); await click('[data-vi=chiudi]'); await click('[data-l=chiudi]');

  // Il torneo, in cima ai giochi.
  await click('#apri-giochi'); await until("Boolean(document.querySelector('.torneo .esito'))"); await snap('torneo'); await ordine('torneo'); await click('[data-torneo=visto]'); await until("!document.querySelector('.torneo .esito')", 'il premio è visto');
  await click('[data-torneo=lista]'); assert.equal(await js("document.querySelectorAll('.classifica li').length"), 8); await js("document.querySelector('.posto-torneo').scrollIntoView()"); await snap('classifica'); await ordine('classifica');
  for (const [l, a] of [[320, 568], [844, 390], [1280, 800]]) { await size(l, a, 1); await wait(300); await js("document.querySelector('#giochi').scrollTop = 0"); await ordine(`torneo a ${l}`); await snap(`torneo-${l}`); }
  assert.deepEqual(errors, []); console.log(`${foto}: ok`);
} finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(300); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
