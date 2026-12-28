// Prova del giardino da fuori casa, con la finestra vera: a casa, fuori dietro una finta porta di Cloudflare, in casa d'altri.
// npm run gioco && node prova/fuori.mjs     Serve openssl per il certificato di prova, che resta in una cartella temporanea.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../../giochi-server/src/server.js';

const root = fileURLToPath(new URL('..', import.meta.url)), base = mkdtempSync(join(tmpdir(), 'germoglio-fuori-')), PORT = 9371;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), step = (t) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`), errors = [];
const ID = `${'a1'.repeat(16)}.access`, SEGRETO = 'b2'.repeat(32), listen = (s, p = 0) => new Promise((ok) => { s.listen(p, '127.0.0.1', () => ok(s.address().port)); });
const shut = (s) => new Promise((ok) => { s.close(ok); s.closeAllConnections(); });

// Il server vero, raggiunto da due strade: la rete di casa (http) e la porta di Cloudflare (https, con la chiave).
spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=prova', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', join(base, 'k.pem'), '-out', join(base, 'c.pem')], { env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
let home, behind, chiave = true, passati = 0;
const pass = (q, r) => { const p = http.request({ host: '127.0.0.1', port: behind, path: q.url, method: q.method, headers: q.headers }, (x) => { r.writeHead(x.statusCode, x.headers); x.pipe(r); }); p.on('error', () => r.destroy()); q.pipe(p); };
const gate = https.createServer({ key: readFileSync(join(base, 'k.pem')), cert: readFileSync(join(base, 'c.pem')) }, (q, r) => {
  if (!chiave || q.headers['cf-access-client-id'] !== ID || q.headers['cf-access-client-secret'] !== SEGRETO) { r.writeHead(chiave ? 302 : 403, { location: 'https://accesso.example/', 'content-type': 'text/html' }); return r.end('<html>Accesso</html>'); }
  passati++; pass(q, r);
});
const porta = await listen(gate), casa = join(base, 'casa'); await import('node:fs').then((f) => f.mkdirSync(casa));
writeFileSync(join(casa, 'fuori.json'), JSON.stringify({ url: `https://127.0.0.1:${porta}`, id: ID, segreto: SEGRETO }));
home = await createApp({ dir: casa, log: () => {} }); behind = await listen(home.server);
let lan = http.createServer(pass); const numero = await listen(lan);

