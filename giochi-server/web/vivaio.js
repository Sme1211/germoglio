// Il vivaio: tre vicini al bancone della serra, ognuno cerca un cucciolo con certe parti. Le regole stanno in comune/vivaio.js.
import { sampleOf } from '/comune/collection.js';
import { drawGermoglio } from '/comune/draw.js';
import { sexOf } from '/comune/genome.js';
import { illuminaSvg } from '/comune/luce.js';
import { OGNI_RARO } from '/comune/vivaio.js';
import { semeArt } from '/feste.js';
import { FONDALI } from '/arredi-disegni.js';
import { tone } from '/giochi.js';
import { GOCCIA } from '/luoghi-disegni.js';
import { stagione, veduta } from '/paesaggio.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nota = (...f) => f.forEach((x, i) => setTimeout(() => tone(x, 0.2, 0.12), i * 90));
const gocce = (n) => `<em class="prezzo">${GOCCIA}${n}</em>`;
let ui = null, voce = 'richieste', scelto = null, madre = null, padre = null, seme = null, grazie = null, fatto = {}, occupato = false, zitto = null;
const v = () => ui.state().vivaio, tutti = () => ui.state().creatures, trova = (id) => tutti().find((c) => c.id === id);
const adulti = (sesso) => tutti().filter((c) => c.stage === 3 && c.sex === sesso && ui.near(c));

function errore(t) { clearTimeout(zitto); $('vivaio-errore').textContent = t; zitto = setTimeout(() => { $('vivaio-errore').textContent = ''; }, 4500); }
async function agisci(a) {
  if (!ui.ready()) { $('vivaio').close(); ui.enter(); return null; }
  if (occupato) return null; occupato = true;
  try { return await ui.api('/api/vivaio', a); } catch (e) { errore(e.message); return null; } finally { occupato = false; }
}
function metti(id, html) {
  if (fatto[id] === html) return; fatto[id] = html;
  const e = $(id), a = document.activeElement, chiave = (x) => JSON.stringify({ ...x.dataset }), era = e.contains(a) ? chiave(a) : null, sx = [...e.querySelectorAll('.scorre')].map((x) => x.scrollLeft);
  e.innerHTML = html; if (era) [...e.querySelectorAll('button')].find((b) => chiave(b) === era)?.focus();
  e.querySelectorAll('.scorre').forEach((x, i) => { x.scrollLeft = sx[i] ?? 0; });
}

/** Com'è fatta una parte: un esempio con quella parte in evidenza, o i suoi colori. */
const esempi = {};
const esempio = (id) => (esempi[id] ??= (() => { const x = sampleOf(id); return x.svg ?? `<span class="tinte" aria-hidden="true">${x.colors.slice(0, 4).map((c) => `<i style="background:${c}"></i>`).join('')}</span>`; })());
const facce = {};
const faccia = (r) => (facce[`${r.n}${r.nome}${document.body.dataset.ora}`] ??= drawGermoglio(r.genome, { stage: 3, axes: [], look: 'normale', mood: 'curioso', title: esc(r.nome), luce: document.body.dataset.ora }));
const elenco = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
/** Chi nel giardino può passarla ai figli, detto in una riga. */
function chi(x) {
  const si = x.chi.filter((c) => !c.nascosta), no = x.chi.filter((c) => c.nascosta), nomi = (l) => `${elenco(l.slice(0, 3).map((c) => esc(c.nome)))}${l.length > 3 ? ' e altri' : ''}`;
  if (!x.chi.length) return 'Nel giardino non ce l\'ha più nessuno';
  return [si.length && `Ce l'${si.length > 1 ? 'hanno' : 'ha'} ${nomi(si)}`, no.length && `${si.length ? 'n' : 'N'}el DNA di ${nomi(no)}, ma non si vede`].filter(Boolean).join('; ');
}
const maiuscola = (s) => s[0].toUpperCase() + s.slice(1);
const quando = (ms) => { const h = Math.ceil(ms / 3600_000); return h <= 1 ? 'entro un\'ora' : `fra circa ${h} ore`; };

