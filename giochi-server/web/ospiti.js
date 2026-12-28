// Gli ospiti nel giardino e il loro quaderno. Le regole (chi passa e quando) stanno in comune/ospiti.js.
import { ARREDI, CIBI, dovArredo } from '/comune/cura.js';
import { ABITI, regaloDi } from '/comune/guardaroba.js';
import { AMICO, OSPITI } from '/comune/ospiti.js';
import { abitoSolo } from '/comune/abiti.js';
import { illuminaSvg } from '/comune/luce.js';
import { accesa } from '/accese.js';
import { coperto } from '/finestra.js';
import { tone } from '/giochi.js';
import { guarda, largo, lato, piede } from '/mondo.js';
import { OSPITE } from '/ospiti-disegni.js';

const $ = (id) => document.getElementById(id);
const nota = (...f) => f.forEach((x, i) => setTimeout(() => tone(x, 0.2, 0.12), i * 90));
const donna = (k) => OSPITI[k].uno.startsWith('una');
const ora = (t) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
let ui = null, el = null, chiave = '', frase = 0, visto = null, occupato = false;
const o = () => ui.state().ospiti;

const largaCome = (y) => lato() * 0.56 * (0.72 + y * 0.28);
/** Dove si mette: accanto a quello che lo ha attirato, dalla parte dove si vede meglio. Da 0 a 1 nel mondo. Deciso una volta, poi non si sposta. */
let scelto = {};
function dove(k) {
  const io = [k, largo(), ui.state().ospiti.qui?.fino, JSON.stringify(ui.state().cura.arredi), JSON.stringify(ui.state().cura.posti), $('feste').childElementCount].join(); if (scelto.io === io) return scelto;
  const vista = ({ x, y }) => { const s = largaCome(y); return coperto(x * largo() - s / 2, piede(y) - s, s, s, Math.round(y * 100) + 1); };
  const p = posti(k).map((x, i) => [vista(x) + i * 0.03, x]).sort((a, b) => a[0] - b[0])[0][1]; return (scelto = { io, ...p });
}
function posti(k) {
  const cura = ui.state().cura, a = OSPITI[k].attira?.find((x) => cura.arredi[x]); if (!a) return [[0.57, 0.42], [0.46, 0.5], [0.66, 0.5], [0.3, 0.6]].map(([x, y]) => ({ x, y }));
  const [ax, ay] = dovArredo(cura, a), alto = ay < -0.5, x = (ax * 86 + 7) / 100, di = alto ? 0 : (ARREDI[a].largo * 0.42 + 0.42) * lato() * 0.62 / largo();
  return [0.08, 0.2, 0.34, 0.5].flatMap((q) => [1, -1].map((v) => ({ x: x + v * di, y: alto ? 0.2 + q : Math.min(1, ay + q) }))).filter((p) => p.x > 0.04 && p.x < 0.96);
}
/** Il suo posto, perché i Germogli a passeggio non gli si mettano davanti. */
export const postoOspite = () => { const k = o()?.qui?.k; return k ? dove(k) : null; };
export function ospiteNelPrato() {
  const s = o(), k = s?.qui?.k ?? null, luce = document.body.dataset.ora;
  if (!k) { el?.remove(); el = null; chiave = ''; visto = null; return; }
  if (!el) { el = document.createElement('button'); el.className = 'passante'; el.onclick = () => saluta(); $('prato').append(el); }
  const p = dove(k), nuova = [k, luce].join();
  if (nuova !== chiave) { chiave = nuova; el.innerHTML = `<div>${illuminaSvg(OSPITE[k], luce)}</div><span></span>`; }
  el.querySelector('span').textContent = s.visti[k] ? OSPITI[k].nome : 'Chi sarà?'; el.toggleAttribute('data-nuovo', !s.qui.salutato);
  el.setAttribute('aria-label', `${OSPITI[k].nome}: ${s.qui.salutato ? 'sentilo parlare' : 'salutalo'}`);
  el.style.cssText = `left:${(p.x * 100).toFixed(2)}%;top:${piede(p.y)}px;width:${Math.round(largaCome(p.y))}px;z-index:${s.qui.salutato && !el.querySelector('em') ? Math.round(p.y * 100) + 1 : 190}`; // chi aspetta un saluto o sta parlando non resta nascosto
  if (visto !== `${k}${s.qui.fino}`) { visto = `${k}${s.qui.fino}`; if (!s.qui.salutato) ui.notice(s.visti[k] ? `È passat${donna(k) ? 'a' : 'o'} a trovarti: ${OSPITI[k].uno}` : 'C\'è un ospite nuovo nel giardino: vai a salutarlo'); }
}
function dice(testo) {
  if (!el) return; el.querySelector('em')?.remove(); const b = document.createElement('em'); b.textContent = testo; el.append(b); el.style.zIndex = 190;
  const r = b.getBoundingClientRect(); b.style.marginLeft = `${Math.max(10 - r.left, Math.min(0, innerWidth - 10 - r.right))}px`;
  clearTimeout(el.zitto); el.zitto = setTimeout(() => { b.remove(); ospiteNelPrato(); }, 4200); el.classList.remove('salta'); void el.offsetWidth; el.classList.add('salta');
}
/** Quello che dice adesso: a ogni tocco la frase dopo. */
const parla = (k) => OSPITI[k].dice[frase++ % OSPITI[k].dice.length];
/** Il saluto: vale una volta per visita, poi si chiacchiera soltanto. Restituisce cosa ha portato. */
export async function saluta() {
  const s = o(), k = s?.qui?.k; if (!k) return null;
  if (s.qui.salutato) { dice(parla(k)); return null; }
  if (!ui.ready()) { ui.enter(); return null; }
  if (occupato) return null; occupato = true;
  try {
    const r = await ui.api('/api/ospiti', { ospite: k }); nota(...(r.abito ? [523, 659, 784, 1047] : [587, 740]));
    dice(parla(k)); ui.notice(premio(r)); return r;
  } catch (e) { ui.notice(e.message); return null; } finally { occupato = false; }
}
const premio = (r) => `${r.primo ? `${OSPITI[r.ospite].nome}: ora vi conoscete. ` : r.abito ? `${OSPITI[r.ospite].nome}: ora siete amici. In regalo: ${ABITI[r.abito].nome.toLowerCase()}, e ` : ''}${r.dai} gocce di rugiada${r.semi ? ` e un seme: ${CIBI[r.semi].nome.toLowerCase()}` : ''}`;

