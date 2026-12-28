// La casa in tasca: nell'app questo file prende il posto di web/casa.js. Il giardino vive qui dentro con le
// stesse regole del server (comune/house.js), quindi si gioca ovunque. Ogni azione resta in una coda numerata:
// appena il server di casa risponde, la coda parte, il server la rivive con le ore giuste e rimanda il giardino vero.
// Dalla 1.2.0 il server non serve più: il giardino vive tutto qui. Chi era collegato lo porta sul dispositivo con trasloca(),
// e il codice del ritorno a casa resta solo per l'ultimo allineamento.
// "Nativo" è il ponte con la parte Android (vedi Bridge.kt) o con l'app per PC (germoglio/pc); non dà mai il token alla pagina.
import { House, GardenError, randomHex } from '/comune/house.js';
import { makeEnvelope, openEnvelope } from '/comune/busta.js';
import { NOVITA } from '/novita.js';
import { exchanges } from '/scambi-app.js';
import { polso } from '/polso-app.js';
import { chiamate, fotografa } from '/richiami-app.js';
import { leggi as leggiTempo, previsto } from '/comune/previsioni.js';
import { presentati } from '/nascita.js';
import { rifaiAvvisi } from '/avvisi.js';

const N = window.Nativo;
const NEAR_EVERY = 10_000, FAR_EVERY = 60_000, UPDATE_EVERY = 12 * 3600_000;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const json = (text) => { try { return JSON.parse(text); } catch { return null; } };
const read = (name) => json(N.leggi(name));
const write = (name, data) => N.scrivi(name, JSON.stringify(data));

const kind = N.tipo?.() ?? (Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'telefono');
const screenName = { pc: 'PC', tablet: 'Tablet', telefono: 'Telefono' }[kind];
const guest = () => ({
  mia: 'io', io: null, noti: [], revisione: null, allineato: 0,
  stato: { version: 2, devices: { io: { id: 'io', name: screenName, kind, player: null, createdAt: Date.now(), days: {} } }, players: {}, people: {}, creatures: {}, collection: {}, records: {}, lastTick: 0 },
});

// ---------- memoria ----------
let saved = read('giardino'), queue = read('coda') ?? { n: 0, azioni: [] };
const firstTime = !saved;
saved ??= guest();
if (saved.nascita) delete saved.nascita.a; // fino alla 0.13 si chiedeva anche l'anno
let house = open(saved.stato);
// La prima volta con questa versione si richiede il giardino intero: serve a capire se il server conosce le cose nuove.
if (N.abbinato() && saved.vecchio === undefined) saved.revisione = null;
/** Quello che un server più vecchio non sa rivivere: finché si è collegati a lui non si comincia, altrimenti andrebbe perso. */
const NUOVE = new Set(['parti', 'torna', 'zaino', 'premio', 'saluta', 'abito', 'vesti', 'vivaio-prova', 'vivaio-scegli', 'vivaio-mostra', 'vivaio-passa', 'torneo-visto']);
function open(state) { const h = new House(state); h.weather = cielo(); return h; }
/** Il tempo vero, se si è scelto un posto: le previsioni valgono anche senza rete. Altrimenti il giardino ha il suo, di stagione. */
function cielo() { const w = previsto(leggiTempo(read('meteo')), Date.now()); return w && { ...w, at: Date.now() }; }
const device = () => house.state.devices[saved.mia];
/** Prima la coda, poi il giardino: se il telefono si spegne in mezzo, l'azione arriva comunque a casa. */
function save() { write('coda', queue); saved.stato = house.state; return write('giardino', saved); }

let listener = () => {}, ui = null, lost = () => {};
const emit = () => { house.weather = cielo(); house.tick(); listener(house.snapshot()); };

// ---------- domande ad Android ----------
const waiting = new Map();
let asked = 0;
const ask = (start) => new Promise((done) => { const id = ++asked; waiting.set(id, done); start(id); });
const http = (method, path, body) => ask((id) => N.chiedi(id, method, path, body === undefined ? '' : JSON.stringify(body)));
const AWAY = 'Per questo serve il server di casa, che adesso non risponde: riprova tra poco';
async function home(path, body) {
  const { status, testo } = await http('POST', path, body);
  if (!status) throw new Error(AWAY);
  const data = JSON.parse(testo || '{}');
  if (status === 401) lost();
  if (status !== 200) throw new Error(data.errore ?? 'Qualcosa non ha funzionato');
  return data;
}

