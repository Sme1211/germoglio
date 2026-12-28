import { accendi, drawGermoglio } from '/comune/draw.js';
import { say } from '/comune/voice.js';
import { STAGES, LOOKS, AXES } from '/comune/growth.js';
import { gendered } from '/comune/words.js';
import { natureOf } from '/comune/nature.js';
import { heritage, sexOf } from '/comune/genome.js';
import { randomHex } from '/comune/house.js';
import { detailsOf, traitsOf } from '/comune/details.js';
import { COLLECTION, sampleOf, shadowOf } from '/comune/collection.js';
import { showWeather } from '/meteo.js';
import { aggiorna, abbassa, guarda, largo, lato, piede, segnaposto, setupMondo, sullaVista } from '/mondo.js';
import { casa } from '/casa.js';
import { dove, scegliTema, sezioneTema, tema } from '/tema.js';
import { momento } from '/comune/sole.js';
import { setupGames, openGames } from '/giochi.js';
import { NOVITA } from '/novita.js';
import { setupFeste, feste, semeArt, semeDa } from '/feste.js';
import { setupExchanges, openExchanges } from '/scambi.js';
import { apriAvvisi, haAvvisi } from '/avvisi.js';
import { apriIdee } from '/idee.js';
import { giornoMese, presentati } from '/nascita.js';
import { apriStampa, setupStampa } from '/statuina.js';
import { coperto, setupFinestra } from '/finestra.js';
import { attivo as sistemando, comincia, finisci, setupDisponi } from '/disponi.js';
import { setupLuoghi, apriLuogo, aggiornaLuogo, arreda, barre, doveVa, macchie } from '/luoghi.js';
import { ospiteNelPrato, postoOspite, setupOspiti } from '/ospiti.js';
import { aggiornaGuardaroba, apriGuardaroba, setupGuardaroba } from '/guardaroba.js';
import { aggiornaVivaio, apriVivaio, pronti, setupVivaio } from '/vivaio.js';
import { aggiornaViaggi, apriViaggi, desiderioDi, dovViaggia, portaDesiderio, setupViaggi } from '/viaggi.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const num = (n) => Math.round(n).toLocaleString('it-IT');
const when = (ms) => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const AXIS = { energia: 'Energia', altitudine: 'Altitudine', luna: 'Luna', calma: 'Calma', compagnia: 'Compagnia', casa: 'Casa' };
const HEART = '<svg class="cuore" viewBox="0 0 20 20"><path fill="#ff8fa3" d="M10 18C-4 8 4-1 10 5C16-1 24 8 10 18Z"/></svg>';

const natures = new Map();
const traits = (c) => { if (!natures.has(c.id)) natures.set(c.id, natureOf(c.genome)); return natures.get(c.id); };

let state = { creatures: [] };
let selected = null;
const alive = new Map();

// ---------- rete ----------
const api = (path, body) => casa.api(path, body);
casa.suPerso(() => { setMe(null); enterDialog(); });
let me = null;
function setMe(value) {
  me = value;
  $('apri-abbina').textContent = me?.player?.nick ?? me?.nick ?? (casa.portatile ? 'Profilo' : 'Entra');
}
async function loadMe() {
  const found = await casa.io();
  if (found !== undefined) setMe(found);
}
/** Dal profilo: vale su tutti gli schermi collegati. */
async function chiediNascita() {
  const r = await presentati({ titolo: 'Il tuo compleanno', testo: 'Vale su tutti i dispositivi collegati al tuo profilo.', nascita: casa.nascita(), salva: ({ nascita }) => casa.diNascita(nascita, true) });
  if (r === 'fatto') { feste(); notice('Segnato'); }
}
const ready = () => Boolean(casa.portatile || (casa.abbinato() && me?.player));
/** Vicino a te: nel giardino, oppure in giro con questo dispositivo. */
const near = (c) => c.place.id === 'giardino' || (casa.portatile && c.place.id === me?.id);
/** Su questo dispositivo: su telefono e tablet si gioca solo con chi è stato trasferito, dal PC e dal browser con tutti. */
const here = (c) => c.place.id !== 'giardino' && near(c);
const canPlay = (c) => (['telefono', 'tablet'].includes(casa.schermo) ? here(c) : near(c));
let noticeTimer;
function notice(text, keep) {
  clearTimeout(noticeTimer);
  $('avviso').textContent = text ?? '';
  $('avviso').hidden = !text;
  if (text && !keep) noticeTimer = setTimeout(() => notice(), 4000);
}

// ---------- cielo ----------
accendi('giorno'); // nelle schede e nei libri si vedono sempre con la luce buona; nel prato con quella dell'ora
const adesso = () => ({ ora: document.body.dataset.ora, tempo: state.weather?.condition, afa: Boolean(state.weather?.hot) });
const hour = () => new Date().getHours();
const isNight = () => hour() >= 22 || hour() < 7;
function sky() {
  tema(); document.body.dataset.ora = momento(Date.now(), dove());
}

// ---------- meteo ----------
function weather() {
  const w = state.weather;
  showWeather(w, $('dietro'), $('meteo'), adesso());
  $('tempo').hidden = !w;
  if (w) $('tempo').textContent = w.name + (w.temp !== null ? `, ${Math.round(w.temp)}°` : '');
}