// ---------- il quaderno ----------
export const ospiteQui = () => o()?.qui ?? null;
export const scena = () => { const q = ospiteQui(); return q ? `<div class="riuniti uno"><div>${accesa(OSPITE[q.k])}<b>${o().visti[q.k] ? OSPITI[q.k].nome : 'Chi sarà?'}</b></div></div>` : ''; };
/** Quando è passato, detto come si parla. */
function quando(at) { const g = new Date(at), oggi = new Date().toDateString() === g.toDateString(), h = g.getHours(); return `${oggi ? 'oggi' : 'ieri'} ${h < 6 ? 'notte' : h < 13 ? 'mattina' : h < 18 ? 'pomeriggio' : 'sera'}`.replace('oggi notte', 'stanotte').replace('oggi mattina', 'stamattina').replace('oggi sera', 'stasera').replace('oggi pomeriggio', 'questo pomeriggio'); }
export function quaderno() {
  const s = o(), q = s.qui, noti = Object.keys(s.visti).length, tutti = Object.keys(OSPITI);
  const ospite = q ? `<h3>${s.visti[q.k] ? OSPITI[q.k].nome : 'Un ospite mai visto'}</h3><p>${q.salutato ? `Resta fino alle ${ora(q.fino)}.` : `Resta fino alle ${ora(q.fino)}: salutal${donna(q.k) ? 'a' : 'o'} prima che vada.`}</p><div class="riga"><button class="si" data-saluta>${q.salutato ? 'Fai due chiacchiere' : 'Saluta'}</button><button data-guarda>Dov'è nel giardino</button></div>` : '';
  const tracce = s.tracce.length ? `<div class="didascalia"><b>Impronte sul sentiero</b><p>${s.tracce.map((x) => `${quando(x.at)}: ${s.visti[x.k] ? OSPITI[x.k].uno : 'qualcuno che non conosci ancora'}`).map((x) => x[0].toUpperCase() + x.slice(1)).join('<br>')}</p></div>` : '';
  const ordine = [...tutti.filter((k) => s.visti[k]).sort((a, b) => s.visti[b].n - s.visti[a].n), ...tutti.filter((k) => !s.visti[k])];
  return `${ospite}<h3>Il quaderno degli ospiti</h3><p>${noti} su ${tutti.length}. ${q ? '' : 'Adesso non c\'è nessuno. '}Vengono da soli, se nel prato trovano quello che gli piace. Alla terza visita siete amici, e gli amici portano un regalo.</p>${tracce}
    <div class="griglia larghe">${ordine.map((k) => {
    const v = s.visti[k], x = OSPITI[k], g = regaloDi(k), amico = v?.n >= AMICO;
    return `<div class="scheda-ospite${v ? '' : ' ignoto'}">${v ? accesa(OSPITE[k]) : OSPITE[k]}<div><b>${v ? x.nome : '?????'}</b>${v ? `<small>${v.n === 1 ? 'Una visita' : `${v.n} visite`}${amico ? '' : `, ${AMICO - v.n === 1 ? 'ne manca una' : `ne mancano ${AMICO - v.n}`} per essere amici`}</small>` : ''}<p>${x.indizio}</p></div>${amico ? `<i title="${ABITI[g].nome}">${accesa(abitoSolo(g))}</i>` : ''}</div>`;
  }).join('')}</div>`;
}
export function vaiDaOspite() { const q = ospiteQui(); if (q) guarda(dove(q.k).x * largo()); }
/** hooks: { state, api, ready, enter, notice } */
export function setupOspiti(hooks) { ui = hooks; addEventListener('resize', () => setTimeout(ospiteNelPrato, 300)); }