const PIANI = {
  richieste() {
    const s = v(), r = s.richieste.find((x) => x.n === scelto);
    if (grazie) return `<div class="ringrazia"><h3>${esc(grazie.nome)} è content${grazie.donna ? 'a' : 'o'}</h3><p class="storia">"${esc(grazie.testo)}"</p><p class="guadagno">${GOCCIA}${grazie.dai} gocce di rugiada</p>${grazie.raro ? '<p><b>E un seme raro.</b> Lo trovi nella serra appena c\'è un posto libero.</p>' : ''}<button class="si" data-vi="bene">Bene</button></div>`;
    if (!r) return `<p class="invito">${s.prossima ? `Il prossimo vicino arriva ${quando(s.prossima - Date.now())}.` : 'Servono una femmina e un maschio adulti: poi i vicini cominceranno a passare.'}</p>`;
    const pronti = r.pronti.map(trova).filter(Boolean), crescono = r.crescono.map(trova).filter(Boolean);
    return `<div class="riga fra"><h3>${esc(r.nome)}</h3>${gocce(r.dai)}</div><p class="dice">"${esc(r.dice)}"</p>
      <h4>Cerca un cucciolo con</h4><div class="voglie">${r.voglie.map((x) => `<div class="voglia-parte"><div class="mostra">${esempio(x.id)}</div><div><small>${maiuscola(x.parte)}</small><b>${esc(x.nome)}</b><p>${chi(x)}</p></div></div>`).join('')}</div>
      ${pronti.map((c) => `<button class="si largo" data-mostra="${c.id}">Mostra ${esc(c.name)}</button>`).join('')}
      ${crescono.length ? `<p class="nota">${elenco(crescono.map((c) => esc(c.name)))}: è quello giusto, ma deve crescere ancora un po'.</p>` : ''}
      <div class="riga">${pronti.length ? '' : '<button class="si" data-vi="vassoio">Fallo nascere</button>'}<button data-passa="${r.n}" ${s.passata && r.possibile ? 'disabled' : ''}>${s.passata && r.possibile ? 'Domani puoi cambiare vicino' : 'Aspetto un altro vicino'}</button></div>
      <p class="nota">Il cucciolo si mostra soltanto: resta con te. Vale chi nasce da due tuoi adulti dopo la richiesta, e non c'è scadenza. ${s.rari ? 'Un seme raro aspetta un posto nella serra.' : `Fra ${s.alRaro === 1 ? 'un vicino' : `${s.alRaro} vicini`} contenti, un seme raro in regalo.`}</p>`;
  },
  vassoio() {
    const s = v(), t = s.vassoio, mamme = adulti('femmina'), papa = adulti('maschio');
    if (!mamme.some((c) => c.id === madre) || !papa.some((c) => c.id === padre)) proponi(); if (!mamme.some((c) => c.id === madre)) madre = mamme[0]?.id ?? null; if (!papa.some((c) => c.id === padre)) padre = papa[0]?.id ?? null;
    const fila = (l, x, k) => `<div class="scorre">${l.map((c) => `<button class="carta-chi" data-${k}="${c.id}" aria-pressed="${c.id === x}">${ui.art(c, { mood: 'felice', wear: null })}<b>${esc(c.name)}</b></button>`).join('')}</div>`;
    if (t) {
      const nomi = s.richieste.reduce((o, r) => ({ ...o, [r.n]: r }), {}), q = t.semi[seme];
      return `<h3>Sei semi controluce</h3><p class="nota">Di ${esc(trova(t.madre)?.name ?? '?')} e ${esc(trova(t.padre)?.name ?? '?')}. Si vede solo quello che i vicini cercano: il resto è una sorpresa. Uno va nella serra, gli altri li prendono i vicini.</p>
        <div class="semi">${t.semi.map((x, i) => `<button data-seme="${i}" aria-pressed="${i === seme}" class="${x.raro ? 'raro' : ''}">${semeArt({ genome: semeFinto(i) })}<span>${maiuscola(x.sesso)}</span>${x.raro ? '<b class="tocco">Brilla</b>' : ''}${x.chiede.map((y) => `<b class="${y.tutte ? 'tutte' : ''}">${y.tutte ? `Per ${esc(nomi[y.n].nome)}` : `${esc(nomi[y.n].nome)} ${y.ha.length} su ${nomi[y.n].voglie.length}`}</b>`).join('') || (x.raro ? '' : '<small>Nessuna richiesta</small>')}</button>`).join('')}</div>
        <button class="si largo" data-vi="serra" ${q ? '' : 'disabled'}>${q ? 'Metti questo nella serra' : 'Scegli un seme'}</button><button class="largo" data-vi="altro">Prova un altro vassoio ${s.costo ? gocce(s.costo) : ''}</button>`;
    }
    if (!mamme.length || !papa.length) return '<p class="invito">Per un vassoio servono una femmina e un maschio adulti, tutti e due nel giardino.</p>';
    const r = s.richieste.find((x) => x.n === scelto);
    return `<h3>Un vassoio di semi</h3><p class="nota">Sei semi degli stessi genitori: si guardano controluce, se ne sceglie uno. Il primo di ogni giorno è gratis.${r ? ` ${esc(r.nome)} cerca: ${r.voglie.map((x) => `${x.parte} ${esc(x.nome.toLowerCase())}`).join(', ')}.` : ''}</p>
      <h4>Madre</h4>${fila(mamme, madre, 'madre')}<h4>Padre</h4>${fila(papa, padre, 'padre')}<button class="si largo" data-vi="prova">Prepara i semi ${s.costo ? gocce(s.costo) : ''}</button>`;
  },
  album() {
    const s = v(); if (!s.album.length) return '<p class="invito">Qui restano i vicini contenti, con il cucciolo che cercavano.</p>';
    return `<h3>${s.fatte === 1 ? 'Un vicino contento' : `${s.fatte} vicini contenti`}</h3><p class="nota">Ogni ${OGNI_RARO} arriva un seme raro.</p><div class="griglia larghe">${s.album.map((a) => { const c = trova(a.id); return `<div class="voglia-parte"><div class="mostra">${c ? ui.art(c, { mood: 'felice', wear: null }) : esempio(a.voglie[0].id)}</div><div><small>${new Date(a.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}</small><b>${esc(a.vicino)} ha visto ${esc(a.nome)}</b><p>${a.voglie.map((x) => `${maiuscola(x.parte)}: ${esc(x.nome.toLowerCase())}`).join('. ')}</p></div></div>`; }).join('')}</div>`;
  },
};
/** Il seme da disegnare: non dice niente di quello vero, nemmeno il colore. */
const semeFinto = (i) => { const g = ui.state().creatures.find((c) => c.id === [v().vassoio.madre, v().vassoio.padre][i % 2])?.genome ?? tutti()[0].genome; return g.mutation ? { ...g, mutation: null } : g; };

function disegna() {
  if (!$('vivaio').open) return;
  const s = v(); if (!s) return $('vivaio').close();
  if (!s.richieste.some((r) => r.n === scelto)) scelto = (s.richieste.find((r) => r.pronti.length) ?? s.richieste[0])?.n ?? null;
  if (!s.vassoio) seme = null;
  const rugiada = ui.state().cura.rugiada;
  metti('vivaio-alto', `<button data-vi="chiudi">Serra</button><h2>Vivaio</h2><b class="rugiada" aria-label="Rugiada: ${rugiada} gocce">${GOCCIA}${rugiada.toLocaleString('it-IT')}</b>`);
  metti('vivaio-vicini', s.richieste.map((r) => `<button data-vicino="${r.n}" aria-pressed="${r.n === scelto}" ${r.pronti.length ? 'data-pronto' : ''}><div>${faccia(r)}</div><span>${esc(r.nome)}</span></button>`).join(''));
  metti('vivaio-piano', `<div class="riga schede">${[['richieste', 'Richieste'], ['vassoio', 'Vassoio'], ['album', 'Album']].map(([k, t]) => `<button data-pagina="${k}" aria-pressed="${k === voce}">${t}</button>`).join('')}</div>${PIANI[voce]()}`);
  panorama();
}
function panorama() {
  const box = $('vivaio-fondo').querySelector('.veduta'); if (!box || !$('vivaio').open || !$('vivaio-scena').clientHeight) return;
  veduta(box, { ora: document.body.dataset.ora, tempo: ui.state().weather?.condition, afa: ui.state().weather?.hot, casa: -9, stagno: -9 }, 5);
}
const pagina = (k) => { voce = k; grazie = null; disegna(); $('vivaio-piano').scrollTop = 0; };
/** Propone la coppia più promettente per il vicino scelto: chi ha già quelle parti, in vista o nascoste. */
function proponi() {
  const r = v().richieste.find((x) => x.n === scelto); if (!r) return;
  const voto = (c) => r.voglie.reduce((t, x) => { const y = x.chi.find((z) => z.id === c.id); return t + (y ? (y.nascosta ? 1 : 1.5) : 0); }, 0), primo = (l) => [...l].sort((a, b) => voto(b) - voto(a))[0]?.id ?? null;
  madre = primo(adulti('femmina')); padre = primo(adulti('maschio'));
}
async function prova() { seme = null; const r = await agisci({ fa: 'prova', madre, padre }); if (r) { nota(440, 554, 659); const i = v().vassoio?.semi.findIndex((x) => x.chiede.some((y) => y.tutte)); seme = i >= 0 ? i : null; pagina('vassoio'); } }

async function tocco(e) {
  const b = e.target.closest('button'); if (!b) return; const x = b.dataset; $('vivaio-errore').textContent = '';
  if (x.vi === 'chiudi') { $('vivaio').close(); return ui.serra(); }
  if (x.vicino) { scelto = Number(x.vicino); madre = padre = null; nota(587); return pagina('richieste'); }
  if (x.pagina) return pagina(x.pagina);
  if (x.madre) madre = x.madre; if (x.padre) padre = x.padre; if (x.seme !== undefined) { seme = seme === Number(x.seme) ? null : Number(x.seme); nota(660); }
  if (x.vi === 'bene') return pagina('richieste');
  if (x.vi === 'vassoio') { if (!v().vassoio) proponi(); return pagina('vassoio'); }
  if (x.vi === 'prova') return prova();
  if (x.vi === 'altro') { ({ madre, padre } = v().vassoio); if (!adulti('femmina').some((c) => c.id === madre) || !adulti('maschio').some((c) => c.id === padre)) return errore('I genitori devono essere tutti e due nel giardino'); return prova(); }
  if (x.vi === 'serra' && seme !== null) { const r = await agisci({ fa: 'scegli', quale: seme }); if (r) { nota(523, 659, 784); $('vivaio').close(); ui.serra(); ui.notice('Il seme è nella serra: toccalo per piantarlo'); } return; }
  if (x.passa) { const r = await agisci({ fa: 'passa', n: Number(x.passa) }); if (r) { nota(494, 587); scelto = v().richieste.at(-1)?.n ?? null; madre = padre = null; } }
  if (x.mostra) { const chiede = v().richieste.find((r) => r.n === scelto), r = await agisci({ fa: 'mostra', n: scelto, id: x.mostra }); if (r) { nota(523, 659, 784, 1047); grazie = { nome: chiede.nome, donna: sexOf(chiede.genome).sex === 'femmina', testo: r.grazie, dai: r.dai, raro: r.raro }; } }
  disegna();
}
/** Quanti vicini si possono accontentare adesso. */
export const pronti = () => v()?.richieste.filter((r) => r.pronti.length).length ?? 0;
export function apriVivaio(k = 'richieste') {
  if (!ui.ready()) return ui.enter(); if (!v()) return;
  if (!$('vivaio').open) { fatto = {}; const ora = document.body.dataset.ora; $('vivaio-fondo').innerHTML = `<div class="veduta"></div>${illuminaSvg(FONDALI.serra(stagione(new Date())), ora)}`; $('vivaio').showModal(); }
  scelto = null; pagina(k);
}
export const aggiornaVivaio = () => disegna();
/** hooks: { state, near, art, api, ready, enter, notice, serra() } */
export function setupVivaio(hooks) {
  ui = hooks; let cambia = null;
  new ResizeObserver(() => { clearTimeout(cambia); cambia = setTimeout(panorama, 120); }).observe($('vivaio-scena'));
  $('vivaio').addEventListener('click', tocco);
}
