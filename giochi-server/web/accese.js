// I disegni piccoli che si ripetono (verdure, tazze, bustine): si illuminano una volta sola.
// Le sfumature stanno tutte in un foglio invisibile sempre presente: se vivessero dentro un pannello chiuso, le copie altrove resterebbero senza colore.
import { illuminaSvg } from '/comune/luce.js';

const fatti = new Map(); let foglio;
export function accesa(svg) {
  let out = fatti.get(svg); if (out) return out;
  if (!foglio) { document.body.insertAdjacentHTML('beforeend', '<svg id="tinte" aria-hidden="true" width="0" height="0" style="position:absolute"><defs></defs></svg>'); foglio = document.querySelector('#tinte defs'); }
  const [, prima, defs, dopo] = /^([\s\S]*?)<defs>([\s\S]*?)<\/defs>([\s\S]*)$/.exec(illuminaSvg(svg));
  foglio.insertAdjacentHTML('beforeend', defs); out = prima + dopo; fatti.set(svg, out); return out;
}