// ---------- azioni ----------
const ACTIONS = [
  [/^\/api\/semi$/, (_, b) => ({ k: 'seme', id: randomHex(5), seme: b.seme ?? randomHex(6), nome: b.nome })],
  [/^\/api\/incroci$/, (_, b) => ({ k: 'incrocio', id: randomHex(5), seme: b.seme ?? randomHex(6), nome: b.nome, madre: b.madre, padre: b.padre })],
  [/^\/api\/cura$/, (_, b) => ({ ...b })],
  [/^\/api\/serra$/, (_, { fa, ...b }) => ({ ...b, k: `serra-${fa}`, ...(fa === 'metti' && { id: randomHex(5), seme: b.seme ?? randomHex(6) }) })],
  [/^\/api\/viaggi$/, (_, { fa, ...b }) => ({ ...b, k: fa, ...(fa === 'parti' && { sorte: randomHex(6) }) })],
  [/^\/api\/desideri$/, (_, b) => ({ ...b, k: 'premio' })],
  [/^\/api\/ospiti$/, (_, b) => ({ ospite: b.ospite, k: 'saluta' })],
  [/^\/api\/guardaroba$/, (_, { fa, ...b }) => ({ ...b, k: fa === 'compra' ? 'abito' : 'vesti' })],
  [/^\/api\/vivaio$/, (_, { fa, ...b }) => ({ ...b, k: `vivaio-${fa}`, ...(fa === 'prova' && { seme: randomHex(6) }) })],
  [/^\/api\/torneo$/, () => ({ k: 'torneo-visto' })],
  // Donare e ricevere non hanno un indirizzo: li decide solo uno scambio finito.
  [/^\/api\/germogli\/([0-9a-f]+)\/(cura|gioco|nome|luogo)$/, (m, b) => ({ ...b, k: m[2], id: m[1] })],
];
function act(action, at = Date.now()) {
  const by = device().player;
  if (saved.vecchio && N.abbinato() && NUOVE.has(action.k)) throw new Error('Prima porta il giardino su questo dispositivo: lo fai dal Profilo');
  const a = { ...action, at };
  // Una partita fatta sull'orologio può arrivare ore dopo: vale per quando è stata fatta.
  if (at < Date.now() - 60_000) house.past = Math.max(at, Date.now() - 30 * 86_400_000);
  let r; try { r = house.act(device(), a, by); } finally { house.past = null; }
  if (a.k === 'incrocio') [a.madre, a.padre] = house.get(a.id).parents; // chi era "a caso" adesso ha un nome
  // Lo stesso per la serra: a casa si racconta quale seme era, così lì nasce uguale.
  if (a.k === 'serra-metti' && a.incrocio) [a.madre, a.padre] = r.parents;
  if (a.k === 'serra-pianta') Object.assign(a, { id: r.id, dna: r.genome, genitori: r.parents });
  push(a);
  return r;
}
function push(a) {
  // I passi sono totali: basta l'ultimo invio, se nel frattempo non è successo altro.
  const last = queue.azioni.at(-1);
  if (a.k === 'passi' && last?.k === 'passi' && Boolean(a.polso) === Boolean(last.polso)) queue.azioni.pop();
  queue.azioni.push({ ...a, n: ++queue.n });
  // Senza server la coda non parte mai: non deve crescere per sempre.
  if (!N.abbinato() && queue.azioni.length > 1000) queue.azioni.splice(0, queue.azioni.length - 1000);
  save();
  emit();
  later(400);
  voci?.presto(!pocket && !a.polso);
}
function steps() {
  const s = JSON.parse(N.passi());
  const was = device().days;
  const days = s.giorni.filter((d) => d.steps > (was[d.date]?.steps ?? 0)).slice(-13);
  if (!days.length) return;
  try { house.walk(device(), days); } catch (e) { if (!(e instanceof GardenError)) throw e; return; }
  push({ k: 'passi', at: Date.now(), giorni: days });
}

