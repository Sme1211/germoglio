// Il guardaroba: si prova un accessorio su un Germoglio e lo si vede subito addosso. Le regole stanno in comune/guardaroba.js.
import { ABITI, POSTI } from '/comune/guardaroba.js';
import { OSPITI } from '/comune/ospiti.js';
import { METE } from '/comune/viaggi.js';
import { abitoSolo } from '/comune/abiti.js';
import { momento } from '/comune/sole.js';
import { precipita } from '/meteo.js';
import { veduta } from '/paesaggio.js';
import { accesa } from '/accese.js';
import { tone } from '/giochi.js';
import { GOCCIA } from '/luoghi-disegni.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nota = (...f) => f.forEach((x, i) => setTimeout(() => tone(x, 0.2, 0.12), i * 90));
let ui = null, chi = null, fatto = {}, occupato = false, zitto = null;
const g = () => ui.state().guardaroba, lista = () => ui.state().creatures.filter(ui.near), lui = () => lista().find((c) => c.id === chi);
function errore(t) { clearTimeout(zitto); $('guardaroba-errore').textContent = t; zitto = setTimeout(() => { $('guardaroba-errore').textContent = ''; }, 4500); }
async function agisci(a) {
  if (!ui.ready()) { $('guardaroba').close(); ui.enter(); return null; }
  if (occupato) return null; occupato = true;
  try { return await ui.api('/api/guardaroba', a); } catch (e) { errore(e.message); return null; } finally { occupato = false; }
}
function metti(id, html) {
  if (fatto[id] === html) return; fatto[id] = html;
  const e = $(id), a = document.activeElement, chiave = (x) => JSON.stringify({ ...x.dataset }), era = e.contains(a) ? chiave(a) : null;
  e.innerHTML = html; if (era) [...e.querySelectorAll('button')].find((b) => chiave(b) === era)?.focus();
}
/** Dove si trova un accessorio che non si ha ancora. */
export const provenienza = (k) => { const x = ABITI[k]; return x.costo ? 'Lo vende la lumaca' : x.meta ? `Si trova in viaggio ${METE[x.meta].a}` : `Lo regala un amico${ui.state().ospiti.visti[x.ospite] ? `: ${OSPITI[x.ospite].nome.toLowerCase()}` : ' che non conosci ancora'}`; };
const prezzo = (n) => `<em class="prezzo">${GOCCIA}${n}</em>`;

