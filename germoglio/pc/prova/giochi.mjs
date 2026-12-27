// Fotografa i minigiochi in formato telefono, tablet e PC, giocati da un dito finto:
// node prova/giochi.mjs [fase=0..3] [seme=...] [porta=9342] [lento=4] [gioco ...]. Fa anche la foto della pausa.
// lento=4 rallenta il processore di quattro volte e scrive quanto dura un fotogramma: da usare da solo, senza altre prove aperte.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES } from '../../../giochi-server/comune/games.js';
import { House, localDay } from '../../../giochi-server/comune/house.js';
import { emptyDay } from '../../../giochi-server/comune/growth.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'prova', 'schermate'); mkdirSync(out, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'germoglio-foto-')), args = process.argv.slice(2), option = (k, d) => args.find((a) => a.startsWith(`${k}=`))?.split('=')[1] ?? d, PORT = Number(option('porta', 9342)), slow = Number(option('lento', 0));
// Un giardino già pronto, con un Germoglio della fase chiesta e qualche record da battere.
const phase = Number(option('fase', 0)), now = Date.now();
const house = new House({ version: 2, devices: { io: { id: 'io', name: 'Prova', kind: 'pc', player: 'io', createdAt: now, days: {} } }, players: { io: { id: 'io', nick: 'Prova', createdAt: now, nascita: { g: 2, m: 7, a: 1990 } } }, people: {}, creatures: {}, collection: {}, records: { lucciole: { points: 2, at: now, by: null, who: null } }, lastTick: now });
const c = house.plant({ name: 'Peggy', seed: option('seme', 'peggy') });
for (let i = 1; i <= [0, 3, 13, 50][phase]; i++) c.days[localDay(now - i * 864e5)] = { ...emptyDay(), usual: 5000, steps: 6000, acqua: 2, carezza: 3, games: 2 };
house.settle(c);
mkdirSync(join(data, 'giardino'), { recursive: true });
writeFileSync(join(data, 'giardino', 'giardino.json'), JSON.stringify({ mia: 'io', io: null, noti: [], revisione: null, allineato: 0, meteo: null, stato: house.state }));
writeFileSync(join(data, 'giardino', 'visto.json'), '9999');
const child = spawn(createRequire(import.meta.url)('electron'), [root, `--user-data-dir=${data}`, `--remote-debugging-port=${PORT}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], { env: { ...process.env, GERMOGLIO_PROVA: data }, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, n = 0; const replies = new Map();
for (let i = 0; i < 40 && !ws; i++) {
  await wait(500);
  try { const [p] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.url.startsWith('germoglio:')); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, x) => { w.onopen = r; w.onerror = x; }); ws = w; } catch { /* aspetta */ }
}
ws.onmessage = (m) => { const d = JSON.parse(m.data); replies.get(d.id)?.(d); if (d.method === 'Runtime.exceptionThrown') console.log('ERRORE', d.params.exceptionDetails.exception?.description); };
const send = (method, params = {}) => new Promise((r) => { replies.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result?.value;
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
await send('Runtime.enable'); await wait(1000);
const only = args.filter((a) => !a.includes('=')), list = GAMES.filter((g) => !g.wrist && (!only.length || only.includes(g.key)));
for (const [shape, W, H, d] of [['telefono', 390, 844, 2], ['tablet', 1280, 800, 1]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: d, mobile: false });
  const snap = async (name) => { await wait(400); writeFileSync(join(out, `${shape}-${name}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data, 'base64')); };
  await js('Germoglio.indietro()'); await snap('giardino'); await js("document.querySelector('#apri-trasferimenti').click()"); await snap('trasferimenti'); await js("document.querySelector('#trasferimenti').close()");
  for (const g of list) {
    await js("document.querySelector('#apri-giochi').click()"); await js(`document.querySelector('[data-gioco="${g.key}"]').click()`); await wait(200);
    await js("document.querySelector('#partita-testo .si').click()"); await wait(300);
    const hold = ['carriola', 'pozzanghere', 'aquilone', 'respiro'].includes(g.key), draw = ['zen', 'mandala', 'fioritura', 'sassi', 'bruco'].includes(g.key), X = W / 2, Y = H / 2;
    // Nei giochi in cui si trascina il dito fa dei giri, avanti e indietro.
    for (let i = 0; i < 9 && draw; i++) {
      const a = i * 0.9, r = Math.min(W, H) * (0.12 + i * 0.03), at = (q) => [X + Math.cos(a + q) * r, H * 0.42 + Math.sin(a + q) * r];
      if (g.key === 'sassi') { await mouse('mousePressed', X + [0, 6, -5, 3][i % 4], Y); await mouse('mouseReleased', X, Y); await wait(1500); continue; }
      await mouse('mousePressed', ...at(0)); for (let q = 0.15; q < 2.2; q += 0.15) await mouse('mouseMoved', ...at(q)); await mouse('mouseReleased', ...at(2.2)); await wait(120);
    }
    if (hold) await mouse('mousePressed', X, Y);
    for (let i = 0; i < 9 && !hold && !draw; i++) {
      const x = X + Math.sin(i * 2.4) * Math.min(W, H) * 0.3, y = Y + Math.cos(i * 1.7) * Math.min(W, H) * 0.25;
      if (g.key === 'rigori') { if (i % 3 === 0) { await mouse('mousePressed', X, H * 0.8); await mouse('mouseMoved', X + 25, H * 0.6); await mouse('mouseReleased', X + 25, H * 0.6); } } else { await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); }
      await wait(330);
    }
    if (hold) { await wait(g.key === 'carriola' ? 4200 : 1200); }
    if (slow) {
      await send('Emulation.setCPUThrottlingRate', { rate: slow }); await wait(500);
      const [mid, high] = await js("new Promise((r) => { const t = []; let a = performance.now(); const f = (b) => { t.push(b - a); a = b; t.length < 90 ? requestAnimationFrame(f) : r([45, 85].map((i) => t.slice(1).sort((x, y) => x - y)[i])); }; requestAnimationFrame(f); })");
      await send('Emulation.setCPUThrottlingRate', { rate: 1 }); console.log(`${shape} ${g.key}: ${mid.toFixed(1)} ms, i peggiori ${high.toFixed(1)} ms`);
    }
    const shot = (await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data;
    writeFileSync(join(out, `${shape}-${g.key}.jpg`), Buffer.from(shot, 'base64'));
    if (hold) await mouse('mouseReleased', X, Y);
    if (g === list[0]) { await js("document.querySelector('#partita-esci').click()"); await snap('pausa'); await js("document.querySelector('[data-fai=riprendi]').click()"); await snap('conto'); }
    await js('Germoglio.indietro()'); await js("if (document.querySelector('#partita').open) Germoglio.indietro()"); await js("document.querySelector('#giochi').close()"); await wait(150);
  }
}
// Un foglio solo con tutte le foto, per guardarle insieme.
for (const shape of ['telefono', 'tablet']) {
  const { readFileSync } = await import('node:fs');
  const cells = list.map((g) => `<figure style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${readFileSync(join(out, `${shape}-${g.key}.jpg`)).toString('base64')}"></figure>`).join('');
  const cols = shape === 'telefono' ? 6 : 3;
  writeFileSync(join(out, `foglio-${shape}.html`), `<body style="margin:0;display:grid;gap:8px;grid-template-columns:repeat(${cols},1fr);background:#fff">${cells}`);
}
const main = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r) => { main.onopen = r; });
main.send('{"id":1,"method":"Browser.close"}'); await new Promise((r) => child.once('exit', r)); process.exit();