// ---------- il ritorno a casa ----------
/** Fuori casa, ma collegati via Internet: si chiede meno spesso, per non consumare dati e batteria. */
const lontano = () => N.dove?.() === 'fuori';
/** La parte nativa si fa dare la strada da fuori casa e la tiene per sé: qui non arriva niente. */
let strada = 0;
function door() { if (N.dove && Date.now() - strada > 6 * 3600_000) { strada = Date.now(); http('GET', '/api/fuori').then((r) => { if (!r.status) strada = 0; }); } }
let busy = false, timer = null, near = false, pocket = false, asking = 0;
function later(ms) { clearTimeout(timer); timer = setTimeout(sync, ms); }
async function sync() {
  if (busy || (document.hidden && !pocket && Date.now() - asking > 60_000)) return;
  if (!N.abbinato()) return;
  busy = true;
  let more = false; const vicino = near;
  try {
    const known = new Set(saved.noti);
    const viste = Object.fromEntries(Object.entries(house.state.collection).filter(([id]) => !known.has(id)));
    // Un Germoglio ricevuto porta con sé la sua storia: la spedizione si divide anche per peso.
    let weight = 0;
    const azioni = queue.azioni.slice(0, 400).filter((a, i) => (weight += a.busta ? JSON.stringify(a).length : 200) < 700_000 || !i);
    const { status, testo } = await http('POST', '/api/ritorno', { azioni, viste, revisione: saved.revisione });
    if (status === 401) { near = false; ui?.notice('Questo dispositivo è stato scollegato: entra di nuovo dal profilo', true); return; }
    if (status !== 200) { near = false; if (status) console.warn(testo); return; }
    const r = JSON.parse(testo);
    if (r.copia && r.copia.version !== 2) { near = false; ui?.notice('Il server ha una versione diversa: aggiorna app e server', true); return; }
    const told = azioni.filter((a) => a.k !== 'passi').length, back = !near && saved.allineato && told;
    near = true;
    queue.azioni = queue.azioni.filter((a) => a.n > r.ricevute);
    // Un telefono abbinato di nuovo riparte da zero sul server: la numerazione non deve restare indietro.
    queue.n = Math.max(queue.n, r.ricevute);
    Object.assign(saved, { io: r.io, mia: r.io.id, revisione: r.revisione, allineato: Date.now() });
    if (r.copia) {
      saved.noti = Object.keys(r.copia.collection); saved.vecchio = !r.copia.ospiti;
      house = open(r.copia);
      house.replay(device(), queue.azioni); // quello fatto mentre il server rispondeva
    }
    save();
    ui?.loadMe();
    emit();
    if (r.copia) voci?.presto(false);
    if (r.saltate.length) ui?.notice(`Una cosa fatta fuori non vale più: ${r.saltate[0].motivo}`);
    else if (back) ui?.notice('Bentornati: il giardino di casa sa tutto');
    more = queue.azioni.length > 0;
    door();
  } catch (e) { near = false; console.warn(String(e)); } finally {
    busy = false;
    // Appena si perde la casa si riprova subito: potrebbe esserci la strada da fuori.
    later(more ? 50 : vicino && !near ? 1500 : near && !lontano() ? NEAR_EVERY : FAR_EVERY);
  }
}

// ---------- il trasloco: dal server di casa a questo dispositivo ----------
/**
 * Un ultimo allineamento, se il server risponde; poi il giardino resta qui. Il telefono ne ha già una copia intera,
 * quindi riesce anche a server spento. Sul server non si cancella niente.
 */
