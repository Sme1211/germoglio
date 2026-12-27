// Germoglio per Windows. Le pagine e le regole sono quelle di giochi-server, copiate in gioco/ da pacchetto.mjs:
// qui ci sono solo la finestra, l'icona vicino all'orologio, gli avvisi e il filo con il server di casa.
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, nativeTheme, Notification, powerSaveBlocker, protocol, safeStorage, session, shell, Tray } from 'electron';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API, codice, fuoriDa, nuova, PAGE_FILES, safeFile, safeHome, splitToken, Strada } from './regole.js';
import { Files } from './archivio.js';
import { notices } from './avvisi.js';
import { House } from '../gioco/comune/house.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ICON = join(root, 'risorse', 'germoglio.ico');
const HOME = 'germoglio://gioco/';
const LOOK_EVERY = 15 * 60_000;
const HIDDEN = '--nascosto';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const HEADERS = {
  'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'",
};

// Solo dal codice sorgente, mai nell'app installata: una cartella a parte per le prove.
if (!app.isPackaged && process.env.GERMOGLIO_PROVA) app.setPath('userData', process.env.GERMOGLIO_PROVA);
app.setAppUserModelId('com.sme1211.germoglio.pc');
protocol.registerSchemesAsPrivileged([{ scheme: 'germoglio', privileges: { standard: true, secure: true } }]);

const PACK = JSON.parse(readFileSync(join(root, 'gioco', 'versione.json'), 'utf8'));
/** Il postino degli scambi via Internet: l'indirizzo arriva con il gioco (giochi-server/postino/indirizzo.txt). */
const POST = (!app.isPackaged && process.env.GERMOGLIO_POSTA) || PACK.posta || '';

/** La pagina pubblica delle versioni: si legge soltanto. Il programma nuovo lo scarica e lo apre chi usa il PC. */
const VERSIONI = 'https://github.com/Sme1211/germoglio/releases/';
// Le prove non guardano mai la pagina vera: ne usano una finta, o nessuna.
const FOGLIO = !app.isPackaged && process.env.GERMOGLIO_PROVA ? process.env.GERMOGLIO_VERSIONI ?? '' : VERSIONI;

let win = null, tray = null, awake = null, quitting = false, files, settings;

// ---------- impostazioni ----------
const keep = (change) => { Object.assign(settings, change); files.write('impostazioni', JSON.stringify(settings)); };
/** Il token è cifrato da Windows per questo utente: copiato altrove non serve a niente. */
const token = {
  get() { try { return settings.token ? safeStorage.decryptString(Buffer.from(settings.token, 'base64')) : null; } catch { return null; } },
  set(value) { keep({ token: value ? safeStorage.encryptString(value).toString('base64') : null }); },
};
const home = () => settings.casa ?? '';
/** La strada da fuori casa: cifrata da Windows per questo utente, come il token. */
const secret = {
  get(name) { try { return settings.segreti?.[name] ? safeStorage.decryptString(Buffer.from(settings.segreti[name], 'base64')) : null; } catch { return null; } },
  set(name, value) { if (value && !safeStorage.isEncryptionAvailable()) return false; keep({ segreti: { ...settings.segreti, [name]: value ? safeStorage.encryptString(value).toString('base64') : null } }); return true; },
};

