// Gli ospiti e il guardaroba nell'app vera, con clic veri: npm run gioco && node prova/ospiti.mjs [maggio] [chiaro]
// Le foto escono in prova/schermate/ospiti-*.jpg. Giardino finto in una cartella temporanea, a una data scelta: l'ospite è deciso.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';
import { chiCe, turnoDi } from '../../../giochi-server/comune/ospiti.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const maggio = process.argv.includes('maggio'), chiaro = maggio || process.argv.includes('chiaro'), PORT = maggio ? 9382 : chiaro ? 9383 : 9381, foto = maggio ? 'ospiti-maggio' : chiaro ? 'ospiti-chiaro' : 'ospiti';
const data = mkdtempSync(join(tmpdir(), 'germoglio-ospiti-')), wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- tre adulti e un cucciolo; la volpe è già venuta due volte e sta per diventare amica ----------
const quando = maggio ? '2027-05-20T10:30' : '2026-12-28T18:20', atteso = maggio ? 'farfalla' : 'volpe', now = new Date(quando).getTime(), G = 864e5;
const g = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now }, { now: () => now });
for (const [name, giorni] of [['Peggy', 50], ['Leo', 50], ['Rosa', 50], ['Oliva', 4]]) { const c = g.plant({ name, seed: name.toLowerCase() }); c.plantedAt = now - (giorni + 10) * G; for (let i = 1; i <= giorni; i++) c.days[localDay(now - i * G)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; g.settle(c); c.bisogni = { at: now, linfa: 88, freschezza: 90, riposo: 84, allegria: 80 }; }
const V = (n, giorni) => ({ at: now - giorni * G, n, turno: 1 });
Object.assign(g.state.cura, { rugiada: 210, semi: { ravanello: 2 }, dispensa: { carota: 2 }, arredi: { funghi: true, panchina: true, arco: true, cassetta: true, altalena: true, spaventapasseri: true } });
const o = g.state.ospiti; o.visti = { coniglio: V(4, 3), scoiattolo: V(1, 5), pettirosso: V(1, 9), ...(!maggio && { volpe: V(2, 2) }) }; o.fino = turnoDi(now).da; o.tracce = [{ k: 'gufo', at: now - 14 * 36e5 }, { k: 'scoiattolo', at: now - 30 * 36e5 }];
g.state.guardaroba.miei = { campanella: 1, paglia: 2, tondi: 3, fiori: 4 };
g.weather = { at: now, condition: maggio ? 'sole' : 'nuvoloso', temp: maggio ? 21 : 7 };
for (let i = 0; ; i++) { o.sale = i.toString(16).padStart(12, '0'); if (chiCe(o, { at: now, arredi: g.state.cura.arredi, tempo: 'sole' }) === atteso && chiCe(o, { at: now, arredi: g.state.cura.arredi, tempo: 'pioggia' }) === (maggio ? null : atteso)) break; if (i > 5000) throw new Error('Nessun sale va bene'); }
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: { at: now, condition: maggio ? 'sole' : 'nuvoloso', temp: maggio ? 21 : 7 }, stato: g.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');

// ---------- app ----------
let child, ws, n = 0; const replies = new Map(), errors = [];
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(200); } await snap('errore'); throw new Error(`Non succede: ${what}. ${await js("document.querySelector('#viaggi-errore').textContent + document.querySelector('#guardaroba-errore').textContent + document.querySelector('#avviso').textContent")} ${errors.join('\n')}`); };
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
  { await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const V = Date, s = ${now} - V.now(); window.Date = class extends V { constructor(...a) { a.length ? super(...a) : super(V.now() + s); } static now() { return V.now() + s; } }; }` }); await send('Page.reload'); await wait(1500); }
  await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 4', 'nel prato ci sono tutti e quattro');
  if (chiaro) await js("import('/tema.js').then((m) => m.scegliTema('chiaro'))");
  await size(390, 844); await wait(900);

  // Nel prato c'è qualcuno: un avviso lo dice, il tasto Viaggi lo conta, e il quaderno si apre da lì.
  await until("Boolean(document.querySelector('.passante[data-nuovo]'))"); assert.match(await js("document.querySelector('#apri-viaggi').dataset.attese"), /^[1-9]/);
  assert.equal(await testo('.passante span'), maggio ? 'Chi sarà?' : 'Volpe');
  await click('#apri-viaggi'); await until("document.querySelector('#viaggi').dataset.voce === 'ospiti'"); await snap('quaderno'); await ordine('quaderno');
  assert.match(await testo('#viaggi-piano'), maggio ? /mai visto/ : /Volpe/); assert.match(await testo('#viaggi-piano'), /Resta fino alle/); assert.match(await testo('.didascalia'), /qualcuno che non conosci ancora[\s\S]*scoiattolo/);
  assert.equal(await js("document.querySelectorAll('.scheda-ospite').length"), 12); assert.equal(await js("document.querySelectorAll('.scheda-ospite.ignoto').length"), maggio ? 9 : 8);
  await js("document.querySelector('.scheda-ospite').scrollIntoView()"); await snap('elenco');
  // "Dov'è" porta lo sguardo da lui; un tocco lo saluta.
  await click('[data-guarda]'); await wait(900); const r = await js("(() => { const r = document.querySelector('.passante').getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, innerWidth, innerHeight]; })()"); assert.ok(r[0] > -5 && r[1] < r[4] + 5 && r[2] > 60 && r[3] < r[5], r.join()); assert.ok(r[1] - r[0] >= 44 && r[3] - r[2] >= 44); await snap('prato');
  await js("document.querySelector('.passante').click()"); await until("Boolean(document.querySelector('.passante em')) && !document.querySelector('.passante[data-nuovo]')", 'il saluto'); assert.match(await testo('#avviso'), maggio ? /Farfalla: ora vi conoscete. 20 gocce/ : /ora siete amici. In regalo: mascherina/); await snap('saluto');
  await js("document.querySelector('.passante').click()"); await wait(200); assert.ok(await testo('.passante em'));
  await click('#apri-viaggi'); await click('[data-voce=ospiti]'); assert.match(await testo('[data-saluta]'), /chiacchiere/); await click('[data-saluta]'); await until("Boolean(document.querySelector('#viaggi-errore').textContent)", 'due chiacchiere');
  await click('[data-voce=traguardi]'); assert.match(await testo('#viaggi-piano'), /Porta aperta[\s\S]*/); await click('[data-v=chiudi]');

  // Vestire: dalla scheda, si vede subito addosso; toccare di nuovo lo toglie.
  await js("[...document.querySelectorAll('.vivo')].find((e) => e.textContent.includes('Peggy')).click()"); await click('[data-fai=vesti]'); await until("document.querySelector('#guardaroba').open"); await wait(400); await ordine('guardaroba');
  const addosso = (k) => js(`document.querySelector('[data-vesti="${k}"]').getAttribute('aria-pressed')`), corpo = () => js("document.querySelector('#guardaroba-corpo').innerHTML.length");
  await click('[data-vesti=""]'); await wait(200); const nudo = await corpo(); await click('[data-vesti=paglia]'); await until("document.querySelector('[data-vesti=paglia]').getAttribute('aria-pressed') === 'true'"); assert.notEqual(await corpo(), nudo); await snap('guardaroba');
  await click('[data-g=dopo]'); assert.match(await testo('[data-vesti=paglia]'), /Ce l'ha Peggy/); await click('[data-vesti=tondi]'); await until("document.querySelector('[data-vesti=tondi]').getAttribute('aria-pressed') === 'true'"); await click('[data-vesti=tondi]'); await until("document.querySelector('[data-vesti=libero]').getAttribute('aria-pressed') === 'true'");
  await click('[data-vesti=tondi]'); await wait(200); await click('[data-g=dopo]'); await click('[data-vesti=fiori]'); await wait(200);
  await click('[data-g=dopo]'); await js("document.querySelector('[data-compra=palloncino]').scrollIntoView({ block: 'center' })"); await snap('da-trovare'); await click('[data-compra=palloncino]'); await until("document.querySelector('[data-vesti=palloncino]')?.getAttribute('aria-pressed') === 'true'", 'comprato e messo subito'); assert.match(await testo('#guardaroba .rugiada'), maggio ? /185/ : /./);
  if (!maggio) { await click('[data-g=prima]'); await click('[data-vesti=mascherina]'); await wait(200); }
  await js("document.querySelector('#guardaroba-piano').scrollTop = 0"); await wait(200);
  for (const [l, a] of [[320, 568], [360, 640], [844, 390], [820, 1180], [1280, 800]]) { await size(l, a, 1); await wait(350); await ordine(`guardaroba a ${l}`); await snap(`guardaroba-${l}`); }
  await size(390, 844); await click('[data-g=chiudi]'); await js("document.querySelector('[data-fai=chiudi]')?.click()"); await wait(700); await snap('vestiti');

  // Al Mercatino c'è il banco degli accessori.
  await click('#apri-cura'); await click('[data-luogo=mercatino]'); await click('[data-banco=abiti]'); await wait(300); await snap('mercatino'); await ordine('mercatino'); assert.equal(await js("document.querySelectorAll('[data-abito]').length"), 5);
  await click('[data-abito=baffi]'); await until("!document.querySelector('[data-abito=baffi]')"); await click('.mio[data-l=vesti]'); await until("document.querySelector('#guardaroba').open", 'dal banco al guardaroba'); await click('[data-g=chiudi]');
  for (const [l, a] of [[320, 568], [844, 390], [820, 1180], [1280, 800]]) { await size(l, a, 1); await wait(300); await click('#apri-viaggi'); await click('[data-voce=ospiti]'); await wait(300); await ordine(`quaderno a ${l}`); await snap(`quaderno-${l}`); await click('[data-v=chiudi]'); }
  await snap('largo');
  assert.deepEqual(errors, []); console.log(`${foto}: ok`);
} finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(300); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