// ---------- creature nel prato ----------
/** Telefono sdraiato: la scheda sta a destra invece che in basso. */
const diLato = matchMedia('(max-height:480px) and (min-width:701px)');
function place(v, seconds = 0) {
  const chosen = selected === v.data.id && !$('scheda').hidden, y = chosen ? 1 : v.y;
  const side = lato() * (0.62 + y * 0.38);
  v.el.style.setProperty('--lato', `${side}px`);
  v.el.style.transitionDuration = `${seconds}s`;
  // Il Germoglio scelto finisce al centro dello schermo. Gli altri restano al loro posto nel mondo.
  let x = v.x * Math.max(0, largo() - side), foot = piede(y);
  if (chosen) x = sullaVista(diLato.matches ? 0.16 : 0.5, side);
  // Se in basso si apre qualcosa scende la vista, non salgono loro: nessuno resta a mezz'aria.
  if (chosen && diLato.matches) abbassa(0, innerHeight);
  else if (chosen) foot -= abbassa(foot, $('scheda').getBoundingClientRect().top - side * 0.14);
  else if ($('scheda').hidden) abbassa(0, innerHeight);
  v.el.style.transform = `translate(${x}px, ${foot - side * 0.9}px)`;
  v.el.style.zIndex = chosen ? 200 : Math.round(y * 100);
  v.centro = x + side / 2;
}
const tutti = (s = 0) => alive.forEach((v) => place(v, s));
const striscia = () => segnaposto([...alive].map(([id, v]) => ({ x: v.centro / largo(), scelto: id === selected })));
function speak(v, text, ms = 3800) {
  v.el.querySelector('em')?.remove();
  const bubble = document.createElement('em');
  bubble.textContent = text;
  v.el.append(bubble);
  // Vicino al bordo la nuvoletta si sposta quanto basta per leggerla tutta.
  const r = bubble.getBoundingClientRect(); if (selected !== v.data.id && !v.el.classList.contains('lontano') && v.el.getBoundingClientRect().left > -40) bubble.style.marginLeft = `${Math.max(10 - r.left, Math.min(0, innerWidth - 10 - r.right))}px`;
  clearTimeout(v.quiet);
  v.quiet = setTimeout(() => bubble.remove(), ms);
}
/** Dove andare a passeggio: tra qualche posto a caso, quello più lontano dagli altri e non dietro un oggetto. Così nessuno copre nessuno. */
function libero(v, giro) {
  const altri = [...alive.values(), postoOspite()].filter((w) => w && w !== v), spazio = ([x, y]) => Math.min(9, ...altri.map((w) => Math.hypot((x - w.x) * largo() / lato(), (y - w.y) * 1.1)));
  const dietro = ([x, y]) => { const s = lato() * (0.62 + y * 0.38); return coperto(x * Math.max(0, largo() - s) + s * 0.2, piede(y) - s * 0.8, s * 0.6, s * 0.75, Math.round(y * 100)); };
  return Array.from({ length: 9 }, () => { const p = [Math.max(0, Math.min(1, v.casa + (Math.random() - 0.5) * giro)), Math.random()]; return [spazio(p) - 4 * dietro(p), p]; }).sort((a, b) => b[0] - a[0])[0][1];
}
function wander(v) {
  clearTimeout(v.timer);
  v.timer = setTimeout(() => {
    const c = v.data;
    if (Math.random() < 0.06 + traits(c).talk * 0.16) speak(v, say(c, null, { night: dorme(c) }));
    if (c.stage > 0 && !dorme(c) && !calm.matches && !document.hidden && selected !== c.id) {
      // Ognuno ha il suo angolo di mondo e gira lì attorno: così restano sparsi.
      const giro = Math.max(0.5 * innerWidth / largo(), 0.7 / alive.size), [x, y] = libero(v, giro);
      const seconds = 2 + Math.hypot((x - v.x) * largo(), (y - v.y) * 200) / (traits(c).lazy ? 42 : traits(c).sporty ? 95 : 70);
      v.x = x; v.y = y;
      v.el.classList.add('cammina');
      place(v, seconds); striscia();
      setTimeout(() => v.el.classList.remove('cammina'), seconds * 1000);
    }
    wander(v);
  }, 5000 + Math.random() * 11000);
}
/** Di notte, oppure nel Nido. */
const dorme = (c) => isNight() || c.dorme;
function paint(v) {
  const c = v.data, sleep = dorme(c), dirt = sleep ? '' : macchie(c), key = [c.stage, c.look, c.form?.name, c.mood, c.wear, sleep, dirt.slice(0, 40), document.body.dataset.ora].join();
  if (v.key !== key) { v.key = key; v.el.firstChild.innerHTML = art(c, { sleep, wear: c.wear, luce: document.body.dataset.ora }) + dirt; }
}
let aperto = false;
/** Chi è fuori dalla vista sta fermo: si risparmia batteria. */
const vicini = 'IntersectionObserver' in window ? new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('lontano', !e.isIntersecting)), { root: $('vista'), rootMargin: '80px' }) : null;
function render() {
  const here = state.creatures.filter(near);
  for (const [id, v] of alive) if (!here.some((c) => c.id === id)) { clearTimeout(v.timer); v.el.remove(); alive.delete(id); }
  const largaPrima = largo(); if (aggiorna(here.length) || largo() !== largaPrima) tutti();
  here.forEach((c, i) => {
    let v = alive.get(c.id);
    if (!v) {
      const el = document.createElement('button');
      el.className = 'vivo';
      el.innerHTML = '<div></div><span></span>';
      el.onclick = () => { select(c.id); speak(v, say(v.data, null, { night: dorme(v.data) })); };
      const x = 0.03 + 0.94 * ((0.32 + i * 0.382) % 1);
      v = { el, x, casa: x, y: (0.75 + i * 0.29) % 1 };
      alive.set(c.id, v);
      $('prato').append(el);
      wander(v);
      v.data = c;
      place(v); vicini?.observe(el);
    }
    v.data = c;
    paint(v);
    v.el.querySelector('span').textContent = c.name;
    v.el.setAttribute('aria-pressed', selected === c.id);
  });
  // All'apertura si guarda chi è con te, altrimenti il primo.
  if (!aperto && alive.size) { aperto = true; guarda((alive.get(state.creatures.find((c) => near(c) && c.place.id !== 'giardino')?.id) ?? alive.values().next().value).centro, true); }
  striscia(); weather(); arreda(); feste(); aggiornaLuogo(); aggiornaViaggi(); ospiteNelPrato(); aggiornaGuardaroba(); aggiornaVivaio(); $('apri-cura').dataset.attese = pronti() || '';
  $('vuoto').hidden = state.creatures.length > 0;
  $('vuoto').textContent = casa.portatile || casa.abbinato() ? 'Il giardino aspetta il suo primo seme.' : 'Entra con il tuo profilo per vedere il giardino.';
  sheet();
}
const art = (c, more = {}) => drawGermoglio(c.genome, { stage: c.stage, axes: c.form?.axes ?? [], look: c.look, mood: c.mood, title: esc(c.name), ...more });

