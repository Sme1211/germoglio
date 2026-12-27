// Prova del giardino largo: si scorre, nessuno si perde, chi salta salta tutto intero. npm run gioco && node prova/mondo.mjs
// Usa un giardino finto in una cartella temporanea: quello di chi usa il PC non si tocca.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARREDI, CIBI, gustiCibo } from '../../../giochi-server/comune/cura.js';
import { sexOf } from '../../../giochi-server/comune/genome.js';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-mondo-')), PORT = 9346;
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
  child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) { await wait(500); try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description ?? a.value).join(' ')); };
  await send('Runtime.enable'); await until('Boolean(window.Germoglio) && document.querySelectorAll(".vivo").length === 6', 'il giardino si apre');
}
async function stop() { const gone = new Promise((r) => child.once('exit', r)); try { const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; }); main.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch { child.kill(); } const late = setTimeout(() => child.kill(), 8000); await gone; clearTimeout(late); await wait(500); }
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e, times = 40) => { for (let i = 0; i < times; i++) { if (await js(e)) return; await wait(250); } await snap('errore'); throw new Error(`Non succede: ${what}. Avviso: ${await js("document.querySelector('#luogo-errore').textContent")}`); };
const click = async (q) => { const s = JSON.stringify(q); await until(`document.querySelector(${s}) && !document.querySelector(${s}).disabled`, q); await js(`document.querySelector(${s}).click()`); };
const snap = async (name) => { await wait(400); writeFileSync(join(out, `mondo-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).result.data, 'base64')); };
const size = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const go = (k) => click(`#luogo-voci [data-luogo=${k}]`);
const saved = () => JSON.parse(readFileSync(join(data, 'giardino', 'giardino.json'), 'utf8')).stato, one = (name) => Object.values(saved().creatures).find((c) => c.name === name);
const bar = (k) => js(`Number(/(\\d+) per cento/.exec(document.querySelector('#luogo-bisogni [data-bisogno=${k}]').getAttribute('aria-label'))[1])`);
const cloud = (r) => until(`!document.querySelector('#luogo-nuvola').hidden && ${r}.test(document.querySelector('#luogo-nuvola').textContent)`, `dice ${r}`);
/** Niente deve uscire dai bordi né sovrapporsi ai tasti in basso. */
const fits = async (where) => { const bad = await js("(() => { const out = []; for (const b of document.querySelectorAll('#luogo button, #luogo-alto h2')) { if (b.closest('.scorre')) continue; const r = b.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.push(b.textContent.trim().slice(0, 30)); if (b.scrollWidth > b.clientWidth + 2 && b.clientWidth) out.push('tagliato: ' + b.textContent.trim().slice(0, 30)); } return out; })()"); assert.deepEqual(bad, [], where); };

const x = () => js("Math.round(document.querySelector('#vista').scrollLeft)"), mouse = (type, px, py, more = {}) => send('Input.dispatchMouseEvent', { type, x: px, y: py, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...more });
const visto = async (name) => { const b = await js(`(() => { const r = [...document.querySelectorAll('.vivo')].find((b) => b.textContent.includes('${name}')).getBoundingClientRect(); return [r.left + r.width / 2, r.bottom, innerWidth]; })()`); return b; };
/** Di quanto si alzano, a metà salto, piedi, coda e corpo: devono salire insieme. */
const salto = () => js(`(async () => { const v = [...document.querySelectorAll('.vivo')].find((b) => b.textContent.includes('Peggy')), g = v.querySelector('.salto'), cose = [...g.children], su = () => cose.map((e) => e.getBoundingClientRect().bottom);
  v.classList.remove('cammina'); await new Promise((r) => setTimeout(r, 900)); const prima = su(); v.classList.add('salta'); void v.offsetWidth; const a = g.getAnimations()[0]; a.pause(); a.currentTime = 240; await new Promise((r) => requestAnimationFrame(r)); const dopo = su(); a.play(); v.classList.remove('salta'); return { prese: cose.length, su: prima.map((p, i) => Math.round(p - dopo[i])) }; })()`);

try {
  await start(); await size(1280, 800); await wait(1500);
  step('il mondo è più largo dello schermo e ci stanno tutti, sparsi');
  const m = await js("({ largo: document.querySelector('#mondo').offsetWidth, schermo: innerWidth, x: [...document.querySelectorAll('.vivo')].map((b) => Math.round(new DOMMatrix(getComputedStyle(b).transform).e)) })"); console.log(JSON.stringify(m));
  assert.ok(m.largo >= m.schermo * 1.7); assert.ok(Math.max(...m.x) - Math.min(...m.x) > m.schermo, 'non sono ammucchiati');
  step('rotella, trascinamento, frecce e striscia');
  await js("document.querySelector('#vista').scrollTo({ left: 0, behavior: 'instant' })"); await wait(300); assert.equal(await x(), 0);
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 600, y: 300, deltaX: 0, deltaY: 300 }); await wait(900); const a = await x(); assert.ok(a > 100, `rotella: ${a}`);
  await mouse('mousePressed', 900, 260); for (let i = 1; i <= 8; i++) await mouse('mouseMoved', 900 - i * 40, 260); await mouse('mouseReleased', 580, 260); await wait(400); const b = await x(); assert.ok(b > a + 200, `mouse: ${a} ${b}`); assert.ok(await js("document.querySelector('#scheda').hidden"), 'trascinando non si apre nessuno');
  await js("dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))").catch(() => {}); await js("document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))"); await wait(900); assert.ok(await x() < b, 'freccia');
  const r = await js("(() => { const r = document.querySelector('#dove').getBoundingClientRect(); return [r.right - 4, r.top + r.height / 2]; })()"); await mouse('mousePressed', ...r); await mouse('mouseReleased', ...r); await wait(1000); assert.ok(await x() > m.largo - m.schermo - 60, 'in fondo a destra'); await snap('pc-destra');
  step('i monti seguono il prato a ogni punto dello scorrimento, senza passare dalla pagina');
  assert.ok(await js("document.querySelector('#scena').classList.contains('legata')"), 'il movimento è legato allo scorrimento');
  for (const parte of [0, 0.37, 1]) {
    const f = await js(`(async () => { const { PASSI } = await import('/paesaggio.js'), v = document.querySelector('#vista'); v.scrollTo({ left: (v.scrollWidth - v.clientWidth) * ${parte}, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 250)); return [...document.querySelectorAll('#fondali canvas')].map((c) => [c.dataset.strato, new DOMMatrix(getComputedStyle(c).transform).e, -v.scrollLeft * PASSI[c.dataset.strato]]); })()`);
    for (const [nome, vero, giusto] of f) assert.ok(Math.abs(vero - giusto) < 1.5, `${nome} a ${parte}: ${vero} invece di ${giusto}`);
  }
  step('il seme in mano: si sa se è maschio o femmina, e chiudendo a metà non si perde');
  const sesso = () => js("/<b>(maschio|femmina)<\\/b>/.exec(document.querySelector('#seme-sesso').innerHTML)?.[1]"), nato = one;
  const riapri = async () => { await wait(400); await send('Page.reload'); await wait(1200); await until("document.querySelector('#semina').open", 'la finestra del seme si riapre da sola'); };
  const scrivi = (t) => js(`(() => { const i = document.querySelector('#nome-seme'); i.value = '${t}'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('#apri-semina'); const primo = await sesso(); assert.ok(primo); await scrivi('Zenzero'); await snap('seme'); await riapri();
  assert.equal(await sesso(), primo); assert.equal(await js("document.querySelector('#nome-seme').value"), 'Zenzero');
  await js("(document.querySelector('#semina').close(), document.querySelector('#apri-semina').click())"); await wait(300); assert.equal(await sesso(), primo, 'chiudendo e riaprendo non se ne pesca un altro');
  await click('#pianta'); await until("!document.querySelector('#semina').open && [...document.querySelectorAll('.vivo')].some((b) => b.textContent.includes('Zenzero'))", 'nasce'); await wait(500);
  assert.equal(sexOf((await nato('Zenzero')).genome).sex, primo, 'nasce proprio quel seme'); await click('[data-fai=chiudi]');
  await click('#apri-semina'); await click('[data-seme=incrocio]'); await js("(() => { const r = document.querySelectorAll('[name=madre]')[1]; r.click(); })()"); const figlio = await sesso(), madre = await js("document.querySelector('[name=madre]:checked').value"); assert.ok(figlio && madre); await scrivi('Alloro'); await riapri();
  assert.deepEqual([await sesso(), await js("document.querySelector('#nome-seme').value"), await js("document.querySelector('[name=madre]:checked').value")], [figlio, 'Alloro', madre]);
  await click('#pianta'); await until("!document.querySelector('#semina').open", 'nasce il figlio'); await wait(500); const al = await nato('Alloro'); assert.equal(sexOf(al.genome).sex, figlio); assert.equal(al.parents[0], madre);
  assert.equal(JSON.parse(readFileSync(join(data, 'giardino', 'giardino.json'), 'utf8')).mano, undefined, 'piantato: in mano non resta niente'); await click('[data-fai=chiudi]'); await wait(700);
  step('scegliendone uno lontano la vista ci va');
  await js("[...document.querySelectorAll('.vivo')].find((b) => b.textContent.includes('Rosa')).click()"); await wait(1500); const v = await visto('Rosa'); assert.ok(Math.abs(v[0] - v[2] / 2) < 60, `Rosa sta a ${v}`); await snap('pc-scelta'); await click('[data-fai=chiudi]'); await wait(800);
  step('chi salta salta tutto intero'); const s = await salto(); console.log(JSON.stringify(s)); assert.ok(s.prese >= 3 && s.su.every((u) => u > 5) && Math.max(...s.su) - Math.min(...s.su) <= 6, 'piedi, coda e corpo insieme');
  step('uno schermo alto zero, come nel primo istante di una WebView, non blocca niente');
  const zero = await js("(async () => { const { paesaggio } = await import('/paesaggio.js'), tele = Object.fromEntries(['monti', 'boschi', 'collina', 'prato'].map((n) => [n, document.createElement('canvas')])); const come = { ora: 'giorno', tempo: 'sereno', vista: 390, larga: 1000, alta: 0, casa: 0.5, stagno: 0.7, data: new Date() }; const niente = await paesaggio(tele, come), vero = innerHeight, prima = Object.getOwnPropertyDescriptor(window, 'innerHeight'); Object.defineProperty(window, 'innerHeight', { value: 0, configurable: true }); dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 600)); Object.defineProperty(window, 'innerHeight', prima); dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 600)); return [niente, innerHeight === vero, document.querySelector('#terra').height > 100]; })()"); assert.deepEqual(zero, [null, true, true]);
  step('le ore del giorno, su telefono e PC');
  // L'ora dipende dal sole: si cerca un fuso dove adesso sia proprio quel momento.
  for (const nome of ['alba', 'sera', 'notte']) {
    let trovato = false; for (let d = -12; d <= 14 && !trovato; d++) { await send('Emulation.setTimezoneOverride', { timezoneId: `Etc/GMT${d > 0 ? '-' : '+'}${Math.abs(d)}` }); trovato = await js(`import('/comune/sole.js').then((m) => m.momento(Date.now())) `) === nome; } assert.ok(trovato, `da qualche parte adesso è ${nome}`);
    await send('Page.reload'); await wait(1500); await until("document.querySelectorAll('.vivo').length === 8 && document.body.classList.contains('dipinta')", nome); assert.equal(await js('document.body.dataset.ora'), nome);
    await size(1280, 800); await wait(1100); await snap(`pc-${nome}`); await size(412, 892, 2); await wait(1300); await snap(`tel-${nome}`);
  }
  step('il sole e il suo alone, a mezzogiorno col sereno');
  const sole = await js("(async () => { const { cielo } = await import('/paesaggio.js'), box = document.querySelector('#cielo'); cielo(box, { ora: 'giorno', tempo: 'sereno', data: new Date() }); const chiaro = (q) => { const t = box.querySelector(q), m = t.width / 2; return [m, 1].map((x) => t.getContext('2d').getImageData(x, x, 1, 1).data[3]); }; return [chiaro('.sole .alone'), chiaro('.sole .disco')]; })()");
  assert.ok(sole[0][0] > 100 && sole[1][0] > 240 && sole[0][1] === 0 && sole[1][1] === 0, `sole: ${JSON.stringify(sole)}`); await snap('tel-sole'); await size(1280, 800); await wait(900); await js("import('/paesaggio.js').then(({ cielo }) => { cielo(document.querySelector('#cielo'), { ora: 'giorno', tempo: 'sereno', data: new Date() }); })"); await snap('pc-sole');
  assert.deepEqual(errors, []); console.log('Tutto bene');
} finally { await stop(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit(0);