// ---------- il server di casa ----------
/** La strada da fuori casa: la dà il server alle app riconosciute, resta cifrata qui e la pagina non la vede. */
const strada = new Strada((casa) => fetch(`${casa}/api/io`, { redirect: 'manual', signal: AbortSignal.timeout(2500) }).then((r) => r.headers.get('x-germoglio'), () => null), Date.now, (!app.isPackaged && Number(process.env.GERMOGLIO_STRADA)) || 60_000);
const viaDaCasa = () => { secret.set('fuori', ''); strada.dimentica(); };
async function ask(method, path, body) {
  if (!API.test(path) || !['GET', 'POST'].includes(method)) return [400, '{}'];
  if (!home()) return [0, ''];
  const mine = token.get();
  try {
    const fuori = fuoriDa(secret.get('fuori') ?? ''), lontano = fuori && await strada.lontano(home(), fuori);
    const res = await fetch((lontano ? fuori.url : home()) + path, {
      method, redirect: 'manual', signal: AbortSignal.timeout(15_000),
      headers: { 'x-germoglio-app': '1', ...(lontano && { 'CF-Access-Client-Id': fuori.id, 'CF-Access-Client-Secret': fuori.segreto }), ...(method === 'POST' && { 'content-type': 'application/json' }), ...(mine && { authorization: `Bearer ${mine}` }) },
      ...(method === 'POST' && { body }),
    });
    // Ha risposto qualcun altro, per esempio la porta di Cloudflare: per il giardino è come non aver trovato casa.
    if (fuori && res.headers.get('x-germoglio') !== fuori.casa) { strada.dimentica(); return [0, '']; }
    const [fresh, text] = splitToken(await res.text());
    if (path === '/api/fuori') { if (res.ok) { const f = fuoriDa(text); secret.set('fuori', f ? JSON.stringify({ fuori: f }) : ''); } return [res.status, '{}']; }
    // Vale solo se nel frattempo non è cambiato profilo.
    if (res.status === 401 && token.get() === mine) token.set(null);
    if (res.ok && fresh) token.set(fresh);
    return [res.status, text];
  } catch { strada.dimentica(); return [0, '']; }
}