// ---------- scheda del Germoglio scelto ----------
function select(id) {
  const before = alive.get(selected), v = alive.get(id);
  selected = id;
  if (v) guarda(v.centro);
  render();
  for (const w of new Set([before, v ?? alive.get(id)])) if (w) place(w, calm.matches ? 0 : 0.6);
  if (id === null) abbassa(0, innerHeight);
  striscia();
}
function sheet() {
  const c = state.creatures.find((x) => x.id === selected);
  const box = $('scheda');
  box.hidden = !c;
  if (!c) return;
  const away = !near(c), mine = c.place.id !== 'giardino' && !away, voglia = away ? null : desiderioDi(state, c.id);
  const focus = document.activeElement?.dataset?.fai;
  box.innerHTML = `<div class="riga testa"><h2>${esc(c.name)}</h2><button data-fai="chiudi">Chiudi</button></div>
    <p>${esc(c.kind)}, ${esc(c.sex)}, ${esc(c.characterName)}. <b>${dorme(c) && !away ? 'Sta dormendo' : `Adesso: ${esc(c.moodName.toLowerCase())}`}</b>${c.look !== 'normale' ? `. Aspetto di questi giorni: ${esc(c.lookName)}` : ''}${dovViaggia(state, c) ? `. È in viaggio ${dovViaggia(state, c)}` : away ? `. È in giro con: ${esc(c.place.name)}` : mine ? '. È in giro con te' : ''}</p>
    ${c.stage < 3 ? `<div class="barra" role="img" aria-label="Crescita ${Math.round(c.progress * 100)} per cento"><i style="width:${c.progress * 100}%"></i></div><p class="nota">${esc(c.hint)}. Prossima fase: ${STAGES[c.stage + 1]}.</p>` : ''}
    ${away || !c.bisogni ? '' : barre(c)}
    ${voglia ? `<button class="voglia" data-fai="voglia"><span>${esc(voglia.testo)}${voglia.n > 1 ? `, ${voglia.fatti} di ${voglia.n}` : ''}</span><span>${voglia.dai} gocce</span></button>` : ''}
    <div class="riga"><button class="si" data-fai="acqua" ${away ? 'disabled' : ''}>Annaffia</button><button class="si" data-fai="carezza" ${away ? 'disabled' : ''}>Accarezza</button><button class="si" data-fai="gioca" ${away ? 'disabled' : ''}>Gioca</button>${casa.portatile ? `<button data-fai="${mine ? 'casa' : 'conme'}" ${away ? 'disabled' : ''}>${mine ? 'Rimanda nel giardino' : 'Trasferisci qui'}</button><button data-fai="dona" ${away ? 'disabled' : ''}>Dona o scambia</button>` : ''}<button data-fai="vesti" ${away ? 'disabled' : ''}>Vesti</button><button data-fai="nome">Cambia nome</button><button data-fai="info">Info</button><button data-fai="libro">Erbario</button></div>`;
  if (focus) box.querySelector(`[data-fai="${focus}"]`)?.focus();
}
$('scheda').onclick = async (e) => {
  const need = e.target.closest('[data-bisogno]')?.dataset.bisogno;
  if (need) return apriLuogo(selected, doveVa(need));
  const what = e.target.closest('button')?.dataset.fai;
  const c = state.creatures.find((x) => x.id === selected);
  if (!what || !c) return;
  if (what === 'chiudi') return select(null);
  if (what === 'voglia') { const x = desiderioDi(state, c.id); return ['acqua', 'carezza'].includes(x?.tipo) ? $('scheda').querySelector(`[data-fai=${x.tipo}]`).click() : portaDesiderio(c.id); }
  if (what === 'libro') return openBook(c.id);
  if (what === 'info') return openBook(c.id, 'info');
  if (what === 'nome') return rename(c);
  if (what === 'vesti') return apriGuardaroba(c.id);
  if (what === 'dona') return openExchanges(c.id);
  if (what === 'gioca') return canPlay(c) || !ready() ? openGames(c.id) : transfers(c.name);
  if (!ready()) return enterDialog();
  try {
    if (what === 'conme' || what === 'casa') { await api(`/api/germogli/${c.id}/luogo`, { dove: what === 'casa' ? 'giardino' : 'con-me' }); return; }
    const r = await api(`/api/germogli/${c.id}/cura`, { tipo: what });
    const v = alive.get(c.id);
    if (!v) return;
    speak(v, say(r.creature, r.counted ? what : `${what}Troppa`));
    v.el.classList.remove('salta'); void v.el.offsetWidth; v.el.classList.add('salta');
    v.el.insertAdjacentHTML('beforeend', what === 'acqua' ? '<i class="goccia"></i>' : HEART);
    setTimeout(() => { v.el.querySelectorAll('.goccia,.cuore').forEach((x) => x.remove()); v.el.classList.remove('salta'); }, 1200);
  } catch (err) { notice(err.message); }
};

// ---------- finestre ----------
let renaming = null, wild = true, daSerra = null, mano = null;
/**
 * Il seme che hai in mano: è deciso appena apri "Pianta un seme" e resta quello finché non lo pianti. Così si sa se è maschio o femmina
 * prima di dargli un nome, e chiudendo l'app a metà si ritrovano seme, scelta e nome già scritto.
 */
