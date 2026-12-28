// Il riquadro del torneo, in cima al menu dei giochi. Le regole stanno in comune/torneo.js.
import { drawGermoglio } from '/comune/draw.js';
import { GAMES } from '/comune/games.js';
import { TETTO } from '/comune/torneo.js';
import { COPPA } from '/viaggi-disegni.js';

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const METALLO = { oro: '', argento: ' class="argento"', bronzo: ' class="bronzo"' };
const coppa = (k) => `<i${METALLO[k]}>${COPPA}</i>`;
const facce = {};
const faccia = (r) => (facce[r.nome] ??= drawGermoglio(r.genome, { stage: 3, axes: [], look: 'normale', mood: 'felice', title: '' }));
let aperta = false;
/** icona(chiave): la copertina di un gioco. chi: il Germoglio che gioca. */
export function riquadro(t, icona, chi, art) {
  if (!t) return '';
  const e = t.esito && !t.esito.visto ? t.esito : null, k = e && ['oro', 'argento', 'bronzo'][e.posto - 1];
  const tu = { tu: true, nome: chi.name, punti: t.punti, prove: t.giochi.filter((g) => g.punti).length }, fila = [...t.rivali, tu].sort((a, b) => b.punti - a.punti || (b.tu ? 1 : a.tu ? -1 : 0));
  const resta = t.giorni <= 1 ? 'finisce stanotte' : `finisce fra ${t.giorni} giorni`;
  return `<section class="torneo">${e ? `<div class="esito">${k ? coppa(k) : ''}<div><b>${e.posto}° posto la settimana scorsa</b><p>${k ? `Coppa d${k === 'oro' ? '\'oro' : k === 'argento' ? '\'argento' : 'i bronzo'} e ` : 'Bella partita: '}${e.dai} gocce di rugiada, già tue.</p></div><button class="si" data-torneo="visto">Evviva</button></div>` : ''}
    <div class="riga fra"><h3>Torneo della settimana</h3><span>${resta}</span></div>
    <p class="nota">Tre giochi, conta la tua partita migliore di ognuno: 100 punti è una partita normale, ${TETTO} il massimo.</p>
    <div class="prove">${t.giochi.map((g) => `<button data-gioco="${g.k}">${icona(g.k)}<b>${GAMES.find((x) => x.key === g.k).name}</b><span>${g.punti ? `${g.punti} punti` : 'Da giocare'}</span></button>`).join('')}</div>
    <button class="posto-torneo" data-torneo="lista" aria-expanded="${aperta}"><b>${t.punti ? `${t.posto}° posto` : 'Non sei ancora in classifica'}</b><span>${t.punti ? `${t.punti} punti` : ''}</span><em>${aperta ? 'Chiudi' : 'Classifica'}</em></button>
    ${aperta ? `<ol class="classifica">${fila.map((r, i) => `<li${r.tu ? ' class="tu"' : ''}><b>${i + 1}</b><div>${r.tu ? art(chi) : faccia(r)}</div><span>${r.tu ? `Tu e ${esc(r.nome)}` : esc(r.nome)}<small>${r.prove === 0 ? 'Non ha ancora giocato' : r.prove === 1 ? '1 gioco su 3' : `${r.prove} giochi su 3`}</small></span><em>${r.punti}</em></li>`).join('')}</ol>
      <p class="nota">I vicini sono inventati dal gioco, non sono persone vere. Premi: ${t.premi.map((n, i) => `${i + 1}° posto ${n} gocce e una coppa`).join(', ')}; ${t.chiGioca} gocce a chi ha giocato almeno una volta.${t.giocati ? ` Le tue coppe: ${t.coppe.oro} d'oro, ${t.coppe.argento} d'argento, ${t.coppe.bronzo} di bronzo.` : ''}</p>` : ''}</section>`;
}
export const apriClassifica = () => { aperta = !aperta; };
/** Cosa dire a fine partita. */
export const detto = (t) => `<p class="guadagno coppa">${COPPA}Torneo: ${t.valore} punti${t.migliore ? `, ${t.posto}° posto` : ', il tuo migliore resta'}</p>`;
