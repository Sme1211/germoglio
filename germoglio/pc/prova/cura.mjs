// Prova dei luoghi della cura dentro l'app per PC vera: npm run gioco && node prova/cura.mjs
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
const data = mkdtempSync(join(tmpdir(), 'germoglio-cura-')), PORT = 9345;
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

// ---------- app ----------
let child, ws, n = 0; const replies = new Map(), errors = [];
async function start() {
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(500); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable'); await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 4', 'il giardino si apre');
}
async function stop() { const gone = new Promise((r) => child.once('exit', r)); try { const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; }); main.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child.kill(); } const late = setTimeout(() => child.kill(), 8000); await gone; clearTimeout(late); await wait(500); }
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(250); } await snap('errore'); throw new Error(`Non succede: ${what}. Avviso: ${await js("document.querySelector('#luogo-errore').textContent")}`); };
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); };
const snap = async (name) => { await wait(400); writeFileSync(join(out, `cura-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).result.data, 'base64')); };
const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const go = (k) => click(`#luogo-voci [data-luogo=${k}]`);
const saved = () => JSON.parse(readFileSync(join(data, 'giardino', 'giardino.json'), 'utf8')).stato, one = (name) => Object.values(saved().creatures).find((c) => c.name === name);
const bar = (k) => js(`Number(/(\\d+) per cento/.exec(document.querySelector('#luogo-bisogni [data-bisogno=${k}]').getAttribute('aria-label'))[1])`);
const cloud = (r) => until(`!document.querySelector('#luogo-nuvola').hidden && ${r}.test(document.querySelector('#luogo-nuvola').textContent)`, `dice ${r}`);
/** Niente deve uscire dai bordi né sovrapporsi ai tasti in basso. */
const fits = async (where) => { const bad = await js("(() => { const out = []; for (const b of document.querySelectorAll('#luogo button, #luogo-alto h2')) { if (b.closest('.scorre')) continue; const r = b.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.push(b.textContent.trim().slice(0, 30)); if (b.scrollWidth > b.clientWidth + 2 && b.clientWidth) out.push('tagliato: ' + b.textContent.trim().slice(0, 30)); } return out; })()"); assert.deepEqual(bad, [], where); };

try {
  await start();
  const only = process.argv[2]; // le misure: tutte, oppure solo quella chiesta
  await size(1280, 800); await wait(1200); await snap('pc-giardino');
  assert.equal(await js("document.querySelectorAll('#arredi i').length"), Object.keys(ARREDI).length - 2, 'gli arredi comprati e non riposti sono nel prato');

  step('la scheda porta nei luoghi');
  await js("[...document.querySelectorAll('.vivo')].find((b) => b.textContent.includes('Peggy')).click()"); await snap('pc-scheda');
  await click('#scheda [data-bisogno=linfa]'); await until("document.querySelector('#luogo').open && document.querySelector('#luogo-nome b').textContent === 'Peggy'", 'orto con Peggy'); await snap('pc-orto');

  step('orto: raccogliere, seminare, annaffiare, mangiare');
  await click('[data-posto="0"]'); await until("document.querySelector('[data-cibo=pomodoro]')", 'i pomodori sono in dispensa'); await cloud(/pomodori/);
  await click('[data-posto="0"]'); await until("document.querySelector('[data-seme]')", 'un posto libero mostra i semi'); await click('[data-seme=zucca]'); await click('[data-posto="0"]'); await until("/Zucca/.test(document.querySelector('[data-posto=\"0\"]').textContent)", 'seminata');
  const before = await js("document.querySelector('[data-posto=\"0\"] span').textContent"); await click('[data-posto="0"]'); await until(`document.querySelector('[data-posto="0"] span').textContent !== ${JSON.stringify(before)}`, 'annaffiata fa prima'); assert.equal(saved().cura.orto[0].acqua, true);
  await click('[data-ripiano=dispensa]'); const linfa = await bar('linfa'); await click(`[data-cibo=${piace}]`); await until(`document.querySelector('[data-cibo=${piace}] .gusto.si')`, 'il piatto adorato si ricorda'); assert.ok(await bar('linfa') > linfa);
  // Trascinato con il mouse fino alla bocca.
  const from = await js("(() => { const r = document.querySelector('[data-cibo=carota]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()"), to = await js("(() => { const r = document.querySelector('#luogo-corpo').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.6]; })()");
  const mouse = (type, [x, y], buttons = 1) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  const carrots = saved().cura.dispensa.carota; await mouse('mousePressed', from); for (let i = 1; i <= 8; i++) await mouse('mouseMoved', [from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8]); await mouse('mouseReleased', to, 0);
  await wait(900); assert.equal(saved().cura.dispensa.carota, carrots - 1, 'trascinato vale un boccone solo');

  step('stagno: ci si lava strofinando');
  await go('stagno'); await snap('pc-stagno'); assert.ok(await js("Boolean(document.querySelector('#luogo-corpo .macchie'))"), 'si vede il fango');
  const b = await js("(() => { const r = document.querySelector('#luogo-corpo').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()"), at = (i) => [b[0] + b[2] * (0.5 + 0.28 * Math.cos(i * 0.7)), b[1] + b[3] * (0.62 + 0.2 * Math.sin(i * 0.9))];
  await mouse('mousePressed', at(0)); for (let i = 1; i < 34; i++) await mouse('mouseMoved', at(i)); await snap('pc-schiuma'); for (let i = 34; i < 200 && one('Peggy').bisogni.freschezza < 99; i++) await mouse('mouseMoved', at(i)); await mouse('mouseReleased', at(0), 0);
  await until("!document.querySelector('#luogo-corpo .macchie')", 'pulito'); assert.ok(await bar('freschezza') >= 99);
  await click('[data-l=dopo]'); await until("document.querySelector('#luogo-nome b').textContent === 'Leo'", 'si passa a Leo'); await click('[data-l=lava]'); await until("/^100/.test(/(\\d+) per cento/.exec(document.querySelector('#luogo-bisogni [data-bisogno=freschezza]').getAttribute('aria-label'))[1])", 'anche con il tasto');

  step('nido: lucciole spente, dorme, e non mangia');
  await go('nido'); await snap('pc-nido'); await click('[data-l=nanna]'); await until("document.querySelector('.lucciole.spente')", 'dorme'); await wait(500); await snap('pc-nido-dorme'); assert.ok(one('Leo').nido);
  await go('orto'); await click('[data-cibo=anguria]'); await until("/sta dormendo/.test(document.querySelector('#luogo-errore').textContent)", 'chi dorme non mangia');
  await go('nido'); await click('[data-l=sveglia]'); await until("!document.querySelector('.lucciole.spente')", 'sveglio');

  step('serra, mercatino, radura');
  await go('serra'); assert.ok(await js("document.querySelectorAll('#luogo .vasi:not(.doni) > *').length") >= 10, 'dieci vasi'); await snap('pc-serra');
  await js("document.querySelector('#luogo').close()"); await js("document.querySelector('#apri-semina').click()"); await click('[data-seme=selvatico]'); await click('#in-serra'); await until("!document.querySelector('#semina').open", 'il seme va nella serra');
  assert.deepEqual(saved().serra.semi.filter((s) => !s.festa).map((s) => s.parents.length).sort(), [0, 2], 'uno messo da me e uno nato dai genitori'); await js("document.querySelector('#apri-cura').click()"); await wait(500); await go('serra'); assert.equal(await js("document.querySelectorAll('#luogo .vasi:not(.doni) [data-vaso]').length"), 2); await snap('pc-serra-seme');
  await click('[data-vaso-vista=tisane]'); await snap('pc-tisane'); const gold = saved().cura.rugiada; await click('[data-tisana=menta]'); await until(`document.querySelector('.rugiada').textContent.trim() === '${gold - 14}'`, 'la tisana costa 14 gocce');
  await go('mercatino'); await snap('pc-mercatino'); await click('[data-compra=carota]'); await wait(400); assert.equal(saved().cura.semi.carota, 1);
  await click('[data-banco=arredi]'); await wait(300); await snap('pc-arredi'); await click('[data-arredo=panchina]'); await until("document.querySelector('[data-arredo=panchina]').getAttribute('aria-pressed') === 'false'", 'riposta'); await click('[data-compra=mulino]'); await until("document.querySelector('[data-arredo=mulino]')", 'il mulino è tuo');
  await go('radura'); await snap('pc-radura'); await click('[data-l=gioca]'); await until("!document.querySelector('#luogo').open && document.querySelector('#giochi').open", 'dalla radura ai giochi'); await js("document.querySelector('#giochi').close()"); await wait(600); await snap('pc-dopo');

  step('telefono e tablet: tutto ci sta');
  for (const [name, w, h, d] of [['tel', 412, 892, 2], ['piccolo', 360, 640, 2], ['tablet', 1180, 760, 1], ['sdraiato', 800, 360, 2]]) {
    if (only && only !== name) continue;
    await size(w, h, d); await wait(600); await js("document.querySelector('#scheda [data-fai=chiudi]')?.click()"); await snap(`${name}-giardino`); await click('#apri-cura');
    for (const k of ['orto', 'stagno', 'nido', 'radura', 'serra', 'mercatino']) { await go(k); await wait(250); await fits(`${name}, ${k}`); await snap(`${name}-${k}`); }
    await click('#luogo [data-l=chiudi]');
  }
  assert.deepEqual(errors, [], 'niente errori nella pagina'); assert.ok(Object.keys(CIBI).length);
  console.log('Tutto bene');
} catch (e) { console.error(e); console.error(errors); process.exitCode = 1; } finally { await stop(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); }