async function trasloca() {
  for (let i = 0; i < 100 && busy; i++) await new Promise((r) => setTimeout(r, 100));
  near = false; if (saved.allineato) await sync();
  // Una spedizione lunga parte a pezzi: si aspetta l'ultima, finché il server risponde.
  for (let i = 0; i < 30 && near && queue.azioni.length; i++) await sync();
  if (!saved.allineato) throw new Error('Il giardino di casa non è mai arrivato qui: avvicinati al server e riprova');
  const allineato = near; clearTimeout(timer);
  N.esci(); // da qui non si torna indietro: se l'app si chiude adesso, finisciTrasloco completa alla riapertura
  finisciTrasloco();
  ui?.loadMe(); emit(); voci?.presto(true);
  return allineato;
}
function finisciTrasloco() {
  house.soloQui(saved.mia); near = false;
  Object.assign(saved, { io: null, revisione: null, allineato: 0, trasloco: Date.now() }); queue.azioni = [];
  save();
}
const DOMANI = 20 * 3600_000;
/** Chi è ancora collegato al server lo scopre da qui, una volta al giorno. Dal profilo si può fare quando si vuole. */
async function proponiTrasloco(chiesto = false) {
  if (!N.abbinato() || (!chiesto && (!saved.allineato || Date.now() - (saved.proposto ?? 0) < DOMANI))) return;
  while (!chiesto && document.querySelector('dialog[open]')) await new Promise((r) => setTimeout(r, 1000));
  saved.proposto = Date.now(); save();
  const nomi = house.list().map((c) => c.name), quanti = !nomi.length ? 'Il giardino' : nomi.length > 4 ? `${nomi.slice(0, 4).join(', ')} e gli altri` : nomi.join(', ').replace(/, ([^,]*)$/, ' e $1');
  const dove = { telefono: 'questo telefono', tablet: 'questo tablet', pc: 'questo PC' }[kind];
  const [scelta] = await question(`<h2>Il giardino si trasferisce qui</h2><p>Germoglio non usa più il server di casa. ${esc(quanti)}: tutto resta su ${dove}, con ricordi, Erbario e rugiada.</p><p>Fallo su un dispositivo solo, quello con cui giochi di più. Sul server non si cancella niente.</p><div class="riga"><button class="si" data-scelta="si">Porta tutto qui</button><button data-scelta="no">Più tardi</button></div>`);
  if (scelta !== 'si') return;
  ui.notice('Trasloco in corso');
  try {
    const allineato = await trasloca(), n = house.list().length; ui.closeAll();
    const [copia] = await question(`<h2>Trasloco finito</h2><p>${n === 1 ? 'Un Germoglio vive' : `${n} Germogli vivono`} su ${dove}: ${esc(house.list().map((c) => c.name).join(', '))}.${allineato ? '' : ' Il server non rispondeva: qui c\'è tutto quello che questo dispositivo sapeva.'}</p><p>Adesso conviene salvare una copia di sicurezza.</p><div class="riga"><button class="si" data-scelta="copia">Salva una copia</button><button data-scelta="no">Dopo</button></div>`);
    if (copia === 'copia') await saveCopy();
  } catch (e) { ui.notice(e.message, true); }
}

// ---------- versioni nuove ----------
const LATER = 3 * 86_400_000;
let looking = false;
const version = () => JSON.parse(N.versione());
/** Quello che si sa delle versioni: quando si è guardato, l'ultima uscita, quando la si è mostrata. */
const news = () => read('aggiornamento') ?? {};
/** La versione uscita, finché è più nuova di questa. */
const fresh = () => { const a = news().app; return a && a.codice > version().codice ? a : null; };
function badge() { document.getElementById('apri-abbina').dataset.attese = fresh() ? '1' : ''; }
async function lookForUpdate(asked = false) {
  if (!version().aggiornamenti || (looking && !asked)) return;
  looking = true;
  try { await lookNow(asked); } finally { looking = false; }
}
async function lookNow(asked) {
  const was = news(), v = version();
  // Se la notifica ne ha già annunciata una, si guarda subito.
  if (asked || Date.now() - (was.at ?? 0) > UPDATE_EVERY || v.uscita > (was.app?.codice ?? v.codice)) {
    if (asked) ui.notice('Guardo se è uscita una versione nuova');
    const { status, testo } = await ask((id) => N.cercaAggiornamenti(id));
    if (status === 200) write('aggiornamento', { ...was, at: Date.now(), app: JSON.parse(testo).app });
    else if (asked) return ui.notice('Non riesco a controllare: serve Internet');
  }
  badge(); const app = fresh();
  if (asked) return app ? updatePage(app) : ui.notice('Hai già l\'ultima versione');
  // Da sola lo dice una volta, poi ogni tre giorni: aspetta che partite e finestre siano chiuse.
  const { vista, detta = 0 } = news(); if (!app || (vista === app.codice && Date.now() - detta < LATER)) return;
  while (document.querySelector('dialog[open]')) await new Promise((r) => setTimeout(r, 2000));
  updatePage(app);
}
function updatePage(a) {
  write('aggiornamento', { ...news(), vista: a.codice, detta: Date.now() });
  ui.showNews(`<div class="aggiorna"><h3>È uscito Germoglio ${esc(a.nome)}</h3><ul>${a.novita.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
    <div class="riga">${N.scaricaApp ? '<button class="si" data-app="installa">Scarica e installa</button><button data-app="pagina">Apri la pagina</button>' : '<button class="si" data-app="pagina">Apri la pagina</button>'}</div><p class="nota" id="scarico">Si installa sopra a questa: giardino e profilo restano.${N.scaricaApp ? ' L\'app dell\'orologio si aggiorna a parte, dal file nella stessa pagina.' : ''}</p></div>`);
}
async function install(button) {
  button.disabled = true;
  const { status, testo } = await ask((id) => N.scaricaApp(id));
  button.disabled = false;
  const line = document.getElementById('scarico');
  if (line) line.textContent = status === 200 ? 'Scaricata: conferma l\'installazione nella finestra di Android.' : testo || 'Non sono riuscito a scaricarla: riprova';
}

