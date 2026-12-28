// Mette insieme le immagini della pagina pubblica: npx electron prova/vetrina-composta.mjs, dopo vetrina.mjs, giochi.mjs e le schermate dell'orologio (:orologio:testDebugUnitTest).
// Escono in immagini. I Germogli sono disegnati dalle regole del gioco, non ritoccati.
import { app, BrowserWindow } from 'electron';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { drawGermoglio } from '../../../giochi-server/comune/draw.js';
import { newGenome } from '../../../giochi-server/comune/genome.js';
import { AXES } from '../../../giochi-server/comune/growth.js';

const foto = fileURLToPath(new URL('schermate/', import.meta.url)), out = fileURLToPath(new URL('../../../immagini/', import.meta.url)), polso = new URL('../../orologio/build/schermate/', import.meta.url), via = (f) => pathToFileURL(join(foto, f)).href;
const chi = (seme, o = {}) => drawGermoglio(newGenome(seme), { stage: 3, axes: [AXES[seme.length % 6]], mood: 'sereno', luce: 'giorno', ...o });
const CSS = `*{box-sizing:border-box}body{margin:0;background:#17231c;color:#f4efdf;font-family:"Segoe UI",Arial,sans-serif}svg{display:block;height:auto}
.fila{display:flex;gap:22px;padding:26px;justify-content:center}.fila figure{margin:0;flex:1;text-align:center;min-width:0}.fila img{width:100%;display:block;border-radius:22px}figcaption{font-size:26px;font-weight:600;padding-top:14px}figcaption small{display:block;font-size:20px;font-weight:400;color:#c9d6c4;padding-top:3px}`;
const fila = (l, altro = '') => `<div class="fila" ${altro}>${l.map(([img, t, s]) => `<figure>${img}<figcaption>${t}${s ? `<small>${s}</small>` : ''}</figcaption></figure>`).join('')}</div>`, scatto = (f) => `<img src="${via(f)}">`, tondo = (f) => `<img style="border-radius:50%;box-shadow:0 0 0 10px #0b120e,0 0 0 13px #4a5b50" src="${new URL(f, polso).href}">`;
const QUADRI = {
  'banner.jpg': [1600, 482, `<style>html,body{height:100%}body{background:url(${via('vetrina-sfondo.jpg')}) center/cover no-repeat}.velo{position:absolute;inset:0;background:linear-gradient(90deg,rgba(16,34,24,.86),rgba(16,34,24,.55) 46%,rgba(16,34,24,0) 72%)}h1{position:absolute;left:76px;top:96px;margin:0;font:700 118px "Times New Roman",serif;letter-spacing:2px}p{position:absolute;left:82px;top:246px;margin:0;font-size:31px;font-weight:600;line-height:1.4}.chi{position:absolute;right:44px;bottom:10px;display:flex;align-items:flex-end}.chi svg{margin-left:-14px}</style><div class="velo"></div><h1>Germoglio</h1><p>Pianti un seme, nasce qualcuno<br>che non somiglia a nessun altro.</p><div class="chi">${[['leo', 200], ['peggy', 236], ['rosa', 210], ['timo', 224]].map(([k, w]) => `<div style="width:${w}px">${chi(k, { mood: 'felice' })}</div>`).join('')}</div>`],
  'crescita.jpg': [1600, 470, fila([['Seme', 'Dorme e aspetta', 0], ['Germoglio', 'Muove i primi passi', 1], ['Arbusto', 'Mostra il carattere', 2], ['Adulto', 'La forma dipende da come vive', 3]].map(([t, s, stage]) => [chi('peggy', { stage, axes: stage === 3 ? ['calma'] : [] }), t, s]), 'style="padding:20px 60px"')],
  'germogli.jpg': [1600, 560, `<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px 18px;padding:24px 40px">${['ortica', 'menta', 'leo', 'rosa', 'zenzero', 'timo', 'salvia', 'mirto', 'oliva', 'alloro', 'viola', 'cumino'].map((k, i) => chi(k, { axes: [AXES[i % 6]], mood: ['sereno', 'felice'][i % 2] })).join('')}</div>`],
  'telefono-1.jpg': [1600, 912, fila([['vetrina-tel-giardino.jpg', 'Il giardino'], ['vetrina-tel-orto.jpg', 'L\'orto'], ['vetrina-tel-stagno.jpg', 'Lo stagno'], ['vetrina-tel-mercatino.jpg', 'Il mercatino']].map(([f, t]) => [scatto(f), t]))],
  'orologio.jpg': [1600, 440, fila([['insieme.png', 'Con te'], ['scegli.png', 'Chi portare'], ['giochi.png', 'I giochi'], ['gioco-rugiada.png', 'Rugiada']].map(([f, t]) => [tondo(f), t]), 'style="padding:34px 60px;gap:56px"')],
  'giochi-1.jpg': [1600, 912, fila([['aquilone', 'Aquilone'], ['carriola', 'Carriola'], ['lumache', 'Gara di lumache'], ['memoria', 'Campanelle']].map(([f, t]) => [scatto(`telefono-${f}.jpg`), t]))],
  'giochi-2.jpg': [1600, 912, fila([['zen', 'Giardino zen'], ['mandala', 'Mandala'], ['lucciole', 'Lucciole'], ['fiume', 'Foglie sul fiume']].map(([f, t]) => [scatto(`telefono-${f}.jpg`), t]))],
  'giochi-3.jpg': [1600, 912, fila([['pesca', 'Pesca allo stagno'], ['minigolf', 'Minigolf'], ['nascondino', 'Nascondino']].map(([f, t]) => [scatto(`telefono-${f}.jpg`), t]), 'style="padding:26px 220px"')],
  'vivaio.jpg': [1600, 912, fila([['richiesta-due', 'Le richieste'], ['vassoio', 'Sei semi controluce'], ['grazie', 'Un vicino contento'], ['classifica', 'Il torneo']].map(([f, t]) => [scatto(`vivaio-${f}.jpg`), t]))],
};
// Con dei nomi in coda si rifanno solo quelle immagini: npx electron prova/vetrina-composta.mjs giochi-3.jpg
const solo = process.argv.filter((a) => a in QUADRI);
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.on('window-all-closed', () => {}); mkdirSync(out, { recursive: true });
// Electron parte solo quando questo file è finito: qui non si può aspettare fuori da una funzione.
app.whenReady().then(async () => {
const dir = mkdtempSync(join(tmpdir(), 'vetrina-'));
for (const [nome, [w, h, corpo]] of Object.entries(QUADRI)) { if (solo.length && !solo.includes(nome)) continue;
  const f = join(dir, 'pagina.html'); writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>${CSS}</style>${corpo}`);
  const b = new BrowserWindow({ width: w, height: h, show: false, frame: false, useContentSize: true, enableLargerThanScreen: true }); b.setContentSize(w, h); await b.loadFile(f); await new Promise((r) => setTimeout(r, 900));
  const i = await b.webContents.capturePage(); writeFileSync(join(out, nome), i.toJPEG(86)); console.log(nome, JSON.stringify(i.getSize()), await b.webContents.executeJavaScript('document.documentElement.scrollHeight')); b.destroy();
}
if (!solo.length) for (const s of ['primavera', 'estate', 'autunno', 'inverno']) copyFileSync(join(foto, `vetrina-${s}.jpg`), join(out, `${s}.jpg`));
if (!solo.length) copyFileSync(join(foto, 'vetrina-natale.jpg'), join(out, 'giardino.jpg'));
rmSync(dir, { recursive: true, force: true }); app.exit();
}).catch((e) => { console.error(e); app.exit(1); });
