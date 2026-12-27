// Uno scambio con il codice tra due app vere, senza NFC, attraverso il postino locale: npm run gioco && node prova/scambi.mjs
// Le foto escono in prova/schermate/scambi-*.jpg.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';
import { startPostino } from '../../../giochi-server/postino/locale.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), posta = await startPostino(); mkdirSync(out, { recursive: true });
async function app(nick, nomi, porta) {
  const data = mkdtempSync(join(tmpdir(), 'germoglio-scambi-')), now = Date.now(), g = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick, createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: {}, lastTick: now });
  for (const name of nomi) { const c = g.plant({ name, seed: name.toLowerCase() }); c.plantedAt = now - 60 * 864e5; for (let i = 1; i <= 50; i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 }; g.settle(c); c.bisogni = { at: now, linfa: 88, freschezza: 90, riposo: 84, allegria: 90 }; }
  mkdirSync(join(data, 'giardino'), { recursive: true }); writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: g.state })); writeFileSync(join(data, 'giardino', 'visto.json'), '9999');
  const child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${porta}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_POSTA: posta.url }, stdio: 'ignore' });
  let ws, n = 0; const replies = new Map(), errors = [], send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
  const p = { nick, errors, js, testo: () => js("document.querySelector('#scambi-corpo').innerText"),
    snap: async (name) => { await wait(400); writeFileSync(join(out, `scambi-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 })).result.data, 'base64')); },
    until: async (e, what = e) => { for (let i = 0; i < 75; i++) { if (await js(e)) return; await wait(200); } await p.snap(`errore-${nick}`); throw new Error(`${nick}, non succede: ${what}. ${await p.testo()} ${errors.join('\n')}`); },
    click: async (q) => { const s = JSON.stringify(q); await p.until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); await wait(150); },
    nomi: () => js("[...document.querySelectorAll('.vivo>span')].map((x) => x.textContent).sort().join()"),
    ordine: async (dove) => { const male = await js("[...document.querySelectorAll('#scambi *')].filter((e) => e.getClientRects().length && !e.closest('svg')).flatMap((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e), t = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()), out = []; if (t && parseFloat(s.fontSize) < 14) out.push('piccolo'); if (t && (r.left < -1 || r.right > innerWidth + 1)) out.push('fuori'); if (e.tagName === 'BUTTON' && r.height < 43) out.push('basso'); return out.map((x) => x + ' ' + e.textContent.slice(0, 30)); })"); assert.deepEqual(male, [], dove); assert.equal(await js("document.querySelector('#scambi .errore.fondo').textContent"), '', dove); },
    chiudi: async () => { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(300); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } };
  for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const [x] = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).filter((y) => y.url.startsWith('germoglio:')); const w = new WebSocket(x.webSocketDebuggerUrl); await new Promise((r, no) => { w.onopen = r; w.onerror = no; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: false }); await p.until(`Boolean(window.Germoglio) && document.querySelectorAll('.vivo').length === ${nomi.length}`); return p;
}
const [ada, leo] = await Promise.all([app('Ada', ['Peggy', 'Pino'], 9375), app('Leo', ['Rosa'], 9376)]);
const apri = async (p) => { await p.click('#apri-trasferimenti'); await p.click('[data-scambi]'); if (await p.js("Boolean(document.querySelector('#nome-scambi'))")) { await p.js(`document.querySelector('#nome-scambi').value = '${p.nick}'`); await p.click('[data-azione=nome]'); } };
const scegli = (p, nome) => p.js(`[...document.querySelectorAll('#scambi [data-germoglio]')].find((b) => b.querySelector('b').textContent === '${nome}').click()`);
const codice = async () => (await ada.js("document.querySelector('.codice.grande').textContent"));
try {
  await Promise.all([apri(ada), apri(leo)]); await leo.snap('ricevi'); await leo.ordine('ricevi');
  assert.doesNotMatch(await leo.testo(), /NFC/, 'su un PC senza NFC non se ne parla');

  // Uno scambio vero e proprio.
  await scegli(ada, 'Peggy'); await ada.click('[data-azione=scambio]'); await ada.snap('offri'); await ada.ordine('offri'); await ada.click('[data-azione=codice-nuovo]'); await ada.until("document.querySelector('.codice.grande')"); await ada.snap('codice'); await ada.ordine('codice');
  await leo.js(`document.querySelector('#codice-scambio').value = '${await codice()}'`); await leo.click('[data-azione=entra]'); await leo.until("/Chi dai in cambio/.test(document.querySelector('#scambi-corpo').innerText)"); await leo.snap('scegli'); await leo.ordine('scegli'); await scegli(leo, 'Rosa');
  await ada.until("document.querySelector('[data-azione=accetta-tocco]')"); await ada.snap('guarda'); await ada.ordine('guarda'); assert.equal(await ada.nomi(), 'Peggy,Pino'); await leo.snap('aspetta'); await ada.click('[data-azione=accetta-tocco]');
  await Promise.all([ada, leo].map((p) => p.until("document.querySelector('#scambi-corpo h3')?.textContent === 'Fatto'"))); await ada.snap('fatto'); await ada.ordine('fatto'); await Promise.all([ada, leo].map((p) => p.click('[data-azione=ferma]')));
  assert.deepEqual([await ada.nomi(), await leo.nomi()], ['Pino,Rosa', 'Peggy']);

  // Un dono: Ada chiude la finestra e l'altro arriva dopo. Poi un codice sbagliato e uno annullato.
  await scegli(ada, 'Pino'); await ada.click('[data-azione=codice-nuovo]'); await ada.until("document.querySelector('.codice.grande')"); const c = await codice(); await ada.click('#chiudi-scambi'); await apri(ada); await ada.until("/aspetta qualcuno con il codice/.test(document.querySelector('#scambi-corpo').innerText)"); await ada.snap('sospeso'); await ada.click('#chiudi-scambi');
  await leo.js("document.querySelector('#codice-scambio').value = 'AAAAAA'"); await leo.click('[data-azione=entra]'); await leo.until("/Nessuno scambio/.test(document.querySelector('#scambi .errore.fondo').textContent)");
  await leo.js(`document.querySelector('#codice-scambio').value = '${c.replace(/\s/, '')}'`); await leo.click('[data-azione=entra]'); await leo.until("document.querySelector('#scambi-corpo h3')?.textContent === 'Fatto'"); assert.equal(await leo.nomi(), 'Peggy,Pino');
  await apri(ada); await ada.until("[...document.querySelectorAll('.vivo>span')].length === 1", 'Pino è partito anche da Ada'); assert.equal(await ada.nomi(), 'Rosa');
  assert.deepEqual([...ada.errors, ...leo.errors], []); console.log('scambi: ok');
} finally { await Promise.all([ada.chiudi(), leo.chiudi()]); await posta.close(); }
process.exit(0);