function ricorda(aperta = true) {
  if (renaming || !mano) return;
  Object.assign(mano, { tipo: daSerra ? 'serra' : wild ? 'selvatico' : 'incrocio', nome: $('nome-seme').value, aperta, ...(daSerra ? { vaso: chosen('vaso') ?? null } : wild ? {} : { madre: chosen('madre') ?? '', padre: chosen('padre') ?? '' }) });
  casa.tieni(mano);
}
function sesso() {
  const vaso = daSerra && state.serra?.semi.find((x) => x.chiave === chosen('vaso')), chi = daSerra ? vaso?.genome : mano && { seed: mano.seme }, s = !renaming && chi && !$('pianta').disabled ? sexOf(chi).sex : '';
  $('seme-sesso').hidden = !s; $('seme-sesso').dataset.sesso = s; $('seme-sesso').innerHTML = s ? `Questo seme è <b>${s}</b>.` : '';
}
/** Dopo una chiusura a metà: si riapre dov'eri rimasto, appena non c'è altro davanti. */
let ripreso = false;
function riprendi() {
  if (ripreso || !ready() || !state.creatures || document.querySelector('dialog[open]')) return; ripreso = true;
  const m = casa.mano(); if (!m?.aperta) return;
  if (m.tipo === 'serra' && !state.serra?.semi.some((x) => x.chiave === m.vaso)) return casa.tieni({ ...m, aperta: false });
  seedDialog(null, m.tipo === 'serra' ? m.vaso : null); notice('Il tuo seme ti aspettava: dagli un nome');
}
/** Genitori possibili adesso: adulti e nel giardino, come sul server. */
const grownUps = (sex) => state.creatures.filter((c) => c.stage === 3 && c.place.id === 'giardino' && c.sex === sex);
function seedKind(next, scelto = null) {
  const semi = state.serra?.semi ?? []; daSerra = next === 'serra';
  $('in-serra').hidden = daSerra || !!renaming; $('in-serra').disabled = state.serra ? state.serra.occupati >= state.serra.posti : true;
  if (daSerra) {
    for (const b of $('semina-scelta').children) b.setAttribute('aria-pressed', b.dataset.seme === 'serra');
    $('semina-testo').textContent = semi.length ? 'Scegli quale piantare.' : 'La serra è vuota. Puoi metterci fino a dieci semi e piantarli quando vuoi.';
    $('genitori').innerHTML = semi.length ? `<div class="album genitori">${semi.map((x, i) => `<label><input type="radio" name="vaso" value="${esc(x.chiave)}" ${(scelto ? x.chiave === scelto : !i) ? 'checked' : ''}>${semeArt(x)}<b>${esc(semeDa(x))}</b></label>`).join('')}</div>` : '';
    $('pianta').disabled = !semi.length; sesso(); return;
  }
  wild = next;
  const groups = [['madre', 'La mamma', grownUps('femmina')], ['padre', 'Il papà', grownUps('maschio')]];
  const possible = groups.every(([, , list]) => list.length);
  for (const b of $('semina-scelta').children) b.setAttribute('aria-pressed', (b.dataset.seme === 'selvatico') === wild);
  $('semina-testo').textContent = wild ? 'Nessuno sa ancora che aspetto avrà. Se chiudi, questo seme ti aspetta. Il nome si può cambiare quando vuoi.'
    : possible ? 'Prende metà del DNA da ciascuno, comprese le parti che in loro non si vedono.'
      : 'Servono una femmina e un maschio adulti, tutti e due nel giardino.';
  $('genitori').innerHTML = wild || !possible ? '' : groups.map(([key, title, list]) => `<fieldset><legend>${title}</legend><div class="album genitori">
    <label><input type="radio" name="${key}" value="" checked><span class="caso">?</span><b>A caso</b></label>
    ${list.map((c) => `<label><input type="radio" name="${key}" value="${esc(c.id)}">${art(c)}<b>${esc(c.name)}</b></label>`).join('')}</div></fieldset>`).join('');
  $('pianta').disabled = !wild && !possible; if (!wild && !possible) $('in-serra').disabled = true; sesso();
}
function seedDialog(creature, vaso = null) {
  if (!ready()) return enterDialog();
  renaming = creature;
  const d = $('semina');
  d.querySelector('h2').textContent = creature ? 'Cambia nome' : 'Pianta un seme';
  $('semina-scelta').hidden = $('semina-testo').hidden = $('genitori').hidden = !!creature;
  if (!creature) { mano = casa.mano() ?? { seme: randomHex(6), nome: '' }; if (!/^[0-9a-f]{12}$/.test(mano.seme)) mano.seme = randomHex(6); }
  const incrocio = !creature && !vaso && mano.tipo === 'incrocio' && mano.aperta;
  seedKind(vaso ? 'serra' : !incrocio, vaso);
  if (incrocio) for (const key of ['madre', 'padre']) { const r = [...$('genitori').querySelectorAll(`[name=${key}]`)].find((x) => x.value === mano[key]); if (r) r.checked = true; }
  $('pianta').textContent = creature ? 'Salva' : 'Pianta';
  $('nome-seme').value = creature?.name ?? mano.nome ?? '';
  sesso(); ricorda();
  d.querySelector('.errore').textContent = '';
  d.showModal();
}
const rename = (c) => seedDialog(c);
async function submit(dialog, run) {
  const error = dialog.querySelector('.errore');
  const button = dialog.querySelector('.si');
  error.textContent = '';
  button.disabled = true;
  try { await run(); dialog.close(); } catch (e) { error.textContent = e.message; } finally { button.disabled = false; }
}
const piantato = () => { mano = null; casa.tieni(null); };
$('semina').addEventListener('input', () => { sesso(); ricorda(); });
// L'avviso di chiusura arriva un attimo dopo: se intanto la finestra è stata riaperta, il seme in mano è già quello nuovo.
$('semina').addEventListener('close', () => { if ($('semina').open) return; if (mano) ricorda(false); mano = null; });
const chosen = (key) => $('genitori').querySelector(`[name=${key}]:checked`)?.value;
$('in-serra').onclick = () => submit($('semina'), async () => { await api('/api/serra', { fa: 'metti', seme: mano.seme, ...(!wild && { incrocio: true, madre: chosen('madre'), padre: chosen('padre') }) }); piantato(); notice('Il seme è nella serra: lo pianti quando vuoi'); });
$('pianta').onclick = () => submit($('semina'), async () => {
  const nome = $('nome-seme').value;
  if (renaming) return api(`/api/germogli/${renaming.id}/nome`, { nome });
  const r = daSerra ? await api('/api/serra', { fa: 'pianta', chiave: chosen('vaso'), nome }) : wild ? await api('/api/semi', { nome, seme: mano.seme }) : await api('/api/incroci', { nome, seme: mano.seme, madre: chosen('madre'), padre: chosen('padre') });
  // Un seme della serra non è quello che si aveva in mano: l'altro aspetta ancora.
  if (daSerra) $('nome-seme').value = ''; else piantato();
  select(r.creature.id);
});
// Quattro modi: nuovo profilo con il codice, entra con la password, password dimenticata,
// "prima" per uno schermo già abbinato quando i nickname non esistevano.
const SHELL = 'sul server di casa scrivi <code>germoglio-codice</code>';
const MODES = {
  nuovo: { text: `Per il codice, ${SHELL}. Se in casa gioca già qualcuno, può crearlo dal suo profilo.`, pass: 'Crea una password', button: 'Crea il profilo' },
  entra: { text: 'Lo stesso profilo funziona su tutti i dispositivi che vuoi.', pass: 'Password', button: 'Entra' },
  dimenticata: { text: `Serve un codice del server: ${SHELL}.`, pass: 'Nuova password', button: 'Cambia la password' },
  prima: { text: 'Questo schermo è già abbinato: manca solo il tuo nome da giardiniere.', pass: 'Crea una password', button: 'Crea il profilo' },
};
let mode = 'nuovo';
function setMode(next) {
  mode = next;
  const d = $('abbina'), m = MODES[mode];
  $('abbina-testo').innerHTML = m.text + (mode === 'entra' ? '' : ' <span class="nota">Password di almeno 8 caratteri: il gioco viaggia in casa senza cifratura, quindi usane una che non usi altrove.</span>');
  $('password-testo').textContent = m.pass;
  $('password').autocomplete = mode === 'entra' ? 'current-password' : 'new-password';
  $('conferma-abbina').textContent = m.button;
  for (const el of d.querySelectorAll('[data-per]')) el.hidden = !el.dataset.per.split(' ').includes(mode);
  d.querySelector('.scelta').hidden = mode === 'prima';
  for (const b of d.querySelectorAll('.scelta button')) b.setAttribute('aria-pressed', b.dataset.modo === (mode === 'dimenticata' ? 'entra' : mode));
  d.querySelector('.errore').textContent = '';
}
function enterDialog() {
  if (casa.senzaIndirizzo?.()) return notice('Prima scrivi e salva l\'indirizzo del server');
  // A chi non è ancora entrato il server non dice niente, nemmeno se in casa gioca già qualcuno.
  setMode(casa.abbinato() && me && !me.player ? 'prima' : casa.portatile ? 'nuovo' : 'entra');
  if (!$('abbina').open) $('abbina').showModal();
}
$('abbina').addEventListener('click', (e) => { const b = e.target.closest('button[data-modo]'); if (b) setMode(b.dataset.modo); });
$('conferma-abbina').onclick = () => submit($('abbina'), async () => {
  const [nickname, password] = [$('nickname').value.trim(), $('password').value];
  if (!nickname) throw new Error('Scrivi il nickname');
  if (mode !== 'entra' && password !== $('ripeti').value) throw new Error('Le due password non sono uguali');
  const screen = { nome: $('nome-schermo').value || (casa.portatile ? $('nome-schermo').placeholder : 'Schermo'), tipo: casa.schermo };
  if (mode === 'prima') await api('/api/profilo', { nickname, password });
  else if (mode === 'entra') await api('/api/entra', { nickname, password, ...screen });
  else await api('/api/abbina', { codice: $('codice').value, nickname, password, ...screen, dimenticata: mode === 'dimenticata' });
  for (const id of ['codice', 'password', 'ripeti']) $(id).value = '';
  await loadMe();
  notice(`Ciao ${me?.player?.nick ?? nickname}`);
});