// ---------- pagine dell'app ----------
const time = (ms) => new Date(ms).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const nick = () => house.state.players[device().player]?.nick ?? null;
/** Il collegamento con il server di casa: resta solo per chi ne aveva già scritto l'indirizzo e non ha ancora traslocato. */
function homeSection() {
  if (!N.indirizzo() || saved.trasloco) return '';
  return `<details><summary>Giardino di casa (facoltativo)</summary><p>Serve solo a chi ha un server Germoglio in casa: tiene lo stesso giardino su tutti gli schermi. Il gioco funziona anche senza.</p>
    <label for="indirizzo">Indirizzo del server</label><div class="riga unita"><input id="indirizzo" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="http://192.168.1.20" value="${esc(N.indirizzo())}"><button data-app="indirizzo">Salva</button></div>
    <div class="riga"><button data-entra>Collega questo dispositivo</button></div></details>`;
}
function ownSection() {
  return `<label for="mio-nome">Il tuo nome da giardiniere</label><div class="riga unita"><input id="mio-nome" maxlength="20" autocomplete="off" value="${esc(nick() ?? '')}"><button data-app="nome">Salva</button></div>
    <h3>Copia di sicurezza</h3><p>Tutto vive su questo dispositivo, e gli aggiornamenti non toccano niente. Salva una copia ogni tanto: se cambi telefono o disinstalli l'app, la riapri e ritrovi tutto.</p>
    <div class="riga"><button data-app="salva">Salva una copia</button><button data-app="apri">Riapri una copia</button></div><p class="nota">Dentro c'è anche la chiave del tuo codice amico: tienila per te.</p>`;
}
function section() {
  const s = JSON.parse(N.passi()), v = JSON.parse(N.versione()), n = queue.azioni.filter((a) => a.k !== 'passi').length;
  return `${N.abbinato() ? `<h3>Casa</h3><p>${near ? `Sei collegato al giardino di casa${lontano() ? ', da fuori' : ''}.` : 'Adesso giochi fuori casa: al ritorno si allinea tutto da solo.'}${saved.allineato ? ` Ultimo allineamento: ${time(saved.allineato)}.` : ''}${n ? ` Da raccontare: ${n}.` : ''}</p>
    <label for="indirizzo">Indirizzo del server</label><div class="riga unita"><input id="indirizzo" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="http://192.168.1.20" value="${esc(N.indirizzo())}"><button data-app="indirizzo">Salva</button></div>
    <p>Il server di casa non serve più: il giardino può vivere tutto qui.</p><button class="si" data-app="trasloca">Porta il giardino qui</button>` : ownSection()}
    <h3>Passi</h3><p>${!s.sensore ? 'Questo dispositivo non ha il contapassi.' : s.permesso ? `Oggi ${(device().days[today()]?.steps ?? 0).toLocaleString('it-IT')} passi contati da qui. Fanno crescere il Germoglio che porti con te.` : 'Con il permesso, i passi fatti con il telefono in tasca fanno crescere il Germoglio che porti con te.'}</p>${s.sensore && !s.permesso ? '<button data-app="passi">Conta i miei passi</button>' : ''}
    <h3>Versione</h3><p>App ${esc(v.nome)}, giardino ${v.gioco}.${fresh() ? ` È uscita la ${esc(fresh().nome)}.` : ''}</p><div class="riga">${v.aggiornamenti ? `<button data-app="cerca">${fresh() ? 'Vedi la versione nuova' : 'Cerca una versione nuova'}</button>` : ''}`;
}
/** Il compleanno di chi gioca. Una copia resta fuori dal giardino: vale anche mentre si passa a quello di casa. */
const nascita = () => house.state.players[device().player]?.nascita ?? saved.nascita ?? null;
function diNascita(n, cambia = false) { saved.nascita = act({ k: 'nascita', ...n, cambia }); save(); }
const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function touch(b) {
  const what = b.dataset.app;
  if (what === 'installa') install(b);
  if (what === 'cerca') lookForUpdate(true);
  if (what === 'pagina') N.paginaApp();
  if (what === 'passi') N.chiediPassi();
  if (what === 'nome') try { callMe(document.getElementById('mio-nome').value); ui.notice(`Ciao ${nick()}`); } catch (e) { ui.notice(e.message); }
  if (what === 'trasloca') proponiTrasloco(true);
  if (what === 'salva') saveCopy();
  if (what === 'apri') openCopy();
  if (what === 'indirizzo') { ui.notice(N.cambiaIndirizzo(document.getElementById('indirizzo').value.trim()) ? 'Indirizzo salvato' : 'Serve un indirizzo di casa, per esempio http://192.168.1.20'); later(100); }
}
/** Il nome da giardiniere: compare su chi crei e su chi doni. Collegati a casa vale quello del profilo. */
function callMe(name) {
  if (N.abbinato()) throw new Error('Il nome è quello del tuo profilo di casa');
  house.nameGardener(device(), name);
  save(); ui?.loadMe(); emit();
}
/** Una finestra con una domanda sola: restituisce il tasto toccato. */
function question(html) {
  return new Promise((done) => {
    const d = document.createElement('dialog');
    d.innerHTML = html;
    d.onclick = (e) => { const b = e.target.closest('button'); if (b) { d.close(); d.remove(); done([b.dataset.scelta, d]); } };
    d.addEventListener('cancel', () => { d.remove(); done([null, d]); });
    document.body.append(d);
    d.showModal();
  });
}
/** Le presentazioni, alla prima apertura. */
async function welcome() {
  save();
  const r = await presentati({ titolo: 'Un giardino tutto tuo', testo: 'Pianta un seme, prenditene cura e scopri chi diventerà. Prima, le presentazioni.', nome: '', copia: !house.list().length,
    salva({ nome, nascita: n }) { callMe(nome); if (n) diNascita(n); } });
  if (r === 'copia') { await openCopy(); if (!nick()) return welcome(); }
  if (r === 'fatto') { ui.loadMe(); emit(); }
}