function disegna() {
  if (!$('guardaroba').open) return;
  if (!lui()) chi = lista()[0]?.id ?? null;
  const c = lui(); if (!c) return $('guardaroba').close();
  const s = g(), rugiada = ui.state().cura.rugiada, scelto = s.addosso[c.id], altri = lista().length > 1, chiHa = Object.fromEntries(Object.entries(s.addosso).map(([id, k]) => [k, ui.state().creatures.find((x) => x.id === id)]));
  metti('guardaroba-alto', `<button data-g="chiudi">Giardino</button><h2>Guardaroba</h2><b class="rugiada" aria-label="Rugiada: ${rugiada} gocce">${GOCCIA}${rugiada.toLocaleString('it-IT')}</b>`);
  metti('guardaroba-corpo', ui.art(c, { wear: c.wear, luce: document.body.dataset.ora }));
  metti('guardaroba-nome', `${altri ? '<button data-g="prima" aria-label="Quello prima">&lsaquo;</button>' : ''}<b>${esc(c.name)}</b>${altri ? '<button data-g="dopo" aria-label="Quello dopo">&rsaquo;</button>' : ''}`);
  const miei = Object.keys(ABITI).filter((k) => s.miei[k]), manca = Object.keys(ABITI).filter((k) => !s.miei[k]).sort((a, b) => (ABITI[a].costo ?? 999) - (ABITI[b].costo ?? 999));
  metti('guardaroba-piano', `<div class="riga schede"><button data-vesti="libero" aria-pressed="${scelto === undefined}">Sceglie da sé</button><button data-vesti="" aria-pressed="${scelto === ''}">Niente addosso</button></div>
    <p class="nota centro">${scelto === undefined ? `${esc(c.name)} si veste per il tempo che fa, e ogni tanto pesca dall'armadio.` : scelto ? `${ABITI[scelto].nome}: ${ABITI[scelto].testo.toLowerCase()}.` : 'Al naturale, con qualunque tempo.'}</p>
    ${miei.length ? Object.entries(POSTI).map(([p, nome]) => { const l = miei.filter((k) => ABITI[k].posto === p); return l.length ? `<h4>${nome}</h4><div class="griglia tre">${l.map((k) => { const suo = chiHa[k]; return `<button class="carta-chi" data-vesti="${k}" aria-pressed="${k === scelto}">${accesa(abitoSolo(k))}<b>${ABITI[k].nome}</b>${suo && suo.id !== c.id ? `<small>Ce l'ha ${esc(suo.name)}</small>` : ''}</button>`; }).join('')}</div>` : ''; }).join('') : '<h3>L\'armadio è ancora vuoto</h3><p>Qui sotto c\'è da dove cominciare.</p>'}
    ${manca.length ? `<h4>Da trovare</h4><div class="scaffale">${manca.map((k) => { const x = ABITI[k]; return x.costo ? `<button data-compra="${k}" ${rugiada < x.costo ? 'disabled' : ''}>${accesa(abitoSolo(k))}<b>${x.nome}</b>${prezzo(x.costo)}</button>` : `<div class="ignoto">${abitoSolo(k)}<b>?????</b><span>${provenienza(k)}</span></div>`; }).join('')}</div>` : ''}`);
  panorama();
}
function panorama() {
  const box = $('guardaroba-fondo').querySelector('.veduta'); if (!box || !$('guardaroba').open || !$('guardaroba-scena').clientHeight) return;
  const w = ui.state().weather, luce = momento(Date.now(), ui.dove());
  veduta(box, { ora: luce, tempo: w?.condition, afa: w?.hot, casa: -9, stagno: -9 }, 2); precipita($('guardaroba-fondo').querySelector('.meteo'), w, luce, 0.5);
}
function salta() { const e = $('guardaroba-corpo'); e.classList.remove('salta'); void e.offsetWidth; e.classList.add('salta'); }
async function tocco(e) {
  const b = e.target.closest('button'); if (!b) return; const x = b.dataset, l = lista(); $('guardaroba-errore').textContent = '';
  if (x.g === 'chiudi') return $('guardaroba').close();
  if (x.g) { const i = l.findIndex((c) => c.id === chi); chi = l[(i + (x.g === 'dopo' ? 1 : l.length - 1)) % l.length].id; return disegna(); }
  if (x.vesti !== undefined) {
    // Toccare di nuovo quello che ha addosso glielo toglie.
    const cosa = x.vesti && x.vesti !== 'libero' && g().addosso[chi] === x.vesti ? 'libero' : x.vesti;
    if (await agisci({ fa: 'vesti', id: chi, cosa })) { nota(...(cosa && cosa !== 'libero' ? [587, 784] : [494, 440])); salta(); }
  }
  if (x.compra && await agisci({ fa: 'compra', cosa: x.compra })) { nota(784, 1047); if (await agisci({ fa: 'vesti', id: chi, cosa: x.compra })) salta(); }
  disegna();
}
export function apriGuardaroba(id = null) {
  if (!ui.ready()) return ui.enter();
  if (!lista().length) return ui.notice(ui.state().creatures.length ? 'Sono tutti in giro: aspetta che uno torni' : 'Prima pianta un seme');
  if (id) chi = id;
  if (!$('guardaroba').open) { fatto = {}; $('guardaroba-fondo').innerHTML = '<div class="veduta"></div><div class="meteo"></div>'; $('guardaroba').showModal(); }
  disegna(); $('guardaroba-piano').scrollTop = 0;
}
export const aggiornaGuardaroba = () => disegna();
/** hooks: { state, near, art, api, ready, enter, notice, dove() } */
export function setupGuardaroba(hooks) {
  ui = hooks; let cambia = null;
  new ResizeObserver(() => { clearTimeout(cambia); cambia = setTimeout(panorama, 120); }).observe($('guardaroba-scena'));
  $('guardaroba').addEventListener('click', tocco);
}