// ---------- trasferimenti ----------
/** Chi è qui, chi è nel giardino, chi è in giro. In basso si passa agli scambi con altri giardinieri. */
function transfers(who = '') {
  const all = state.creatures, now = all.filter(here), garden = all.filter((c) => c.place.id === 'giardino'), away = all.filter((c) => !near(c));
  const row = (c, button = '') => `<li>${art(c)}<span><b>${esc(c.name)}</b>${esc(c.kind)}${near(c) ? '' : dovViaggia(state, c) ? `, ${dovViaggia(state, c)}` : `, con ${esc(c.place.name)}`}</span>${button}</li>`;
  const list = (items, empty) => (items.length ? `<ul class="posti">${items.join('')}</ul>` : `<p class="nota">${empty}</p>`);
  $('trasferimenti').querySelector('.errore').textContent = '';
  $('trasferimenti-corpo').innerHTML = `${who ? `<p>Per giocare con ${esc(who)} trasferiscilo su questo dispositivo.</p>` : ''}
    ${casa.portatile ? `<h3>Su questo dispositivo</h3>${list(now.map((c) => row(c, `<button data-sposta="${esc(c.id)}" data-dove="giardino">Rimanda</button>`)), 'Nessuno. Qui c\'è posto per un Germoglio alla volta.')}` : ''}
    <h3>Nel giardino</h3>${list(garden.map((c) => row(c, casa.portatile ? `<button class="si" data-sposta="${esc(c.id)}" data-dove="con-me">Trasferisci qui</button>` : '')), 'Il giardino è vuoto.')}
    ${now.length && garden.length ? `<p class="nota">Trasferendo un altro Germoglio, ${esc(now[0].name)} torna nel giardino.</p>` : ''}
    ${away.length ? `<h3>In giro</h3>${list(away.map((c) => row(c)))}${away.some((c) => c.place.id !== 'viaggio') ? '<p class="nota">Chi è su un altro dispositivo torna quando lo si rimanda da lì.</p>' : ''}` : ''}
    <h3>Scambi con altri giardinieri</h3><p>Dona un Germoglio, scambialo o ricevine uno: basta un codice di sei caratteri, vicini o lontani.</p><button data-scambi>Scambi</button>`;
  if (!$('trasferimenti').open) { $('trasferimenti').showModal(); $('trasferimenti').scrollTop = 0; }
}
$('trasferimenti-corpo').onclick = async (e) => {
  if (e.target.closest('[data-scambi]')) { $('trasferimenti').close(); return openExchanges(); }
  const b = e.target.closest('[data-sposta]');
  if (!b) return;
  if (!ready()) { $('trasferimenti').close(); return enterDialog(); }
  b.disabled = true;
  try { await api(`/api/germogli/${b.dataset.sposta}/luogo`, { dove: b.dataset.dove }); transfers(); } catch (err) { b.disabled = false; $('trasferimenti').querySelector('.errore').textContent = err.message; }
};
$('chiudi-trasferimenti').onclick = () => $('trasferimenti').close();
$('apri-trasferimenti').onclick = () => transfers();

