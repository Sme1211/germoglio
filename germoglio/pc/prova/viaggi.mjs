// Viaggi, desideri, traguardi, ricordi e scambio con il codice nell'app vera, con clic veri: npm run gioco && node prova/viaggi.mjs
// Le foto escono in prova/schermate/viaggi-*.jpg. Giardino finto in una cartella temporanea; il postino è quello locale, finto anche lui.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';
import { CIBI, TISANE } from '../../../giochi-server/comune/cura.js';
import { TIPI } from '../../../giochi-server/comune/desideri.js';
import { GAMES } from '../../../giochi-server/comune/games.js';
import { METE } from '../../../giochi-server/comune/viaggi.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-viaggi-')), PORT = process.argv.includes('maggio') ? 9379 : process.argv.includes('chiaro') ? 9378 : 9377, foto = process.argv.includes('maggio') ? 'viaggi-maggio' : process.argv.includes('chiaro') ? 'viaggi-chiaro' : 'viaggi', wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- quattro adulti e un cucciolo; uno è tornato, uno è via ----------
// maggio: la stessa prova in una mattina di primavera, con il tema chiaro. Servono le foto belle.
const maggio = process.argv.includes('maggio'), H = 3600e3, now = maggio ? new Date('2027-05-20T10:30').getTime() : Date.now(), g = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now });
for (const name of ['Peggy', 'Leo', 'Rosa', 'Timo']) { const c = g.plant({ name, seed: name.toLowerCase() }); c.plantedAt = now - 60 * 864e5; for (let i = 1; i <= 50; i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; g.settle(c); c.bisogni = { at: now, linfa: 88, freschezza: 90, riposo: 84, allegria: 80 }; }
const o = g.plant({ name: 'Oliva', seed: 'oliva' }); o.plantedAt = now - 6 * 864e5; for (let i = 1; i <= 4; i++) o.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; g.settle(o); o.bisogni = { at: now, linfa: 88, freschezza: 90, riposo: 84, allegria: 80 };
const [peggy, leo, rosa] = Object.values(g.state.creatures), R = (da, n = 1) => ({ at: now - 9 * 864e5, da, n });
peggy.assaggi = {};
Object.assign(g.state.cura, { rugiada: 64, semi: { ravanello: 2 }, dispensa: { carota: 2, fragola: 1, mirtilli: 3 }, arredi: { funghi: true, fontana: true } });
Object.assign(g.state.viaggi, { fatti: { prato: 3, bosco: 2 }, via: { [rosa.id]: { meta: 'lago', da: now - H, a: now + 3.2 * H, sorte: 'a1b2c3d4e5f6' } }, zaini: [{ id: leo.id, meta: 'bosco', at: now - H, sorte: '0f1e2d3c4b5a' }],
  ricordi: { piuma: R('Peggy', 2), soffione: R('Leo'), aquilone: R('Peggy'), ghianda: R('Timo'), pigna: R('Leo'), sasso: R('Rosa') },
  diario: [{ at: now - 2 * 864e5, id: peggy.id, nome: 'Peggy', meta: 'prato', storia: 'È partita presto, con il sole in faccia. Al Prato lungo il vento le ha portato un aquilone senza filo, e lei gli ha corso dietro fino alla siepe. È tornata con le foglie spettinate.', ricordi: ['aquilone'] }] });
g.state.creatures[rosa.id].place = 'viaggio';
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: g.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');

// ---------- app ----------
let child, ws, n = 0; const replies = new Map(), errors = [];
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(200); } await snap('errore'); throw new Error(`Non succede: ${what}. ${await js("document.querySelector('#viaggi-errore').textContent + document.querySelector('#avviso').textContent")} ${errors.join('\n')}`); };
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); await wait(120); };
const testo = (q) => js(`document.querySelector(${JSON.stringify(q)}).innerText`);
const snap = async (name) => { await wait(700); writeFileSync(join(out, `${foto}-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 })).result.data, 'base64')); };
const size = (width, height, deviceScaleFactor = 2) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
/** Niente esce di lato, niente testo sotto i 14 pixel, niente tasti troppo bassi. */
const ordine = async (dove) => { const male = await js(`[...document.querySelectorAll('dialog[open] *')].filter((e) => e.getClientRects().length && !e.closest('svg') && !e.closest('.scorre')).flatMap((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e), t = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()), out = []; if (t && parseFloat(s.fontSize) < 14) out.push('piccolo'); if (t && (r.left < -1 || r.right > innerWidth + 1)) out.push('fuori'); if (t && e.scrollWidth > e.clientWidth + 2 && s.display !== 'inline' && s.overflow !== 'auto') out.push('tagliato'); if (e.tagName === 'BUTTON' && r.height < 43) out.push('basso'); return out.map((x) => x + ' ' + e.tagName + '.' + e.className + ' ' + e.textContent.slice(0, 30)); })`); assert.deepEqual(male, [], dove); };
try {
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable');
  if (maggio) { await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const V = Date, s = ${now} - V.now(); window.Date = class extends V { constructor(...a) { a.length ? super(...a) : super(V.now() + s); } static now() { return V.now() + s; } }; }` }); await send('Page.reload'); await wait(1500); }
  await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 4', 'nel prato ci sono i quattro che non sono via');
  // Di giorno si guarda con il tema chiaro, com'è per chi gioca di giorno: node prova/viaggi.mjs chiaro
  if (process.argv.includes('chiaro')) { await js("import('/tema.js').then((m) => m.scegliTema('chiaro'))"); await js("import('/viaggi.js').then(() => 1)"); }
  await size(390, 844); await wait(900); await snap('giardino'); assert.match(await js("document.querySelector('#apri-viaggi').dataset.attese"), /^[1-9]/);

  // Chi è via si vede nei trasferimenti, con l'ora del ritorno.
  await click('#apri-trasferimenti'); assert.match(await testo('#trasferimenti-corpo'), /Rosa[\s\S]*al Lago basso, torna alle \d\d:\d\d/); await click('#chiudi-trasferimenti');

  await click('#apri-viaggi'); await until("document.querySelectorAll('.posto').length === 4"); await snap('mappa'); await ordine('mappa');
  await js("document.querySelector('#viaggi-piano').scrollTop = 9999"); await snap('mappa-sotto'); await ordine('mappa, in fondo');
  await click('[data-meta=vetta]'); assert.match(await testo('#viaggi-piano'), /Servono ancora 3 viaggi/); await snap('chiuso');

  // Lo zaino di Leo: storia, cose, e la rugiada che cresce solo con quello che c'era.
  await click('[data-zaino]'); await until("document.querySelector('.storia')"); await wait(900); await snap('zaino'); await ordine('zaino'); await click('[data-v=riponi]');
  assert.equal(await js("document.querySelectorAll('[data-zaino]').length"), 0);

  // Parte Peggy per il bosco con la merenda.
  await click('[data-meta=bosco]'); await click(`[data-chi="${peggy.id}"]`); await click('[data-merenda=carota]'); assert.match(await testo('[data-v=parti]'), /Buon viaggio, Peggy/); await click('[data-v=parti]');
  await until(`document.querySelector('[data-richiama="${peggy.id}"]')`, 'Peggy è in viaggio'); assert.equal(await js("document.querySelectorAll('.vivo').length"), 3); await snap('partita');
  await click(`[data-richiama="${peggy.id}"]`); assert.match(await testo('#viaggi-errore'), /torna subito/); await click(`[data-richiama="${peggy.id}"]`); await until(`document.querySelector('[data-zaino="${peggy.id}"]')`, 'Peggy è tornata con lo zaino');

  await click('[data-voce=desideri]'); await snap('desideri'); await ordine('desideri'); assert.ok(await js("document.querySelectorAll('.desiderio').length >= 2"));
  await click('[data-voce=traguardi]'); await snap('traguardi'); await ordine('traguardi'); const prima = await js("document.querySelectorAll('[data-premio]').length"); assert.ok(prima > 0); await click('[data-premio]'); await wait(300); await ordine('traguardi dopo il premio');
  await click('[data-voce=ricordi]'); await click('[data-ricordo=aquilone]'); await snap('ricordi'); await ordine('ricordi'); await js("document.querySelector('#viaggi-piano').scrollTop = 9999"); await snap('diario');
  for (const [nome, l, a] of [['piccolo', 360, 640], ['tablet', 1200, 800], ['sdraiato', 844, 390], ['pc', 1440, 900]]) for (const voce of ['viaggi', 'desideri', 'traguardi', 'ricordi']) { await size(l, a, 1); await click(`[data-voce=${voce}]`); await js("document.querySelector('#viaggi-piano').scrollTop = 0"); await wait(200); await ordine(`${nome}, ${voce}`); if (voce === 'viaggi' || (voce === 'desideri' && nome === 'tablet')) await snap(`${nome}-${voce}`); }
  // I desideri cambiano ogni giorno: qui si provano tutti i testi possibili, non solo quelli capitati oggi.
  const cose = { cibo: Object.keys(CIBI), gioco: GAMES.map((g) => g.key), punti: GAMES.filter((g) => !g.calm).map((g) => g.key), tisana: Object.keys(TISANE), viaggio: Object.keys(METE) };
  const testi = Object.entries(TIPI).flatMap(([k, t]) => (cose[k] ?? ['']).map((x) => t.testo(x) + (t.n > 1 ? `, 0 di ${t.n}` : ''))); assert.ok(testi.length > 60);
  for (const [l, a] of [[320, 568], [360, 640], [390, 844], [430, 932], [844, 390], [1200, 800]]) {
    await size(l, a, 1); await click('[data-voce=viaggi]'); await click('[data-voce=desideri]'); await wait(150);
    await js(`(() => { const m = document.querySelector('.desiderio button').closest('.desiderio'); for (const t of ${JSON.stringify(testi)}) { const r = m.cloneNode(true); r.querySelector('p').lastChild.textContent = t; m.after(r); } })()`); await ordine(`tutti i desideri a ${l}`);
    if (l === 360) { await js("document.querySelector('#viaggi-piano').scrollTop = 260"); await snap('piccolo-desideri'); }
  }
  await click('[data-voce=viaggi]');
  await click('[data-v=chiudi]'); await size(390, 844); await wait(300);

  // Da scheda a desiderio.
  if (await js("Boolean([...document.querySelectorAll('.vivo')].length)")) { for (let i = 0; i < 3; i++) { await js(`document.querySelectorAll('.vivo')[${i}].click()`); await wait(250); if (await js("Boolean(document.querySelector('.voglia'))")) { await wait(700); await snap('scheda'); break; } } await js("document.querySelector('[data-fai=chiudi]')?.click()"); }
  assert.deepEqual(errors, []); console.log('viaggi: ok');
} finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(300); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