// ---------- copia di sicurezza ----------
async function saveCopy() {
  const text = JSON.stringify({ germoglio: 'copia', v: 1, at: Date.now(), giardino: { ...saved, stato: house.state }, coda: queue, scambi: scambi.memoria(), indirizzo: N.indirizzo(), luogo: N.luogoScelto?.() || '' });
  const { status, testo } = await ask((id) => N.salvaCopia(id, `germoglio-${today()}.json`, text));
  if (status === 200) ui.notice('Copia salvata'); else if (testo) ui.notice(testo);
}
async function openCopy() {
  const { status, testo } = await ask((id) => N.apriCopia(id));
  if (status !== 200) { if (testo) ui.notice(testo); return; }
  let copy;
  try {
    copy = JSON.parse(testo);
    if (copy.germoglio !== 'copia' || copy.v !== 1 || copy.giardino.stato.version !== 2 || !copy.giardino.stato.devices[copy.giardino.mia] || !Array.isArray(copy.coda.azioni)) throw new Error();
    // Ogni Germoglio si controlla come se arrivasse da fuori: il file può essere stato toccato.
    const state = copy.giardino.stato, h = new House(structuredClone(state));
    for (const group of [state.creatures, state.donated ?? {}]) for (const c of Object.values(group)) {
      h.state.creatures[c.id] = c;
      group[c.id] = { ...c, ...openEnvelope(JSON.parse(JSON.stringify(makeEnvelope(h, c.id)))) };
    }
    new House(structuredClone(state)).snapshot();
  } catch { return ui.notice('Questo file non è una copia di Germoglio, oppure è rovinato'); }
  const mine = house.list().length, theirs = Object.keys(copy.giardino.stato.creatures).length;
  if (mine) {
    const [choice] = await question(`<h2>Riaprire la copia?</h2><p>È del ${time(copy.at)}, con ${theirs === 1 ? 'un Germoglio' : `${theirs} Germogli`}. Prende il posto del giardino di adesso, che ne ha ${mine}.</p><div class="riga"><button class="si" data-scelta="si">Riapri la copia</button><button data-scelta="no">Tieni quello di adesso</button></div>`);
    if (choice !== 'si') return;
  }
  saved = copy.giardino; queue = copy.coda;
  Object.assign(saved.stato.devices[saved.mia], { name: screenName, kind });
  house = open(saved.stato); scambi.riapri(copy.scambi);
  save();
  // Le copie più vecchie hanno solo il giardino. Quello che qui è già scelto non si cambia.
  if (!N.indirizzo() && typeof copy.indirizzo === 'string' && copy.indirizzo) N.cambiaIndirizzo(copy.indirizzo);
  if (N.luogo && !N.luogoScelto() && typeof copy.luogo === 'string' && copy.luogo) N.luogo(copy.luogo);
  ui.loadMe(); emit(); ui.closeAll();
  ui.notice('Bentornato: il giardino è quello della copia');
}