const data = join(base, 'app'), child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion'], { env: { ...process.env, GERMOGLIO_PROVA: data, GERMOGLIO_STRADA: '4000', NODE_EXTRA_CA_CERTS: join(base, 'c.pem') }, stdio: 'ignore' });
let ws, n = 0; const replies = new Map();
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>(${e}))()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(`${e}: ${result.exceptionDetails.exception?.description}`); return result.result.value; };
const until = async (e, what = e) => { for (let i = 0; i < 60; i++) { if (await js(e)) return; await wait(250); } throw new Error(`Non succede: ${what}`); };
const click = async (q) => { await until(`Boolean(document.querySelector(${JSON.stringify(q)}))`, q); await js(`document.querySelector(${JSON.stringify(q)}).click()`); };
const fill = (q, v) => js(`(document.querySelector(${JSON.stringify(q)}).value = ${JSON.stringify(v)}, true)`);
const has = (t) => until(`document.body.innerText.includes(${JSON.stringify(t)})`, t);
const semina = async (nome) => { await click('#apri-semina'); await fill('#nome-seme', nome); await click('#pianta'); await has(nome); };
const nomi = () => Object.values(home.garden.state.creatures).map((c) => c.name).sort().join();
const arriva = async (atteso) => { for (let i = 0; i < 60; i++) { if (nomi() === atteso) return; await wait(250); } throw new Error(`A casa c'è ${nomi()}, non ${atteso}`); };
const acqua = () => Object.values(home.garden.state.creatures).reduce((n, c) => n + Object.values(c.days).reduce((m, d) => m + (d.acqua ?? 0), 0), 0);
const annaffia = async (nome) => { await js(`(document.querySelectorAll('dialog[open]').forEach((d) => d.close()), [...document.querySelectorAll('.vivo')].find((b) => (b.textContent + b.getAttribute('aria-label')).includes('${nome}')).click())`); await click('[data-fai=acqua]'); await wait(300); };
const sveglia = () => js("document.dispatchEvent(new Event('visibilitychange'))");
try {
  for (let i = 0; i < 60 && !ws; i++) { await wait(400); try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.url.startsWith('germoglio:')), w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* non ancora */ } }
  ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); replies.delete(d.id); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  await send('Runtime.enable'); await until("Boolean(window.Germoglio) && document.readyState === 'complete'", 'si apre');

  step('a casa: il dispositivo entra e riceve la strada da fuori');
  await fill('#primo-nome', 'Anna'); await fill('#primo-giorno', '2'); await fill('#primo-mese', '7'); await click('#presentazioni .si'); await until("!document.querySelector('dialog[open] [data-p]')", 'benvenuto finito').catch(() => {});
  await js("(document.querySelectorAll('dialog[open]').forEach((d) => d.close()), true)");
  await js("Nativo.cambiaIndirizzo('http://127.0.0.1:9')"); await click('#apri-abbina'); await fill('#indirizzo', `http://127.0.0.1:${numero}`); await click('[data-app=indirizzo]'); await js("(document.querySelector('#profilo details').open = true)"); await wait(300);
  await click('[data-entra]'); await click('[data-modo=nuovo]');
  for (const [q, v] of [['#codice', await home.newCode()], ['#nickname', 'Prova'], ['#password', 'semi-di-zucca'], ['#ripeti', 'semi-di-zucca']]) await fill(q, v);
  await click('#conferma-abbina'); await until("document.querySelector('#apri-abbina').textContent === 'Prova'", 'profilo creato');
  await semina('Uno'); await arriva('Uno');
  const disco = () => readFileSync(join(data, 'giardino', 'impostazioni.json'), 'utf8');
  for (let i = 0; i < 40 && !JSON.parse(disco()).segreti?.fuori; i++) await wait(250);
  assert.ok(JSON.parse(disco()).segreti.fuori, 'la strada è arrivata'); assert.ok(!disco().includes(SEGRETO) && !disco().includes(ID), 'su disco è cifrata');
  assert.equal(await js("new Promise((ok) => { const f = Germoglio.risposta; Germoglio.risposta = (id, s, t) => (id === 987654 ? (Germoglio.risposta = f, ok(t)) : f(id, s, t)); Nativo.chiedi(987654, 'GET', '/api/fuori', ''); })"), '{}', 'la pagina non la vede');
  assert.equal(await js("Nativo.leggi('impostazioni')"), ''); assert.equal(passati, 0, 'a casa non si passa da Internet');

  step('fuori: la rete di casa sparisce, il giardino arriva da Cloudflare');
  await shut(lan); await wait(300); await semina('Due'); await sveglia(); await arriva('Due,Uno'); assert.ok(passati > 0); assert.equal(await js('Nativo.dove()'), 'fuori');
  await click('#apri-abbina'); await has('giardino di casa, da fuori'); await js("document.querySelector('#profilo').close()");

  step('in casa d\'altri: allo stesso indirizzo c\'è un altro apparecchio, che non riceve la chiave');
  const curioso = []; lan = http.createServer((q, r) => { curioso.push(q.headers); r.writeHead(200, { 'content-type': 'application/json' }); r.end('{"token":"falso"}'); }); await listen(lan, numero);
  await wait(4500); await semina('Tre'); await sveglia(); await arriva('Due,Tre,Uno');
  assert.ok(curioso.length > 0, 'è stato guardato'); assert.ok(curioso.every((h) => !h.authorization && !h['cf-access-client-secret']), 'ma non ha ricevuto niente');

  step('Cloudflare chiude la porta: si continua a giocare, e nessuno viene scollegato');
  chiave = false; await annaffia('Uno'); await sveglia(); await wait(2500); assert.equal(acqua(), 0); assert.equal(await js("JSON.parse(Nativo.leggi('coda')).azioni.length"), 1); assert.equal(await js('Nativo.abbinato()'), true);

  step('di nuovo a casa: arriva quello che mancava');
  await shut(lan); lan = http.createServer(pass); await listen(lan, numero); await wait(4500); await annaffia('Due'); await sveglia(); for (let i = 0; i < 40 && acqua() < 2; i++) await wait(250); assert.equal(acqua(), 2); assert.equal(await js('Nativo.dove()'), 'casa');
  assert.deepEqual(errors, []); console.log('Tutto bene');
} catch (e) { console.error(e); try { console.log(await js("document.body.innerText.slice(0, 800)")); } catch { /* chiusa */ } process.exitCode = 1; } finally { const via = new Promise((r) => child.once('exit', r)); child.kill(); await via; await wait(400); await shut(gate); await shut(lan); await home.close(); rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
process.exit();