// ---------- profilo ----------
function profile(code = null) {
  const p = me.player;
  $('profilo-titolo').textContent = p?.nick ?? me.nick ?? 'Il tuo giardino';
  $('profilo').querySelector('.errore').textContent = '';
  const more = `${me.idee ? `<h3>Suggerimenti di chi gioca</h3><button data-idee>${me.idee.nuove ? `Leggi (${me.idee.nuove} nuovi)` : 'Rileggi'}</button>` : ''}${haAvvisi() ? '<h3>Avvisi e tempo fuori</h3><p>Se e quando possono chiamarti i Germogli, e il posto di cui seguire il tempo.</p><button data-avvisi>Scegli</button>' : ''}${sezioneTema()}${casa.sezione?.() ?? '<h3>Versione</h3><div class="riga">'}<button data-novita>Novità</button></div>${casa.suggerisci ? `<h3>Suggerimenti</h3><label for="suggerimento">Un'idea, un difetto, qualcosa che manca</label><textarea id="suggerimento" rows="4" maxlength="600"></textarea><div class="riga"><button data-suggerisci>Manda</button></div><p class="nota">Parte solo quello che scrivi, con la versione del gioco e il tipo di dispositivo. Niente nome, e nessuno può risponderti: se vuoi una risposta, scrivi come trovarti.</p>` : ''}`;
  const nato = casa.nascita(), compleanno = ready() ? `<h3>Compleanno</h3><div class="riga unita"><p>${nato ? `Il ${giornoMese(nato)}.` : 'Non l\'hai ancora detto.'}</p><button data-nascita>${nato ? 'Correggi' : 'Dillo'}</button></div>` : '';
  if (!p) return void ($('profilo-corpo').innerHTML = `${compleanno}${more}${casa.sezioneCasa?.() ?? '<button class="si" data-entra>Entra nel giardino di casa</button>'}`);
  $('profilo-corpo').innerHTML = `<p>Giardiniere dal ${when(p.createdAt)}. Germogli creati: ${p.creatures}.</p>${compleanno}
    <h3>I tuoi dispositivi</h3>
    <ul class="dispositivi">${me.devices.map((d) => `<li><span><b>${esc(d.name)}</b>${d.id === me.id ? 'Questo schermo, dal' : 'Dal'} ${when(d.createdAt)}</span><button data-togli="${esc(d.id)}">${d.id === me.id ? 'Esci' : 'Togli'}</button></li>`).join('')}</ul>
    <h3>Aggiungi l'orologio o invita qualcuno</h3>
    ${code ? `<p class="codice">${code.codice.slice(0, 3)} ${code.codice.slice(3)}</p><p class="nota">Vale ${code.minuti} minuti e una volta sola. Sull'orologio basta scriverlo; chi crea un nuovo profilo lo mette nella sua finestra.</p>`
    : '<p>Su telefoni e PC entri con nickname e password. L\'orologio usa un codice.</p><button class="si" data-codice>Crea un codice</button>'}
    ${more}`;
}
$('profilo-corpo').onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if ('app' in b.dataset) return casa.tocco(b);
  if ('suggerisci' in b.dataset) return suggerisci(b);
  if ('entra' in b.dataset) { $('profilo').close(); return enterDialog(); }
  if ('nascita' in b.dataset) { $('profilo').close(); return chiediNascita(); }
  if ('idee' in b.dataset) { $('profilo').close(); return apriIdee(api).then(loadMe); }
  if ('avvisi' in b.dataset) { $('profilo').close(); return apriAvvisi(); }
  if ('tema' in b.dataset) { scegliTema(b.dataset.tema); for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); return; }
  if ('novita' in b.dataset) { $('profilo').close(); return showNews(); }
  b.disabled = true;
  try {
    if ('codice' in b.dataset) return profile(await api('/api/codice', {}));
    const id = b.dataset.togli;
    await api(`/api/dispositivi/${id}/togli`, {});
    if (id === me.id) { casa.esci(); setMe(null); return $('profilo').close(); }
    await loadMe();
    profile();
  } catch (err) { b.disabled = false; $('profilo').querySelector('.errore').textContent = err.message; }
};
async function suggerisci(b) {
  const t = $('suggerimento'), e = $('profilo').querySelector('.errore'), testo = t.value.trim(); e.textContent = '';
  if (testo.length < 5) { e.textContent = 'Scrivi qualche parola in più'; return; }
  b.disabled = true; try { await casa.suggerisci(testo); t.value = ''; notice('Suggerimento mandato. Grazie!'); $('profilo').close(); } catch (err) { e.textContent = err.message; } finally { b.disabled = false; }
}
$('chiudi-profilo').onclick = () => $('profilo').close();
for (const [input, button] of [['nome-seme', 'pianta'], ...['codice', 'nickname', 'password', 'ripeti', 'nome-schermo'].map((id) => [id, 'conferma-abbina'])]) {
  $(input).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $(button).click(); } };
}
$('semina-scelta').onclick = (e) => { const b = e.target.closest('button'); if (b) { seedKind(b.dataset.seme === 'selvatico'); ricorda(); } };
$('apri-semina').onclick = () => seedDialog(null);
$('apri-abbina').onclick = async () => { await loadMe(); if (!ready()) return enterDialog(); profile(); $('profilo').showModal(); };

// ---------- Erbario ----------
// view: '' foto e dati, 'info' la sua carta d'identità, 'parti' i Dettagli di uno, 'collezione' tutte le parti che esistono.
let page = null, view = '', collection = { size: 0, found: {} };
/** Nell'Erbario restano tutti, anche chi adesso vive in un altro giardino. */
const everyone = () => [...state.creatures, ...(state.donated ?? [])];
const givenTo = (c) => `Donat${c.sex === 'femmina' ? 'a' : 'o'} a ${esc(c.given.to)}`;
async function openBook(id = null, next = '') {
  if (next || !id) {
    try {
      collection = await casa.collezione();
    } catch { if (next) return notice('Il server non risponde'); }
  }
  page = id; view = next;
  book();
  if (!$('erbario').open) $('erbario').showModal();
  $('erbario').scrollTop = 0;
}
function book() {
  if (view === 'collezione') return collectionPage();
  const c = everyone().find((x) => x.id === page);
  $('erbario-titolo').textContent = c ? c.name : 'Erbario';
  if (!c) {
    $('erbario-corpo').innerHTML = everyone().length
      ? `<button class="si" data-vista="collezione">Collezione: ${Object.keys(collection.found).length} su ${collection.size}</button><div class="album">${state.creatures.map((x) => `<button data-id="${esc(x.id)}">${art(x)}<b>${esc(x.name)}</b>${esc(x.kind)}, ${esc(x.sex)}</button>`).join('')}</div>${state.donated?.length ? `<h3>In altri giardini</h3><div class="album donati">${state.donated.map((x) => `<button data-id="${esc(x.id)}">${art(x)}<b>${esc(x.name)}</b><small>${givenTo(x)}</small></button>`).join('')}</div>` : ''}`
      : '<p>Ancora nessuna pagina. Pianta il primo seme.</p>';
    return;
  }
  if (view === 'info') return void ($('erbario-corpo').innerHTML = infoPage(c));
  if (view === 'parti') return void ($('erbario-corpo').innerHTML = partsPage(c));
  const photos = STAGES.map((name, stage) => {
    const p = c.phases.find((x) => x.stage === stage);
    if (!p) return `<div class="ombra">${drawGermoglio(c.genome, { stage })}<b>${cap(name)}</b>Ancora da scoprire</div>`;
    return `<div>${drawGermoglio(c.genome, { stage, look: p.look, axes: stage === 3 ? c.form.axes : [], title: name })}<b>${stage === 3 ? esc(c.kind) : cap(name)}</b>${when(p.at)}</div>`;
  }).join('');
  // Da adulto contano le tendenze di quel giorno: dopo la forma non cambia più.
  const axes = c.phases.find((x) => x.stage === 3)?.axes ?? c.axes;
  const top = Math.max(1, ...AXES.map((a) => axes[a]));
  const days = Math.floor(((c.given?.at ?? state.now) - c.plantedAt) / 86400000) + 1;
  $('erbario-corpo').innerHTML = `<button data-id="">Tutti i Germogli</button>
    ${c.given ? `<p class="dedica"><b>${givenTo(c)}</b>${c.given.swap ? 'In uno scambio, il' : 'Il'} ${when(c.given.at)}</p>` : ''}${c.origin ? `<p class="dedica"><b>Ricevut${c.sex === 'femmina' ? 'a' : 'o'} da ${esc(c.origin.from)}</b>${c.origin.swap ? 'In uno scambio, il' : 'In dono, il'} ${when(c.origin.at)}</p>` : ''}
    <div class="album">${photos}</div>
    <div class="dati"><div><b>${days === 1 ? '1 giorno' : `${days} giorni`}</b>insieme, dal ${when(c.plantedAt)}</div><div><b>${num(c.sum.steps)}</b>passi fatti insieme</div><div><b>${num(c.sum.walkMinutes)} min</b>di passeggiate</div><div><b>${num(c.sum.floors)}</b>piani saliti</div><div><b>${num(c.sum.acqua)}</b>annaffiature</div><div><b>${num(c.sum.carezza)}</b>carezze</div></div>
    <div class="riga"><button class="si" data-vista="info">Info</button><button class="si" data-vista="parti">Dettagli</button>${c.stage > 0 ? '<button class="si" data-stampa>Stampa 3D</button>' : ''}</div>
    <h3>Cosa ${c.sex === 'femmina' ? 'la' : 'lo'} ha fatto crescere così</h3>
    <div class="tendenze">${AXES.map((a) => `<div><span>${AXIS[a]}</span><span class="barra"><i style="width:${(axes[a] / top) * 100}%"></i></span></div>`).join('')}</div>`;
}
/** La carta d'identità: chi l'ha creato e quando, carattere, gusti, tratti, segni rari. */
function infoPage(c) {
  const t = traitsOf(c.genome, c.stage);
  const parts = detailsOf(c.genome, { stage: c.stage, axes: c.form?.axes ?? [], wear: c.wear }).body.filter((p) => p.key !== 'mutation');
  const shown = parts.filter((p) => p.known);
  const o = c.sex === 'femmina' ? 'a' : 'o';
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const time = (ms) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const firsts = Object.entries(collection.found).filter(([, f]) => f.id === c.id).length;
  const adult = c.phases.find((p) => p.stage === 3);
  const known = (id) => everyone().find((x) => x.id === id);
  const link = (x) => (!x.id ? esc(x.name) : `<button class="parente" data-vista="info" data-id="${esc(x.id)}">${esc(x.name)}</button>`);
  const [mother, father] = c.parents.map((p) => known(p.id));
  const children = everyone().filter((x) => x.parents.some((p) => p.id === c.id));
  const from = mother && father ? heritage(c.genome, mother.genome, father.genome) : {};
  const gift = (key) => {
    const h = from[key === 'color' ? 'palette' : key];
    if (!h || (key === 'color' && c.genome.mutation)) return '';
    const who = { madre: mother.name, padre: father.name, entrambi: `${mother.name} e ${father.name}` }[h.from];
    return `<small>${who ? `${h.hidden ? 'nascosto in' : 'da'} ${esc(who)}` : 'una novità'}</small>`;
  };
  const rara = c.genome.mutation?.includes(':') ? semeDa({ genome: c.genome }) : null, donor = [mother, father].find((p) => p?.genome.mutation && p.genome.mutation === c.genome.mutation);
  const special = [
    rara ? `<b>${esc(rara)}</b>Rarissimo: un regalo delle feste. Non passa ai figli` : c.genome.mutation && `<b>Mutazione ${esc(c.genome.mutation)}</b>${donor ? `Ereditata da ${esc(donor.name)}: succede una volta su quattro` : 'Capita a un seme su 500'}`,
    ...t.rare.map((r) => `<b>${esc(r)}</b>Misura rara${c.parents.length ? '' : ': circa un seme su 50'}`),
    c.form?.axes.length === AXES.length && `<b>Forma ${esc(c.kind)}</b>Cresciut${o} in perfetto equilibrio`,
    ...c.looks.map((l) => `<b>${esc(gendered(LOOKS[l.look], c.sex))}</b>Aspetto buffo, visto il ${when(l.at)}`),
    firsts && `<b>${firsts === 1 ? 'Una parte scoperta' : `${firsts} parti scoperte`}</b>${cap(o === 'a' ? 'la' : 'il')} prim${o} a mostrarle nella Collezione`,
  ].filter(Boolean);
  return `<button data-id="${esc(c.id)}">Torna a ${esc(c.name)}</button>
    <div class="carta">${art(c)}<dl>
      ${row(`Creat${o} da`, c.by ? esc(c.by) : 'Non registrato')}
      ${c.origin ? row(`Ricevut${o} da`, `${esc(c.origin.from)}, ${when(c.origin.at)}`) : ''}${c.given ? row(`Donat${o} a`, `${esc(c.given.to)}, ${when(c.given.at)}`) : ''}
      ${row('Quando', `${when(c.plantedAt)}, ore ${time(c.plantedAt)}`)}
      ${row('Origine', c.parents.length ? `Figli${o} di ${c.parents.map(link).join(' e ')}` : 'Seme selvatico')}
      ${children.length ? row('Figli', children.map(link).join(' ')) : ''}
      ${row('Sesso', cap(esc(c.sex)))}
      ${row('Fase', adult ? `${esc(c.kind)}, adult${o} dal ${when(adult.at)}` : cap(c.stageName))}
      ${row('Carattere', cap(esc(c.characterName)))}
      ${t.temper.length ? row('Temperamento', t.temper.map(esc).join(', ')) : ''}
      ${row('Fissazione', cap(esc(c.quirk)))}
      ${row('Modo di dire', `${esc(c.saying)}!`)}
    </dl></div>
    <h3>Speciale e raro</h3>
    ${special.length ? `<ul class="speciali">${special.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p>Niente di raro per ora: è speciale a modo suo.</p>`}
    <h3>Gusti</h3>
    ${c.likes.some((l) => l.text) ? `<ul class="gusti">${c.likes.filter((l) => l.text).map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul>` : ''}
    ${c.likes.some((l) => !l.text) ? `<p class="nota">Ancora ${c.likes.filter((l) => !l.text).length} da scoprire vivendo insieme: con il meteo, le passeggiate, le coccole e la compagnia.</p>` : ''}
    <h3>Tratti</h3>
    <dl class="tratti">${t.build.length ? `<div>${row('Corporatura', t.build.map(esc).join(', '))}</div>` : ''}${shown.map((p) => `<div>${row(p.title, esc(p.name) + gift(p.key))}</div>`).join('')}</dl>
    ${shown.length < parts.length ? `<p class="nota">Altri ${parts.length - shown.length} tratti si scoprono crescendo.</p>` : ''}
    <div class="riga"><button class="si" data-vista="parti">Guardali da vicino</button></div>`;
}
/** Tutte le parti che lo compongono; quelle non ancora cresciute restano una sorpresa. */
function partsPage(c) {
  const axes = c.form?.axes ?? [];
  const d = detailsOf(c.genome, { stage: c.stage, axes, wear: c.wear });
  const card = (p) => {
    if (p.secret) return `<div class="ombra"><b>${p.title}</b>Non l'hai ancora visto</div>`;
    if (!p.known) return `<div class="ombra"><b>${p.title}</b>Si scopre da ${STAGES[p.since]}</div>`;
    const picture = p.colors ? `<div class="colori">${p.colors.map((k) => `<i style="background:${k}"></i>`).join('')}</div>`
      : drawGermoglio(c.genome, { stage: c.stage, axes, focus: p.key, title: esc(p.name) });
    return `<div${p.worn ? '' : ' class="riposto"'}>${picture}<b>${p.title}</b>${esc(p.name)}${p.note ?? ''}</div>`;
  };
  const hidden = (p) => (p.known && !p.worn ? { ...p, note: '<small>Oggi non si vede</small>' } : p);
  return `<button data-id="${esc(c.id)}">Torna a ${esc(c.name)}</button>
    <h3>Il corpo</h3><div class="album parti">${d.body.filter((p) => p.key !== 'mutation' || c.genome.mutation).map(hidden).map(card).join('')}</div>
    ${d.memories.length ? `<h3>Guadagnati crescendo</h3><div class="album parti">${d.memories.map(hidden).map(card).join('')}</div>` : ''}
    <h3>Nell'armadio</h3><p class="nota">Li mette quando il tempo lo richiede, se ne ha voglia.</p><div class="album parti">${d.wardrobe.map((p) => ({ ...p, secret: !collection.found[p.id] })).map(card).join('')}</div>
    <p class="nota">Addosso ne stanno al massimo ${c.stage === 3 ? 'quattro' : 'tre'} per volta tra orecchie, coda, segno particolare e accessori: per questo qualcosa può restare nascosto.</p>`;
}
/** Tutte le parti che esistono: a colori quelle già viste, nere le altre. */
function collectionPage() {
  const { found, size } = collection;
  $('erbario-titolo').textContent = 'Collezione';
  const count = Object.keys(found).length;
  const card = ({ id, name }, i) => {
    const f = found[id];
    if (!f) return `<div class="ignota">${shadowOf(id) ?? '<div class="colori"></div>'}<b>?????</b></div>`;
    const s = sampleOf(id, i);
    return `<div>${s.svg ?? `<div class="colori">${s.colors.map((k) => `<i style="background:${k}"></i>`).join('')}</div>`}<b>${esc(name)}</b>${f.by ? `<small>Scoperta con ${esc(f.by)}</small>` : ''}</div>`;
  };
  $('erbario-corpo').innerHTML = `<button data-id="">Torna all'Erbario</button>
    <p>${count} parti scoperte su ${size}. Una parte si scopre quando un tuo Germoglio la mostra, e resta qui per sempre.</p>
    <div class="barra" role="img" aria-label="${count} parti su ${size}"><i style="width:${(count / size) * 100}%"></i></div>
    ${COLLECTION.map((g) => `<h3>${g.title}: ${g.items.filter((i) => found[i.id]).length} su ${g.items.length}</h3><div class="album parti collezione">${g.items.map(card).join('')}</div>`).join('')}`;
}
$('erbario-corpo').onclick = (e) => { const b = e.target.closest('button'); if (b && 'stampa' in b.dataset) return apriStampa(everyone().find((x) => x.id === page)); if (b) openBook((b.dataset.id ?? (b.dataset.vista === 'collezione' ? null : page)) || null, b.dataset.vista ?? ''); };
$('apri-erbario').onclick = () => openBook();
$('chiudi-erbario').onclick = () => $('erbario').close();