/** Donare e ricevere: vedi app/scambi.js. Le modifiche passano sempre dalle regole e dalla coda, come ogni altra azione. */
const scambi = exchanges({
  N, ask, read, write, nick, callMe, randomHex,
  house: () => house, act: (a) => act(a), room: () => house.list().filter((c) => c.stage < 3).length < house.snapshot().maxGrowing,
  canGive: (id) => house.canGive(id, device().player, device()),
  notice: (t) => ui?.notice(t),
});

/** Gli avvisi dei Germogli ad app chiusa: solo dove Android sa mostrarli. */
const voci = N.richiami ? chiamate({
  read, write, casa: () => ({ house, mia: saved.mia }), fai: (a) => act(a), manda: (list) => N.richiami(JSON.stringify(list)),
  async foto(nome, svg) { if (N.haRitratto(nome)) return nome; const png = await fotografa(svg()); return png && N.ritratto(nome, png) ? nome : ''; },
}) : null;
/** Le domande dell'orologio (vedi app/polso.js). Le partite già contate si riconoscono dal numero. */
const wrist = polso({
  casa: () => ({ house, mia: saved.mia, conto: (saved.polso ??= { n: 0 }), nuovo: pocket && firstTime }),
  fai: (a, at) => act({ ...a, ...(a.k === 'seme' && { id: randomHex(5), seme: randomHex(6) }), polso: true }, at), salva: save, avvisi: voci, server: () => (saved.trasloco ? '' : N.indirizzo()),
});

if (!N.abbinato() && saved.io && saved.allineato) finisciTrasloco(); // chiusa a metà del trasloco

