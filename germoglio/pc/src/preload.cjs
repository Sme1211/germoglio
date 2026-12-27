// Il ponte tra la pagina e Windows: nella pagina si chiama "Nativo", come su Android (vedi Bridge.kt e giochi-server/app/casa.js).
const { contextBridge, ipcRenderer } = require('electron');
const now = (name) => (...args) => ipcRenderer.sendSync('nativo', name, args);
contextBridge.exposeInMainWorld('Nativo', {
  ...Object.fromEntries(['leggi', 'scrivi', 'abbinato', 'esci', 'indirizzo', 'cambiaIndirizzo', 'dove', 'passi', 'versione', 'tipo', 'paginaApp', 'nfc', 'condividi', 'sveglio', 'tema'].map((n) => [n, now(n)])),
  chiediPassi() {}, accendiNfc() {}, tocca() {}, foglio() {}, finetocco() {}, // un PC non ha contapassi e di solito nemmeno l'NFC
  cercaAggiornamenti: (id) => ipcRenderer.send('cercaAggiornamenti', id),
  chiedi: (id, metodo, percorso, corpo) => ipcRenderer.send('chiedi', id, metodo, percorso, corpo),
  posta: (id, corpo) => ipcRenderer.send('posta', id, corpo),
  salvaFile: (id, nome, dati) => ipcRenderer.send('salvaFile', id, nome, dati),
  salvaCopia: (id, nome, testo) => ipcRenderer.send('salvaCopia', id, nome, testo),
  apriCopia: (id) => ipcRenderer.send('apriCopia', id),
});
