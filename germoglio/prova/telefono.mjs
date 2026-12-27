// Prova dell'app su un emulatore Android vero, con il server vero: node prova/telefono.mjs CARTELLA_IMMAGINI
// Serve l'APK compilato con -Pprova=http://10.0.2.2:8081/ e Node 22 (parla con la pagina tramite adb).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPostino } from '../../giochi-server/postino/locale.js';
import { provaAvvisi } from './avvisi-telefono.mjs';

const out = process.argv[2]; mkdirSync(out, { recursive: true });
const server = fileURLToPath(new URL('../../giochi-server/', import.meta.url));
const apk = fileURLToPath(new URL('../telefono/build/outputs/apk/debug/telefono-debug.apk', import.meta.url));
const APP = 'com.sme1211.germoglio', HOME = 'http://10.0.2.2:8080';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8, timeout: 180_000 });
const shell = (...a) => adb('shell', ...a).toString().trim();
const step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);

// ---------- casa e pagina degli aggiornamenti ----------
const dati = mkdtempSync(join(tmpdir(), 'germoglio-')), env = { ...process.env, DATI: dati, PORTA: '8080' };
const startHome = () => spawn('node', ['src/server.js'], { cwd: server, env, stdio: 'inherit' });
let home = startHome();
const site = mkdtempSync(join(tmpdir(), 'rilascio-'));
execFileSync('node', ['app/rilascio.mjs', site, apk, apk, apk], { cwd: server, stdio: 'inherit' });
const sheet = join(site, 'aggiornamenti.json'), first = JSON.parse(readFileSync(sheet));
const publish = (data) => writeFileSync(sheet, JSON.stringify(data));
http.createServer((q, r) => { try { const b = readFileSync(join(site, basename(q.url))); r.writeHead(200, { 'content-length': b.length }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8081);
const postino = await startPostino(8082, '0.0.0.0');

// ---------- la pagina dentro l'app ----------
let ws, last = 0; const replies = new Map();
async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const pid = shell('pidof', APP);
      adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
      const [page] = (await (await fetch('http://127.0.0.1:9222/json')).json()).filter((p) => p.type === 'page');
      ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
      // Se l'app si chiude da sola, chi aspetta una risposta deve saperlo: altrimenti la prova resta ferma per sempre.
      const mine = ws; mine.onclose = () => { if (ws === mine) for (const [id, r] of replies) { replies.delete(id); r({ result: { exceptionDetails: { text: 'chiusa', exception: { description: 'La pagina si è chiusa da sola' } } } }); } };
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { replies.get(d.id)?.(d); replies.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') console.log('ERRORE PAGINA', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
      await send('Runtime.enable');
      if (await js("document.readyState === 'complete' && Boolean(window.Germoglio)")) return;
    } catch { /* non ancora pronta */ }
    await wait(1000);
  }
  throw new Error('La pagina non si apre');
}
const send = (method, params = {}) => new Promise((r, x) => { const id = ++last, late = setTimeout(() => { replies.delete(id); x(new Error(`Nessuna risposta in 60 secondi: ${JSON.stringify(params).slice(0, 200)}`)); }, 60_000); replies.set(id, (d) => { clearTimeout(late); r(d); }); ws.send(JSON.stringify({ id, method, params })); });
// Un clic dato dal codice non è un dito: senza dirlo, dopo 90 secondi la pagina si crede sola e chiude la scheda del Germoglio.
const TOCCO = "const tocco = () => dispatchEvent(new PointerEvent('pointerdown'));";
async function js(code) {
  const { result } = await send('Runtime.evaluate', { expression: `(async()=>{${TOCCO} return (${code})})()`, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? code);
  return result.result.value;
}
async function until(code, text = code) { for (let i = 0; i < 40; i++) { if (await js(code)) return; await wait(500); } shot('errore'); console.log('Sullo schermo:', await js("JSON.stringify({ finestre: [...document.querySelectorAll('dialog[open]')].map((d) => d.id + ': ' + d.innerText.slice(0, 300)), scheda: document.querySelector('#scheda').innerText.slice(0, 200), avviso: document.querySelector('#avviso').textContent, chi: JSON.parse(Nativo.leggi('giardino') || '{}').stato && Object.values(JSON.parse(Nativo.leggi('giardino')).stato.creatures).map((c) => [c.name, c.place]) })")); throw new Error(`Non succede: ${text}`); }
const has = (text) => until(`document.body.innerText.includes(${JSON.stringify(text)})`, text);
const click = async (q) => { await until(`document.querySelector(${JSON.stringify(q)}) && !document.querySelector(${JSON.stringify(q)}).disabled`, q); await js(`(tocco(), document.querySelector(${JSON.stringify(q)}).click())`); await wait(300); };
const fill = (q, v) => js(`document.querySelector(${JSON.stringify(q)}).value = ${JSON.stringify(v)}`);
function shot(name) { writeFileSync(join(out, `${name}.png`), adb('exec-out', 'screencap', '-p')); }
async function start() { shell('am', 'start', '-W', '-n', `${APP}/.telefono.MainActivity`); await connect(); }
const stop = () => { ws?.close(); shell('am', 'force-stop', APP); };
const creatures = () => Object.values(JSON.parse(readFileSync(join(dati, 'germoglio.json'))).creatures);

const water = () => Object.values(creatures()[0].days).reduce((n, d) => n + (d.acqua ?? 0), 0);

/** "System UI non risponde": capita sulla macchina di prova, che fa tutto con due processori. Si dice di chi è e si tocca Aspetta. */
async function sgombra() {
  for (let i = 0; i < 4; i++) {
    const chi = /Application Not Responding: (\S+?)\}/.exec(shell('dumpsys', 'window', 'windows'))?.[1]; if (!chi) return;
    console.log(`ANDROID DICE CHE NON RISPONDE: ${chi}`);
    try { shell('uiautomator', 'dump', '/sdcard/avviso.xml'); const b = /resource-id="android:id\/aerr_wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(shell('cat', '/sdcard/avviso.xml')); if (b) shell('input', 'tap', String((+b[1] + +b[3]) / 2 | 0), String((+b[2] + +b[4]) / 2 | 0)); } catch { /* lo schermo si muove ancora */ }
    await wait(2000);
  }
}

try {
  // Appena acceso, l'emulatore può non avere ancora la rete.
  for (let i = 0; i < 60; i++) { try { shell('ping', '-c', '1', '-W', '1', '10.0.2.2'); break; } catch { await wait(1000); } }
  // Gli avvisi di Android sulle altre app dell'emulatore ("Pixel Launcher non risponde") coprirebbero le finestre da provare.
  shell('settings', 'put', 'global', 'hide_error_dialogs', '1');
  adb('install', '-r', apk);
  // Appena acceso, Android 16 aggiorna mezzo sistema e chiude i processi che non rispondono: si aspetta che respiri.
  for (let i = 0; i < 18 && parseFloat(shell('cat', '/proc/loadavg')) > 3; i++) await wait(5000);
  step('prima apertura, senza server');
  await start(); await has('Un giardino tutto tuo'); await wait(1000); shot('1-benvenuto');
  console.log('WebView', await js('navigator.userAgent'));
  await fill('#primo-nome', 'Anna'); await fill('#primo-giorno', '2'); await fill('#primo-mese', '7'); await click('#presentazioni .si'); await until("document.querySelector('#apri-abbina').textContent === 'Anna'", 'il nome senza server');
  await click('#apri-semina'); await fill('#nome-seme', 'Fuori'); await click('#pianta'); await has('Fuori');
  // Il paesaggio si dipinge a pezzi: deve finire, e intanto la pagina deve rispondere.
  const via = Date.now(); let lenta = 0; while (!await js("document.body.classList.contains('dipinta')")) { if (Date.now() - via > 120_000) throw new Error('Il paesaggio non finisce di dipingersi'); const t = Date.now(); await js('1'); lenta = Math.max(lenta, Date.now() - t); await wait(200); }
  console.log(`Paesaggio dipinto dopo altri ${Date.now() - via} ms, risposta più lenta ${lenta} ms, schermo ${await js('[innerWidth, innerHeight, devicePixelRatio].join()')}`);
  await wait(1500); shot('2-giardino');

  step('chiusa e riaperta: il Germoglio resta');
  stop(); await start(); await has('Fuori');

  step('un amico lontano: un dono via Internet');
  const leo = await postino.post.ask({ azione: 'iscrivi', nick: 'Leo' }), ask = (azione, more) => postino.post.ask({ ...leo, azione, ...more });
  await click('#apri-semina'); await fill('#nome-seme', 'Dono'); await click('#pianta'); await has('Dono');
  await click('#apri-trasferimenti'); await click('[data-scambi]'); console.log('NFC', await js('Nativo.nfc()'));
  await click('[data-azione=codice]'); await until("document.querySelector('.codice')", 'codice amico'); await wait(500); shot('2-scambi');
  const mine = await js("document.querySelector('.codice').textContent");
  await fill('#codice-altrui', leo.codice); await click('[data-azione=amico]'); await has('Aspetta la sua risposta'); await ask('amicizia', { con: mine, si: true });
  await click('#chiudi-scambi'); await click('#apri-trasferimenti'); await click('[data-scambi]'); await until("!document.querySelector('#scambi-corpo').innerText.includes('Aspetta la sua')", 'amici');
  await js("[...document.querySelectorAll('#scambi [data-germoglio]')].find((b) => b.innerText.includes('Dono')).click()"); await click('[data-azione=manda]'); await has('Dono per Leo');
  const gift = (await ask('stato')).proposte[0]; await ask('accetta', { id: gift.id });
  await click('#chiudi-scambi'); await click('#apri-trasferimenti'); await click('[data-scambi]'); await until("!Object.values(JSON.parse(Nativo.leggi('giardino')).stato.creatures).some((c) => c.name === 'Dono')", 'Dono è partito'); await click('#chiudi-scambi');
  await click('#apri-erbario'); await until("/Donat[oa] a Leo/.test(document.body.innerText)", 'donato a Leo'); await wait(500); shot('2-erbario'); await js("document.querySelector('#erbario').close()");
  assert.match(shell('dumpsys', 'package', APP), /telefono\.CardService/, 'la tessera degli scambi è registrata');

  step('copia di sicurezza: si apre la finestra di Android');
  await click('#apri-abbina'); await js("document.querySelector('[data-app=salva]').click()"); await wait(4000); shot('2-copia');
  assert.match(shell('dumpsys', 'activity', 'activities').split('\n').find((l) => /ResumedActivity/.test(l)) ?? '', /documentsui/i, 'finestra dei file');
  await sgombra(); shell('input', 'keyevent', 'KEYCODE_BACK'); await wait(1000); shell('input', 'keyevent', 'KEYCODE_BACK'); await wait(1500); await start(); await js("document.querySelectorAll('dialog[open]').forEach((d) => d.close())");

  step('un pezzo da stampare in 3D si salva dove dice la persona');
  await js("(window.salvato = null, window.primaRisposta = Germoglio.risposta, Germoglio.risposta = (id, s, t) => { if (id === 987001) window.salvato = [s, t]; else primaRisposta(id, s, t); }, Nativo.salvaFile(987001, 'prova-medaglia-60mm.3mf', btoa('pezzo di prova')))"); await wait(4000); shot('2-pezzo');
  let box = null; // la finestra di Android arriva quando può: su una macchina lenta anche dopo molti secondi
  for (let i = 0; i < 12 && !box; i++) { await sgombra(); try { shell('uiautomator', 'dump', '/sdcard/finestra.xml'); box = /text="(?:SAVE|Save|Salva)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(shell('cat', '/sdcard/finestra.xml')); } catch { /* lo schermo si muove ancora */ } if (!box) await wait(3000); }
  assert.ok(box, 'la finestra per salvare');
  shell('input', 'tap', String((+box[1] + +box[3]) / 2 | 0), String((+box[2] + +box[4]) / 2 | 0));
  // La finestra di Android si chiude da sola a file scritto. Riportare avanti l'app prima vorrebbe dire annullare.
  for (let i = 0; i < 40 && !(shell('dumpsys', 'activity', 'activities').split('\n').find((l) => /ResumedActivity/.test(l)) ?? '').includes(APP); i++) await wait(500);
  await start(); await until('window.salvato', 'la risposta del salvataggio'); assert.deepEqual(await js('window.salvato'), [200, '']);
  assert.equal(shell('find /sdcard/ -name "prova-medaglia-60mm.3mf*" -type f 2>/dev/null | head -1 | xargs cat'), 'pezzo di prova', 'il file è quello, con il suo nome'); await js('(Germoglio.risposta = primaRisposta, 0)');
  assert.equal(await js("(Nativo.salvaFile(987002, '../furbo.apk', 'eA=='), 0)"), 0);

  step('entra nel giardino di casa');
  await click('#apri-abbina'); await fill('#indirizzo', HOME); await click('[data-app=indirizzo]'); shot('3-profilo');
  await click('[data-entra]'); await click('[data-modo=nuovo]');
  const code = /\d{3} \d{3}/.exec(execFileSync('node', ['src/codice.js'], { cwd: server, env }).toString())[0].replace(' ', '');
  for (const [q, v] of [['#codice', code], ['#nickname', 'Prova'], ['#password', 'semi-di-zucca'], ['#ripeti', 'semi-di-zucca']]) await fill(q, v);
  await click('#conferma-abbina');
  await until("document.querySelector('#apri-abbina').textContent === 'Prova'", 'profilo creato');
  await until("JSON.parse(Nativo.leggi('coda')).azioni.length === 0", 'coda consegnata');
  await wait(1500); assert.deepEqual(creatures().map((c) => c.name), ['Fuori']);
  assert.equal(await js("(Nativo.leggi('giardino') + JSON.stringify(localStorage)).includes('token')"), false, 'la pagina non vede il token');

  step('server spento: si gioca, poi al ritorno arriva tutto');
  home.kill(); await wait(500);
  await js("tocco(), [...document.querySelectorAll('.vivo')].find((b) => /Fuori/.test(b.textContent + b.getAttribute('aria-label'))).click()"); await click('[data-fai=acqua]'); await wait(700); shot('4-scheda');
  await click('[data-fai=gioca]'); await has('Per giocare con Fuori'); shot('5-trasferimenti'); await click('[data-dove=con-me]'); await has('Rimanda'); await js("document.querySelector('#trasferimenti').close()");
  await click('[data-fai=gioca]'); await wait(500); shot('5-giochi');
  await click('[data-gioco=lucciole]'); await click('#partita-testo .si'); await wait(3500); shot('6-lucciole');
  await sgombra(); shell('input', 'keyevent', 'KEYCODE_BACK'); await has('In pausa'); shot('6-pausa');
  shell('input', 'keyevent', 'KEYCODE_BACK'); await until("!document.querySelector('#partita').open", 'indietro due volte chiude la partita');
  await js("document.querySelector('#giochi').close()");
  assert.equal(water(), 0, 'a server spento a casa non cambia niente');
  home = startHome(); await wait(1500); shell('input', 'keyevent', 'KEYCODE_HOME'); await wait(1000); await start();
  await until("JSON.parse(Nativo.leggi('coda')).azioni.length === 0", 'coda consegnata al ritorno');
  await wait(1500); assert.equal(water(), 1, 'l\'annaffiatura fatta fuori è a casa');
  await js("Germoglio.indietro()"); await click('#apri-erbario'); await click('[data-vista=collezione]'); await wait(700); shot('7-collezione'); await js("document.querySelector('#erbario').close()");

  step('i luoghi della cura, con il dito');
  const kept = () => js("JSON.parse(Nativo.leggi('giardino')).stato"), middle = (q, y = 0.5) => js(`(() => { const r = document.querySelector('${q}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * ${y}, r.width, r.height]; })()`);
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await click('#apri-cura'); await until("document.querySelector('#luogo').open", 'si apre la cura'); await wait(600); shot('12-orto');
  const carrots = (await kept()).cura.dispensa.carota, a = await middle('[data-cibo=carota]'), b = await middle('#luogo-corpo', 0.6);
  await touch('touchStart', a[0], a[1]); for (let i = 1; i <= 10; i++) { await touch('touchMove', a[0] + (b[0] - a[0]) * i / 10, a[1] + (b[1] - a[1]) * i / 10); await wait(16); } await touch('touchEnd'); await wait(1200);
  assert.equal((await kept()).cura.dispensa.carota, carrots - 1, 'la carota trascinata si mangia');
  await click('[data-ripiano=semi]'); await click('[data-seme=ravanello]'); await click('[data-posto="0"]'); await until("/Ravanello/.test(document.querySelector('[data-posto=\"0\"]').textContent)", 'seminato');
  await click('#luogo-voci [data-luogo=stagno]'); await wait(400); const c = await middle('#luogo-corpo', 0.6);
  await touch('touchStart', c[0], c[1]); for (let i = 1; i < 260 && !(await js("/^100/.test(/(\\d+) per cento/.exec(document.querySelector('#luogo-bisogni [data-bisogno=freschezza]').getAttribute('aria-label'))[1])")); i++) { await touch('touchMove', c[0] + c[2] * 0.26 * Math.cos(i * 0.7), c[1] + c[3] * 0.18 * Math.sin(i * 0.9)); if (i === 40) shot('12-stagno'); } await touch('touchEnd');
  await until("/^100/.test(/(\\d+) per cento/.exec(document.querySelector('#luogo-bisogni [data-bisogno=freschezza]').getAttribute('aria-label'))[1])", 'lavato strofinando');
  await click('#luogo-voci [data-luogo=nido]'); await wait(500); shot('12-nido'); await click('#luogo-voci [data-luogo=mercatino]'); await wait(500); shot('12-mercatino');
  shell('input', 'keyevent', 'KEYCODE_BACK'); await until("!document.querySelector('#luogo').open", 'indietro torna nel giardino');
  await until("JSON.parse(Nativo.leggi('coda')).azioni.length === 0", 'anche la cura arriva a casa'); await wait(1500);
  assert.equal(JSON.parse(readFileSync(join(dati, 'germoglio.json'))).cura.orto[0]?.seme, 'ravanello', 'il server ha lo stesso orto');

  await provaAvvisi({ shell, js, until, has, click, wait, step, shot, start, APP, disconnect: () => ws?.close() });

  step('app nuova: pagina, scarico, installatore di Android');
  publish({ ...first, app: { ...first.app, url: `http://10.0.2.2:8081/download/v9.9/${basename(first.app.url)}`, codice: 999, nome: '9.9', novita: ['Solo per prova'] } });
  await click('#apri-abbina'); await click('[data-app=cerca]'); await has('È uscito Germoglio 9.9'); await wait(500); shot('8-aggiornamento');
  await click('[data-app=installa]'); await wait(6000); shot('9-installatore');
  const top = shell('dumpsys', 'activity', 'activities').split('\n').find((l) => /ResumedActivity/.test(l)) ?? '';
  console.log(top.trim()); assert.match(top, /packageinstaller|settings/i, 'si apre l\'installatore');
  shell('input', 'keyevent', 'KEYCODE_BACK'); stop();

  step('formato tablet, in orizzontale');
  shell('wm', 'size', '2560x1600'); shell('wm', 'density', '320'); await wait(2500); await start(); await wait(2000); shot('10-tablet');
  await click('#apri-giochi'); await wait(500); shot('11-tablet-giochi');
  const vera = fileURLToPath(new URL('../germoglio-telefono.apk', import.meta.url));
  if (existsSync(vera)) {
    step('l\'APK che si pubblica, con la firma vera, si installa e si apre');
    ws?.close(); adb('uninstall', APP); adb('install', vera); shell('am', 'start', '-W', '-n', `${APP}/.telefono.MainActivity`); await wait(15_000); shot('13-pubblicata');
    assert.ok((shell('dumpsys', 'activity', 'activities').split('\n').find((l) => /ResumedActivity/.test(l)) ?? '').includes(APP), 'resta aperta'); assert.doesNotMatch(shell('dumpsys', 'package', APP), /flags=\[[^\]]*DEBUGGABLE/);
  }
  step('tutto a posto');
} catch (e) {
  console.error(e);
  try { shot('errore'); } catch { /* emulatore chiuso */ }
  for (const [what, ...cmd] of [['Chiusure', 'logcat', '-b', 'crash', '-d', '-t', '80'], ['Perché si è chiusa', 'dumpsys', 'activity', 'exit-info', APP]]) try { console.log(`--- ${what}\n${shell(...cmd).slice(0, 6000)}`); } catch { /* emulatore chiuso */ }
  // Se l'emulatore è morto anche questo fallisce: senza il try il server resterebbe acceso e la prova appesa.
  try { console.log(shell('logcat', '-d', '-t', '300', '*:W').split('\n').filter((l) => /germoglio|chromium|AndroidRuntime/i.test(l)).slice(-60).join('\n')); } catch { console.log('Emulatore spento'); }
  process.exitCode = 1;
}
home.kill();
process.exit();