export const casa = {
  portatile: true,
  senzaIndirizzo: () => !N.indirizzo(),
  scambi,
  /** Gli avvisi ad app chiusa e il posto di cui seguire il tempo: solo dove Android li sa gestire (web/avvisi.js). */
  ...(voci && { avvisi: { scelte: voci.scelte, cambia(s) { const accesi = s.attivi && !voci.scelte().attivi; voci.cambia(s); if (accesi && json(N.permessi())?.some((x) => x.k === 'notifiche')) N.permetti('notifiche'); }, async prova() { N.provaRichiamo(JSON.stringify(await voci.prova())); }, permessi: () => json(N.permessi()) ?? [], permetti: (k) => N.permetti(k) } }),
  ...(N.cercaLuogo && { meteo: {
    previsioni: () => leggiTempo(read('meteo')), luogo: () => json(N.luogoScelto())?.nome ?? '',
    async cerca(nome) { const { status, testo } = await ask((id) => N.cercaLuogo(id, nome)); if (status !== 200) throw new Error('Non riesco a cercare: serve Internet'); return (json(testo)?.results ?? []).map((r) => ({ nome: String(r.name), dove: [r.admin2 ?? r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude })); },
    scegli: (l) => N.luogo(l ? JSON.stringify({ nome: l.nome, lat: l.lat, lon: l.lon }) : ''),
  } }),
  /** Il giardino è aperto: risponde lui all'orologio. */
  orologio() { N.polsoPronto?.(); },
  /** Pagina senza schermo, aperta da Android solo per rispondere all'orologio e agli avvisi. */
  inTasca() { pocket = true; later(200); this.orologio(); },
  schermo: kind,
  sveglio: (si) => N.sveglio(si),
  /** Le barre di sistema seguono il tema; il posto scelto per il tempo dice anche quando sorge il sole. */
  tema: (chiaro) => N.tema?.(chiaro),
  dove() { try { const l = JSON.parse(N.luogoScelto?.() || 'null'); return l && { lat: Number(l.lat), lon: Number(l.lon) }; } catch { return null; } },
  /** I byte viaggiano come testo base64: il filo con l'app porta solo testo. */
  async salvaFile(nome, bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 32_768) s += String.fromCharCode(...bytes.subarray(i, i + 32_768)); const { status, testo } = await ask((id) => N.salvaFile(id, nome, btoa(s))); return status === 200 ? `${nome}: salvato` : testo; },
  suPerso(run) { lost = run; },
  abbinato: () => N.abbinato(),
  async api(path, body) {
    for (const [pattern, make] of ACTIONS) {
      const m = pattern.exec(path);
      if (!m) continue;
      const a = make(m, body), r = act(a), id = a.k === 'serra-metti' || a.k === 'zaino' ? null : a.k === 'serra-pianta' ? r.id : a.id;
      return { ...(r.genome ? {} : r), ...(id && { creature: house.view(house.get(id)) }) };
    }
    // Prima di uscire si racconta a casa quello che resta: dopo, su questo telefono non c'è più niente.
    if (path === `/api/dispositivi/${saved.mia}/togli`) { if (scambi.impegnati().size) throw new Error('Hai uno scambio in corso: finiscilo o annullalo prima di uscire'); await sync(); if (queue.azioni.length) throw new Error(AWAY); }
    const data = await home(path, body);
    if (path === '/api/entra' || path === '/api/abbina' || path === '/api/profilo') { saved.revisione = null; busy = false; await sync(); }
    return data;
  },
  /** Uscire dal profilo lascia il telefono vuoto, pronto per un altro giocatore: il giardino resta a casa. */
  esci() { N.esci(); saved = guest(); queue = { n: 0, azioni: [] }; near = false; house = open(saved.stato); scambi.riapri(null); save(); emit(); },
  /** Un'idea per chi fa il gioco: passa dal postino, senza codice amico e senza nome. */
  ...(JSON.parse(N.versione()).posta === true && { async suggerisci(testo) {
    const v = JSON.parse(N.versione()), { status, testo: r } = await ask((id) => N.posta(id, JSON.stringify({ azione: 'suggerimento', testo, versione: `${v.nome} ${v.gioco}`, schermo: kind })));
    if (!status) throw new Error('Serve Internet: riprova tra poco');
    if (status !== 200) { let e; try { e = JSON.parse(r).errore; } catch { /* non è una risposta del postino */ } throw new Error(e ?? 'Il postino non risponde bene: riprova tra poco'); }
  } }),
  /** Il seme che si ha in mano finché non si pianta: resta anche se l'app si chiude mentre si pensa al nome. */
  mano: () => saved.mano ?? null,
  tieni(mano) { saved.mano = mano ?? undefined; save(); },
  nascita, diNascita: async (n, cambia) => diNascita(n, cambia),
  async io() { return saved.io ?? { id: saved.mia, name: device().name, kind, player: null, nick: nick(), devices: [] }; },
  async collezione() { return house.collection(); },
  segui(onState) { listener = onState; emit(); setInterval(() => { emit(); }, 60_000); },
  sezione: section,
  sezioneCasa: homeSection,
  tocco: touch,
  avvio(hooks) {
    ui = hooks;
    document.getElementById('nome-schermo').placeholder = screenName;
    document.addEventListener('click', (e) => { const b = e.target.closest('#novita [data-app]'); if (b) touch(b); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); voci?.presto(true, 0); } else wake(); });
    const novita = () => { if (!firstTime && vista < NOVITA[0].numero) ui.showNews(); }, vista = read('visto') ?? 0;
    if (!N.abbinato() && !nick()) welcome().then(novita); else novita();
    if (N.abbinato()) setTimeout(proponiTrasloco, 3000);
    write('visto', NOVITA[0].numero);
    wake();
  },
};
function wake() { steps(); emit(); later(50); scambi.sveglia(); lookForUpdate(); voci?.presto(true); }

/** Quello che Android chiama: risposte, passi nuovi, tasto indietro. */
window.Germoglio = {
  risposta(id, status, testo) { waiting.get(id)?.({ status, testo }); waiting.delete(id); },
  passi() { steps(); if (document.querySelector('#profilo[open] [data-app]')) ui.profile(); },
  foglio: (testo) => scambi.arrivato(testo),
  staccati: (motivo) => scambi.tocco.staccati(motivo),
  /** Quanto è passato da un telefono all'altro, da 0 a 100; -1: si sono staccati a metà. */
  vicini(percento) {
    if (percento < 0) scambi.tocco.staccati('');
    const bar = document.getElementById('passaggio');
    if (bar) { bar.value = Math.max(0, percento); bar.hidden = percento < 0; }
  },
  polso(id, metodo, percorso, corpo) { asking = Date.now(); wrist.rispondi(metodo, percorso, corpo).then((r) => N.rispondiPolso?.(id, r.status, r.testo)); },
  indietro: () => ui?.closeAll() ?? false,
  /** Un permesso dato o tolto; previsioni appena arrivate. */
  permessi: () => rifaiAvvisi(), meteo() { emit(); voci?.presto(false); rifaiAvvisi(); },
  scarico(percento) { const line = document.getElementById('scarico'); if (line) line.textContent = `Scarico: ${percento} per cento`; },
};
