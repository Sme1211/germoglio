// Il tempo nel giardino, in due piani: nuvole e fulmini dietro le montagne; pioggia, neve, foglie, nebbia e arcobaleno davanti a tutto.
// I disegni stanno in meteo-disegni.js e si dipingono una volta; qui si mettono al loro posto e li muove il CSS.
import { arcobaleno, bagliore, banco, cristallo, falda, foglia, folata, fulmine, gocciolone, petalo, schizzo, STRATI } from '/meteo-disegni.js';
import { nuvola, stagione } from '/paesaggio.js';

/** Tutto comincia su un terzo di secondo: i pezzi si muovono negli stessi istanti, e lo schermo si ricompone meno volte. */
const terzi = (s) => (Math.round(s * 3) / 3).toFixed(4);
const giro = (n, fa) => Array.from({ length: n }, (_, i) => fa(i, (i * 61.803) % 100, terzi((i * 0.37) % 9)));
const stile = (el, s) => { el.style.cssText += `;${s}`; return el; };
const vuoto = (classe) => { const b = document.createElement('b'); b.className = classe; return b; };
const cadono = (n, fa) => giro(n, (i, x, d) => stile(fa(i), `left:${x}%;animation-delay:-${terzi(d * 1.19)}s`));
/** Ognuno riceve { w, h, ora, anno, fitto } e restituisce i suoi pezzi. fitto: 1 sullo schermo intero, meno in una scena piccola. */
const bagnato = (k, tempo) => [...STRATI[tempo].map((_, i) => falda(tempo, i, k.w, k.h)), ...giro(Math.round((tempo === 'pioggia' ? 7 : 11) * k.fitto), (i, x) => stile(gocciolone(i), `left:${x}%;animation-delay:-${(i * 5 % 21 / 15).toFixed(4)}s`)), ...giro(Math.round((tempo === 'pioggia' ? 22 : 32) * k.fitto), (i, x, d) => stile(schizzo(i), `left:${x}%;top:${62 + ((i * 23) % 35)}%;--g:${(0.6 + ((i * 23) % 35) / 60).toFixed(2)};animation-delay:-${d}s`))];
const DAVANTI = {
  pioggia: (k) => bagnato(k, 'pioggia'),
  temporale: (k) => [...bagnato(k, 'temporale'), vuoto('lampo uno'), vuoto('lampo due')],
  neve: (k) => [...STRATI.neve.map((_, i) => falda('neve', i, k.w, k.h)), ...cadono(Math.round(10 * k.fitto), (i) => cristallo(i, 13 + ((i * 7) % 12)))],
  vento: (k) => [...giro(Math.round(5 * k.fitto) + 1, (i) => stile(folata(i, k.ora), `top:${6 + ((i * 29) % 70)}%;left:${((i * 37) % 80) - 10}%;animation-delay:-${terzi(i * 1.13)}s`)), ...giro(Math.round(11 * k.fitto) + 1, (i, x, d) => stile(foglia(k.anno, i, 17 + ((i * 5) % 11), 'foglia-vento'), `top:${10 + ((i * 17) % 66)}%;animation-delay:-${d}s`))],
  nebbia: (k) => [vuoto('foschia'), ...giro(4, (i) => stile(banco(i, k.ora), `top:${24 + i * 17}%;animation-delay:-${i * 7}s;--verso:${i % 2 ? -1 : 1}`))],
  foglie: (k) => cadono(Math.round(18 * k.fitto), (i) => foglia('autunno', i, 17 + ((i * 5) % 10), 'foglia-secca')),
  petali: (k) => cadono(Math.round(22 * k.fitto), (i) => petalo(i, 10 + ((i * 3) % 7))),
  arcobaleno: () => [arcobaleno()], // davanti ai monti, che arrivano più in alto di lui, e svanito prima del prato
  lucciole: (k) => giro(Math.round(18 * k.fitto), (i, x, d) => stile(vuoto('lucciola'), `left:${x}%;top:${50 + ((i * 29) % 40)}%;animation-delay:-${d}s`)),
};
const DIETRO = {
  stelle: () => giro(4, (i, x) => stile(vuoto('cadente'), `left:${20 + x * 0.7}%;top:${4 + i * 7}%;animation-delay:${i * 3.1}s`)),
  temporale: () => [['uno', 24], ['due', 66]].flatMap(([quale, x], i) => [bagliore(), fulmine(i + 1)].map((t) => { t.classList.add(quale); return stile(t, `left:${x}%`); })),
};
/** Quante nuvole, e quanto grandi. Col sereno restano due veli in alto. */
const NUVOLE = { nuvole: [6, 1.1], pioggia: [8, 1.7], temporale: [9, 1.9], neve: [6, 1.6], vento: [4, 1], nebbia: [2, 1.5] };

/** Quello che cade o vola davanti a una scena. Si rifà solo se cambia qualcosa, misure comprese. */
export function precipita(box, w, ora, fitto = 1) {
  const [W, H] = [box.clientWidth, box.clientHeight], key = W && H && (DAVANTI[w?.condition] || DAVANTI[w?.wonder]) ? [w.condition, w.wonder, ora, W, H].join() : ''; if (box.dataset.chi === key) return; box.dataset.chi = key;
  const k = { w: W, h: H, ora, anno: stagione(new Date()), fitto }; box.replaceChildren(...(key ? [...(DAVANTI[w.condition]?.(k) ?? []), ...(DAVANTI[w.wonder]?.(k) ?? [])] : []));
}
let shown = null;
/** come: { ora, tempo, afa } per i colori delle nuvole. */
export function showWeather(w, dietro, davanti, come) {
  precipita(davanti, w, come.ora);
  const key = [w?.condition, w?.wonder, w?.hot, come.ora].join();
  if (key === shown) return;
  shown = key;
  document.body.dataset.meteo = w?.condition ?? '';
  document.body.classList.toggle('afa', Boolean(w?.hot));
  dietro.replaceChildren(...(DIETRO[w?.wonder]?.() ?? []));
  const [n, grande] = NUVOLE[w?.condition] ?? [3, 1.2], velo = !NUVOLE[w?.condition];
  // Una nuvola che si muove fa ridisegnare tutto quello che le sta davanti: avanza di mezzo punto dello schermo per volta, così l'occhio la vede scivolare.
  for (let i = 0; i < n; i++) {
    const c = nuvola(come, i, { velo }), dura = 420 + ((i * 47) % 200);
    c.style.cssText = `top:${velo ? 6 + i * 9 : 1 + ((i * 13) % 24)}%;width:${Math.round((260 + ((i * 83) % 220)) * grande)}px;animation-duration:${dura}s;animation-timing-function:steps(${Math.round((innerWidth + 1000) * 2 * Math.max(1, devicePixelRatio || 1))});animation-delay:-${Math.round(dura * ((i * 0.618 + 0.2) % 1))}s`;
    dietro.append(c);
  }
  dietro.append(...(DIETRO[w?.condition]?.() ?? []));
}