// ---------- avvio ----------
let idle;
function awake() { document.body.classList.remove('quieta'); clearTimeout(idle); idle = setTimeout(() => { document.body.classList.add('quieta'); if (sistemando()) finisci(); if (selected) select(null); }, 90_000); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, awake, { passive: true });
function clock() { sky(); aggiorna(); weather(); feste(); if (state.creatures.length) render(); }
setInterval(clock, 60_000);
loadMe(); casa.orologio?.();
if (!casa.portatile && !casa.abbinato()) enterDialog();
sky(); awake();
setupMondo({ tempo: adesso, misure: () => { tutti(); weather(); }, mosso: () => striscia() }); weather();
setTimeout(() => document.body.classList.add('pronta'), 500);
setupExchanges({ state: () => state, art, notice, badge: (n) => { $('apri-trasferimenti').dataset.attese = n || ''; } });
setupGames({ state: () => state, canPlay, transfers: () => transfers(), ready, enter: () => enterDialog(), api, awake: (si) => casa.sveglio?.(si) });
setupFinestra(() => [...document.querySelectorAll('#prato > button')]);
setupDisponi({ state: () => state, api, notice, ridisegna: (si) => arreda(si), libera: () => select(null) });
setupVivaio({ state: () => state, near, art, api, ready, enter: () => enterDialog(), notice, serra: () => apriLuogo(null, 'serra') });
setupLuoghi({ vivaio: () => apriVivaio(), vesti: () => apriGuardaroba(), disponi: () => comincia(), state: () => state, near, art, api, ready, enter: () => enterDialog(), notice, pianta: (chiave) => seedDialog(null, chiave), gioca: (c) => (canPlay(c) ? openGames(c.id) : transfers(c.name)) });
setupOspiti({ state: () => state, api, ready, enter: () => enterDialog(), notice });
setupGuardaroba({ state: () => state, near, art, api, ready, enter: () => enterDialog(), notice, dove });
setupViaggi({ state: () => state, near, art, api, ready, enter: () => enterDialog(), notice, dove, badge: (n) => { $('apri-viaggi').dataset.attese = n || ''; }, luogo: (id, dove) => apriLuogo(id, dove), gioca: (c) => (canPlay(c) ? openGames(c.id) : transfers(c.name)), scegli: (id) => select(id) });
setupStampa({ notice });
setupFeste({ state: () => state, api, ready, pianta: (chiave) => seedDialog(null, chiave), libero: () => !document.querySelector('dialog[open]'), nascita: () => casa.nascita(), nome: () => me?.player?.nick ?? me?.nick ?? '', notice });
$('apri-giochi').onclick = () => openGames(selected);
$('apri-cura').onclick = () => apriLuogo(selected);
$('apri-viaggi').onclick = () => apriViaggi();
function showNews(extra = '') {
  $('novita-corpo').innerHTML = extra + NOVITA.map((n) => `<h3>${esc(n.titolo)}</h3><p class="nota">${when(new Date(`${n.data}T12:00`).getTime())}</p><ul>${n.voci.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`).join('');
  if (!$('novita').open) $('novita').showModal();
}
$('chiudi-novita').onclick = () => $('novita').close();
casa.segui((next) => { state = next; render(); riprendi(); if ($('erbario').open && !view) book(); }, (problem) => {
  if (problem) notice(problem, true); else if ($('avviso').textContent.startsWith('Senza')) notice();
});
casa.avvio({ notice, showNews, loadMe, profile: () => profile(), me: () => me, state: () => state, enter: () => enterDialog(), openGames, closeAll: () => { if (finisci()) return true; const open = [...document.querySelectorAll('dialog[open]')]; if (open.length) { const last = open.at(-1); if (last.id === 'partita') $('partita-esci').click(); else last.close(); return true; } if (selected) { select(null); return true; } return false; } });