// ---------- il ponte con la pagina ----------
const NATIVE = {
  leggi: (name) => (PAGE_FILES.has(name) ? files.read(name) : ''),
  scrivi: (name, text) => PAGE_FILES.has(name) && typeof text === 'string' && files.write(name, text),
  abbinato: () => token.get() !== null,
  esci: () => { token.set(null); viaDaCasa(); return true; },
  indirizzo: home,
  dove: () => strada.via,
  cambiaIndirizzo: (text) => { const casa = safeHome(text); if (casa) { keep({ casa }); viaDaCasa(); } return casa !== null; },
  passi: () => JSON.stringify({ sensore: false, permesso: false, giorni: [] }),
  versione: () => JSON.stringify({ nome: app.getVersion(), codice: codice(app.getVersion()), gioco: PACK.numero, aggiornamenti: Boolean(FOGLIO), uscita: settings.uscita ?? 0, posta: POST !== '' }),
  tipo: () => 'pc',
  paginaApp: () => { shell.openExternal(`${VERSIONI}latest`); return true; },
  nfc: () => 'no',
  /** Durante una meditazione nessuno tocca il PC: lo schermo non deve spegnersi. */
  tema: (chiaro) => { nativeTheme.themeSource = chiaro ? 'light' : 'dark'; win?.setBackgroundColor(chiaro ? '#e9ecd9' : '#0a140f'); return true; },
  sveglio: (yes) => { if (awake !== null) powerSaveBlocker.stop(awake); awake = yes ? powerSaveBlocker.start('prevent-display-sleep') : null; return true; },
  condividi: (text) => { clipboard.writeText(String(text)); return 'copiato'; },
};
const ours = (e) => e.senderFrame?.url.startsWith(HOME) && e.senderFrame === win?.webContents.mainFrame;
ipcMain.on('nativo', (e, name, args) => {
  try { e.returnValue = ours(e) && Object.hasOwn(NATIVE, name) ? NATIVE[name](...args) : null; } catch (error) { console.error(error); e.returnValue = null; }
});
/** Una domanda che richiede tempo: la risposta torna alla pagina con lo stesso numero. */
function slow(name, run) {
  ipcMain.on(name, async (e, id, ...args) => {
    if (!ours(e) || !Number.isInteger(id)) return;
    let answer;
    try { answer = await run(...args.map(String)); } catch (error) { console.error(error); answer = [0, 'Qualcosa non ha funzionato con questo file']; }
    if (!e.sender.isDestroyed()) e.sender.executeJavaScript(`window.Germoglio?.risposta(${id},${answer[0]},${JSON.stringify(answer[1])})`).catch(() => {});
  });
}
slow('chiedi', ask);
slow('posta', async (body) => {
  if (!POST) return [0, ''];
  try {
    const res = await fetch(POST, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { 'content-type': 'application/json' }, body });
    return [res.status, await res.text()];
  } catch { return [0, '']; }
});
async function versioni() {
  const res = await fetch(`${FOGLIO}latest/download/aggiornamenti.json`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Versioni: risposta ${res.status}`);
  const text = await res.text(); return text.length < 200_000 ? nuova(JSON.parse(text), app.getVersion()) : null;
}
slow('cercaAggiornamenti', async () => { try { return [200, JSON.stringify({ app: await versioni() })]; } catch { return [0, '']; } });
/** Due volte al giorno, anche a finestra chiusa: un avviso solo per ogni versione. */
async function guardaVersioni() {
  if (!FOGLIO) return;
  try { const n = await versioni(); if (!n || (settings.uscita ?? 0) >= n.codice) return; keep({ uscita: n.codice }); if (!win?.isFocused()) tell(`Germoglio ${n.nome} è uscito`, n.novita[0] ?? 'Aprimi per vedere le novità'); } catch { /* senza rete si riprova dopo */ }
}
/** Nelle prove le finestre di Windows non si possono toccare: il file è già scelto. */
const TRIAL_COPY = !app.isPackaged && process.env.GERMOGLIO_COPIA;
const COPIES = [{ name: 'Copia di Germoglio', extensions: ['json'] }];
// Lo stato 0 senza testo vuol dire: ci ha ripensato.
slow('salvaCopia', async (name, text) => {
  const { canceled, filePath } = TRIAL_COPY ? { filePath: TRIAL_COPY } : await dialog.showSaveDialog(win, { title: 'Salva una copia del giardino', defaultPath: join(app.getPath('documents'), name.replace(/[^a-z0-9.-]/gi, '')), filters: COPIES });
  if (canceled || !filePath) return [0, ''];
  writeFileSync(filePath, text);
  return [200, ''];
});
/** Un pezzo da stampare in 3D: solo file 3MF, solo dove lo dice chi usa il PC. */
slow('salvaFile', async (name, data) => {
  if (!/^[a-z0-9-]{1,80}\.3mf$/.test(name) || typeof data !== 'string' || data.length > 60_000_000) return [0, 'Questo file non si può salvare'];
  const { canceled, filePath } = TRIAL_COPY ? { filePath: join(dirname(TRIAL_COPY), name) } : await dialog.showSaveDialog(win, { title: 'Salva il pezzo da stampare', defaultPath: join(app.getPath('documents'), name), filters: [{ name: 'Modello 3D', extensions: ['3mf'] }] });
  if (canceled || !filePath) return [0, ''];
  writeFileSync(filePath, Buffer.from(data, 'base64'));
  return [200, ''];
});
slow('apriCopia', async () => {
  const { canceled, filePaths } = TRIAL_COPY ? { filePaths: [TRIAL_COPY] } : await dialog.showOpenDialog(win, { title: 'Riapri una copia del giardino', filters: COPIES, properties: ['openFile'] });
  if (canceled || !filePaths[0]) return [0, ''];
  if (statSync(filePaths[0]).size > 20_000_000) return [0, 'Questo file non è una copia di Germoglio'];
  return [200, readFileSync(filePaths[0], 'utf8')];
});

// ---------- finestra ----------
function openWindow(show = true) {
  if (win) { if (show) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } return; }
  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 380, minHeight: 560, ...settings.finestra, show: false,
    backgroundColor: '#0a140f', icon: ICON, autoHideMenuBar: true, title: 'Germoglio',
    webPreferences: { preload: join(root, 'src', 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  if (settings.ingrandita) win.maximize();
  if (show) win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => { if (!e.url.startsWith(HOME)) e.preventDefault(); });
  // La pagina si è chiusa da sola: si riapre, il giardino è già salvato.
  win.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit' && !quitting) setTimeout(() => win?.loadURL(HOME), 1000); });
  win.on('close', (e) => {
    keep({ finestra: win.getNormalBounds(), ingrandita: win.isMaximized() });
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (settings.spiegato) return;
    keep({ spiegato: true });
    tell('Resto qui vicino', 'Il giardino è nell\'icona accanto all\'orologio. Per chiuderlo davvero: tasto destro, poi Esci.');
  });
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}

// ---------- avvisi ----------
const live = new Set(); // senza un riferimento Windows perde il tocco sull'avviso
function tell(title, body) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: ICON });
  live.add(n);
  n.on('click', () => { live.delete(n); openWindow(); });
  n.on('close', () => live.delete(n));
  n.show();
}
/** Il giardino di adesso: quello del server se risponde, altrimenti la copia che c'è qui. */
async function garden() {
  if (token.get()) {
    const [status, text] = await ask('GET', '/api/stato');
    if (status === 200) return JSON.parse(text).creatures;
  }
  const saved = files.json('giardino');
  if (!saved?.stato) return null;
  const house = new House(saved.stato);
  house.tick();
  return house.snapshot().creatures;
}
async function look() {
  try {
    const creatures = await garden();
    if (!creatures) return;
    const { avvisi, memoria } = notices(creatures, files.json('avvisi'));
    files.write('avvisi', JSON.stringify(memoria));
    // Solo se chi gioca li ha accesi dal menu; chi sta già guardando il giardino non ne ha bisogno.
    if (settings.avvisi === true && !win?.isFocused()) for (const a of avvisi) tell(a.titolo, a.testo);
  } catch (error) { console.error(error); }
}

// ---------- icona vicino all'orologio ----------
function menu() {
  const atLogin = { path: process.execPath, args: [HIDDEN] };
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Apri il giardino', click: () => openWindow() },
    { type: 'separator' },
    { label: 'Avvisi dei Germogli', type: 'checkbox', checked: settings.avvisi === true, click: (i) => keep({ avvisi: i.checked }) },
    { label: 'Avvia con Windows', type: 'checkbox', enabled: app.isPackaged, checked: app.isPackaged && app.getLoginItemSettings(atLogin).openAtLogin, click: (i) => app.setLoginItemSettings({ ...atLogin, openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Esci', click: () => app.quit() },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (app.isReady()) openWindow(); });
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => {}); // resta l'icona
  app.whenReady().then(() => {
    files = new Files(join(app.getPath('userData'), 'giardino'));
    settings = files.json('impostazioni') ?? {};
    Menu.setApplicationMenu(null);
    // Il gioco non usa microfono, posizione o altro: ogni permesso si nega.
    session.defaultSession.setPermissionRequestHandler((_page, _what, done) => done(false));
    // Ogni file della pagina esce da qui: niente va in rete.
    protocol.handle('germoglio', (req) => {
      const url = new URL(req.url), path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const file = join(root, 'gioco', path);
      if (url.host !== 'gioco' || !safeFile(path) || !existsSync(file)) return new Response('', { status: 404 });
      return new Response(readFileSync(file), { headers: { ...HEADERS, 'content-type': `${TYPES[extname(path)] ?? 'application/octet-stream'}; charset=utf-8` } });
    });
    tray = new Tray(nativeImage.createFromPath(ICON));
    tray.setToolTip('Germoglio');
    tray.on('click', () => openWindow());
    menu();
    openWindow(!process.argv.includes(HIDDEN));
    setTimeout(look, 20_000);
    setInterval(look, LOOK_EVERY);
    setTimeout(guardaVersioni, 60_000); setInterval(guardaVersioni, 12 * 3600_000);
  });
}
