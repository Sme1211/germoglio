// I disegni degli accessori del guardaroba. Colori loro, uguali per tutti: è lo stesso oggetto che passa da uno all'altro.
// Solo forme semplici, come nel resto del corpo: l'orologio deve saperle leggere.
import { f, circle, ellipse, line, shape, at, leaf, petals, star } from './brush.js';
import { postoDi } from './guardaroba.js';

const LEGNO = '#8a5f3c', VERDE = { leaf: '#6f9a4e', leafDark: '#4f7538' };
const bordo = (c, w = 2.6) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round"`;
const giro = (n, d) => Array.from({ length: n }, (_, i) => d(i, (i / (n - 1)) * 2 - 1)).join('');

/** In testa: 0,0 è l'orlo davanti, la testa va da -30 a 30, in alto è meno. */
const TESTA = {
  paglia: () => ellipse(0, -2, 49, 11, '#d9b566') + ellipse(0, -4, 46, 8.6, '#ecd08c') + shape('M-26 -5C-28 -35 28 -35 26 -5Q0 4 -26 -5Z', '#ecd08c')
    + line('M-22 -20Q0 -14 22 -20M-17 -27Q0 -22 17 -27', '#cda654', 1.8) + line('M-26 -8Q0 2 26 -8', '#c9574a', 6.4) + line('M-43 -3Q-35 -9 -28 -10M43 -3Q35 -9 28 -10', '#cda654', 1.8),
  marinaio: () => shape('M-35 -13C-40 -35 40 -35 35 -13Q0 -5 -35 -13Z', '#f6f2e6') + line('M-30 -21Q-12 -29 4 -28', '#ffffff', 3) + line('M-30 -5Q0 4 30 -5', '#2f4a74', 10.5) + line('M-27 -7.4Q0 1.4 27 -7.4', '#e8b64c', 1.8)
    + shape('M27 -4L39 13L31 13L23 1Z', '#2f4a74') + circle(0, -20, 4.6, '#c9574a'),
  mago: () => shape('M-27 -2C-19 -24 -14 -46 11 -66C9 -50 18 -26 27 -2Q0 7 -27 -2Z', '#5a55a3') + shape('M11 -66C22 -66 27 -56 22 -49C18 -55 14 -56 9 -54Z', '#5a55a3') + ellipse(0, 0, 46, 9.4, '#45418a') + ellipse(0, -2.6, 38, 6, '#5a55a3')
    + line('M-26 -6Q0 3 26 -6', '#e8b64c', 5) + star(-6, -22, 5, '#ffe6a3') + star(9, -36, 3.6, '#ffe6a3') + star(12, -16, 3, '#ffe6a3') + circle(22, -48, 3.4, '#e8b64c'),
  fiori: () => line('M-32 -1Q0 -12 32 -1', VERDE.leafDark, 4.4) + giro(8, (i, p) => leaf(p * 60 + (i % 2 ? 20 : -20), 13, 4.4, VERDE, false, p * 32, -7 + p * p * 7))
    + giro(7, (i, p) => at(p * 31, -8 + p * p * 8, petals(5, i % 3 === 0 ? 11 : 9, 4.4, ['#f2839b', '#fff3d6', '#8fb8f0'][i % 3]) + circle(0, 0, 3.4, '#f7b538'), i * 23)),
  funghetto: () => shape('M-46 -2C-46 -50 46 -50 46 -2Q0 12 -46 -2Z', '#c94f3f') + line('M-43 -1Q0 11 43 -1', '#f0e2c6', 5) + ellipse(-22, -20, 7.4, 5.6, '#fbf3e2') + ellipse(4, -30, 9, 6, '#fbf3e2') + ellipse(27, -16, 6.4, 5, '#fbf3e2') + ellipse(-3, -11, 5, 3.4, '#fbf3e2') + ellipse(-35, -8, 3.6, 3, '#fbf3e2'),
  aviatore: () => shape('M-33 3C-37 -38 37 -38 33 3Q0 -8 -33 3Z', '#9a6440') + [-1, 1].map((d) => shape(`M${d * 33} -4C${d * 38} 10 ${d * 37} 20 ${d * 31} 25C${d * 26} 20 ${d * 25} 8 ${d * 25} -5Z`, '#855234') + circle(d * 31, 19, 2.4, '#e8b64c')).join('')
    + line('M0 -28V-16', '#7a4a2e', 2) + line('M-33 -9Q0 -20 33 -9', '#5b3b26', 5) + [-1, 1].map((d) => circle(d * 12.4, -15, 10.4, '#d9a441') + circle(d * 12.4, -15, 7.4, '#a9d6e4') + line(`M${d * 12.4 - 3.4} -17.4L${d * 12.4 + 0.6} -13`, '#f3fbff', 2)).join(''),
  nido: () => ellipse(-11, -17, 8, 9.6, '#a9d2dd') + ellipse(6, -19, 8, 9.6, '#bfe0e6') + circle(4, -22, 1.4, '#7f9da6') + circle(-13, -19, 1.4, '#7f9da6') + shape('M-36 -15Q0 -6 36 -15C36 6 -36 6 -36 -15Z', '#8f6840')
    + line('M-36 -14Q0 -3 36 -14M-33 -7Q0 4 33 -7M-24 0Q0 5 24 0', '#b98d5a', 3.2) + line('M-28 -11L-39 -19M30 -11L41 -17M-20 -4L-6 -9M12 -2L26 -9M-34 -10L-22 -2M36 -9L24 0', '#6d4c2c', 2.4) + leaf(64, 12, 4, VERDE, false, 30, -14),
  ninfea: () => shape('M-44 -3C-38 -19 38 -19 44 -3C36 9 10 8 5 -3L-5 8C-26 9 -40 5 -44 -3Z', '#5f9a56') + line('M0 -6L-28 -9M0 -6L26 -10M0 -6L-24 3M0 -6L28 2', '#47793f', 1.8) + at(-10, -14, [-64, -32, 0, 32, 64].map((a, i) => leaf(a, 22 - Math.abs(i - 2) * 2, 6.4, { leaf: i % 2 ? '#f6b6c8' : '#f08fab' }, false, 0, 4)).join('') + circle(0, 0, 4, '#f7c948')),
  elmetto: () => shape('M-32 -3C-34 -39 34 -39 32 -3Q0 5 -32 -3Z', '#e9b53f') + shape('M-6 -30Q0 -33 6 -30L7 -3H-7Z', '#f6cc66') + line('M-37 -3Q0 7 37 -3', '#cf9630', 6.4) + circle(0, -14, 14, '#fff2bd', 'opacity=".35"') + circle(0, -14, 9, '#5d6670') + circle(0, -14, 6.4, '#fff2bd'),
  ghianda: () => shape('M-36 0C-41 -34 41 -34 36 0Q0 12 -36 0Z', '#94683e') + line('M-33 -10Q0 0 33 -10M-27 -18Q0 -10 27 -18M-22 2L-9 -24M-5 5L3 -25M13 4L14 -24M-34 -5L-22 -20M28 1L25 -17', '#704b29', 2) + line('M1 -25Q-1 -34 6 -40', '#704b29', 6),
  corna: () => line('M-31 0Q0 -17 31 0', '#5f8f4a', 5.4) + [-1, 1].map((d) => line(`M${d * 15} -9C${d * 15} -22 ${d * 27} -26 ${d * 26} -44M${d * 19} -22Q${d * 10} -28 ${d * 11} -38M${d * 25} -31Q${d * 36} -33 ${d * 38} -42`, LEGNO, 5) + leaf(d * 74, 11, 4, VERDE, false, d * 18, -10)).join('') + [-1, 0, 1].map((p) => circle(p * 5, -9 + Math.abs(p), 3.4, '#d2553f')).join(''),
};
/** Al collo: gli stessi numeri della sciarpa. w: mezza larghezza, y: dove passa, s: grandezza. */
const COLLO = {
  quadretti: (w, y, s) => shape(`M${f(-w)} ${f(y - 11 * s)}Q0 ${f(y + 17 * s)} ${f(w)} ${f(y - 11 * s)}L${f(w * .86)} ${f(y - 2 * s)}Q${f(w * .3)} ${f(y + 20 * s)} 0 ${f(y + 35 * s)}Q${f(-w * .3)} ${f(y + 20 * s)} ${f(-w * .86)} ${f(y - 2 * s)}Z`, '#d2473d', bordo('#d2473d'))
    + line(`M${f(-w * .5)} ${f(y + 4 * s)}L${f(w * .16)} ${f(y + 27 * s)}M${f(-w * .1)} ${f(y + 5 * s)}L${f(w * .34)} ${f(y + 19 * s)}M${f(w * .5)} ${f(y + 4 * s)}L${f(-w * .16)} ${f(y + 27 * s)}M${f(w * .1)} ${f(y + 5 * s)}L${f(-w * .34)} ${f(y + 19 * s)}`, '#f7e9da', 2.4 * s),
  conchiglie: (w, y, s) => line(`M${f(-w)} ${f(y - 9 * s)}Q0 ${f(y + 22 * s)} ${f(w)} ${f(y - 9 * s)}`, '#c9a978', 2.4 * s) + giro(7, (i, p) => at(p * w * .86, y - 6 * s + (1 - p * p) * 13 * s, shape('M0 -5C-9 -4 -9 6 -6 8Q0 11 6 8C9 6 9 -4 0 -5Z', ['#f6d9c4', '#f0a98f', '#fbf1e2'][i % 3]) + line('M0 -3V8M-3 -2L-4.6 7M3 -2L4.6 7', '#c98d72', 1.3), -p * 26, s * (i === 3 ? 1.25 : .95))),
  campanella: (w, y, s) => line(`M${f(-w)} ${f(y - 9 * s)}Q0 ${f(y + 21 * s)} ${f(w)} ${f(y - 9 * s)}`, '#b8433c', 7 * s) + at(0, y + 15 * s, line('M-4 -6A4.4 4.4 0 0 1 4 -6', '#b8862c', 2.6) + shape('M-13 13C-9 8 -11 -6 0 -6C11 -6 9 8 13 13Q0 18 -13 13Z', '#ebbd4c', bordo('#ebbd4c', 1.6)) + line('M-11 11Q0 15 11 11', '#b8862c', 2) + line('M-5 -1Q-7 3 -7 7', '#fff0bf', 2.2) + circle(0, 17, 3.4, '#8f6420'), 0, s),
  foglie: (w, y, s) => line(`M${f(-w)} ${f(y - 9 * s)}Q0 ${f(y + 20 * s)} ${f(w)} ${f(y - 9 * s)}`, LEGNO, 3 * s) + giro(9, (i, p) => at(p * w * .92, y - 7 * s + (1 - p * p) * 13 * s, leaf(180 - p * 40 + (i % 2 ? 26 : -26), 17, 6.4, { leaf: ['#d9713a', '#e0a63c', '#b5472f', '#c98b35'][i % 4], leafDark: '#7f3a20' }), 0, s)) + circle(-w * .3, y + 10 * s, 3.2 * s, '#a63b34') + circle(w * .34, y + 9 * s, 3.2 * s, '#a63b34'),
};
/** In mano: 0,0 è la mano. */
const MANO = {
  palloncino: () => line('M0 8Q-7 -14 3 -32T6 -52', '#e9e2cf', 2) + shape('M6 -54L1 -47H11Z', '#c8463a') + ellipse(6, -76, 19, 23, '#e2604f') + line('M-4 -86Q-1 -93 5 -94', '#ffd0c4', 4),
  lanternina: () => line('M0 12V-34Q0 -42 9 -42', LEGNO, 5) + circle(12, -21, 24, '#ffd166', 'opacity=".22"') + line('M6 -34A6 6 0 0 1 18 -34M12 -42V-39', '#5d6670', 2.6) + shape('M3 -34H21L23 -9H1Z', '#ffe39a', bordo('#5d6670', 3.4)) + ellipse(12, -19, 3.6, 6.4, '#ff9b42') + line('M12 -34V-28', '#5d6670', 2),
  aquilone: () => line('M0 4Q20 -20 21 -48', '#e9e2cf', 2) + at(24, -70, shape('M0 -26L18 -3L0 25L-18 -3Z', '#4f8fc9', bordo('#4f8fc9')) + shape('M0 -26L18 -3H0ZM0 25L-18 -3H0Z', '#f2b441') + line('M0 -26V25M-18 -3H18', '#2f5f8c', 1.8) + line('M0 25Q-9 33 -2 39T-6 53', '#e9e2cf', 2) + [[-6, 32], [-1, 42], [-7, 52]].map(([x, y], i) => shape(`M${x} ${y}L${x - 7} ${y - 4}V${y + 4}ZM${x} ${y}L${x + 7} ${y - 4}V${y + 4}Z`, i % 2 ? '#f2b441' : '#d2553f')).join(''), 14),
};
/** Sulla schiena, dietro il corpo: w e h sono le misure del corpo; il collo sta a y. Restituisce [dietro, davanti]. */
const SCHIENA = {
  mantello: (w, h, y, n) => [shape(`M${f(-n * .8)} ${f(y - 14)}C${f(-w - 8)} ${f(y)} ${f(-w - 20)} ${f(h * .86)} ${f(-w - 17)} ${f(h * 1.02)}Q${f(-w * .5)} ${f(h * 1.07)} 0 ${f(h * 1.02)}T${f(w + 17)} ${f(h * 1.02)}C${f(w + 20)} ${f(h * .86)} ${f(w + 8)} ${f(y)} ${f(n * .8)} ${f(y - 14)}Z`, '#a63a52', bordo('#a63a52', 4)) + line(`M${f(-w - 8)} ${f(h * .74)}Q${f(-w - 11)} ${f(h * .9)} ${f(-w - 9)} ${f(h)}M${f(w + 8)} ${f(h * .74)}Q${f(w + 11)} ${f(h * .9)} ${f(w + 9)} ${f(h)}`, '#7c2439', 3),
    line(`M${f(-n)} ${f(y - 8)}Q0 ${f(y + 16)} ${f(n)} ${f(y - 8)}`, '#a63a52', 7) + circle(0, y + 4, 5.6, '#e8b64c') + circle(0, y + 4, 2.6, '#fff0bf')],
  ali: (w, h) => [[-1, 1].map((d) => at(d * w * .72, h * .5, `<g transform="scale(${d} 1)">${shape('M0 6C6 -34 34 -50 46 -36C56 -22 34 2 0 8Z', '#e8943c', bordo('#6b3f2a', 3.4))}${shape('M0 8C26 6 42 18 34 32C26 44 6 30 0 10Z', '#f2bd55', bordo('#6b3f2a', 3.4))}${line('M4 2Q18 -20 36 -32M4 6Q22 -6 40 -20M4 12Q18 16 28 28', '#6b3f2a', 2)}${circle(34, -29, 4, '#fff3d6')}${circle(41, -20, 3, '#fff3d6')}${circle(27, 27, 3.4, '#fff3d6')}</g>`)).join(''), ''],
  guscio: (w, h, y, n) => [ellipse(0, h * .6, w + 17, h * .45, '#5e7a3c') + ellipse(0, h * .58, w + 12, h * .4, '#84a352') + [-1, 1].map((d) => line(`M${f(d * (w - 4))} ${f(h * .34)}L${f(d * (w + 13))} ${f(h * .5)}M${f(d * (w - 2))} ${f(h * .6)}H${f(d * (w + 15))}M${f(d * (w - 4))} ${f(h * .84)}L${f(d * (w + 12))} ${f(h * .72)}`, '#5e7a3c', 3)).join(''),
    [-1, 1].map((d) => line(`M${f(d * n * .82)} ${f(y - 9)}Q${f(d * n * .56)} ${f(y + 8)} ${f(d * n * .74)} ${f(y + 24)}`, '#8a5f3c', 5)).join('')],
};
/** Sul viso: misure degli occhi. largo: mezza larghezza del corpo a quell'altezza. */
const VISO = {
  tondi: (gap, r) => { const R = r * 1.7; return line(`M${f(-gap - R)} -1L${f(-gap - R - 6)} -4M${f(gap + R)} -1L${f(gap + R + 6)} -4M${f(-gap + R)} -2Q0 -7 ${f(gap - R)} -2`, '#7c4f2e', 3) + [-1, 1].map((d) => `<circle cx="${f(d * gap)}" cy="0" r="${f(R)}" fill="#dff1f7" fill-opacity=".28" stroke="#7c4f2e" stroke-width="3.2"/>` + line(`M${f(d * gap - R * .5)} ${f(-R * .45)}L${f(d * gap - R * .2)} ${f(-R * .72)}`, '#ffffff', 2)).join(''); },
  baffi: (gap, r, s) => at(0, r + 3.6, shape('M0 -1C-5 -7 -16 -6 -20 0C-23 4 -28 3 -29 -2C-32 7 -24 13 -15 10C-8 8 -3 5 0 3C3 5 8 8 15 10C24 13 32 7 29 -2C28 3 23 4 20 0C16 -6 5 -7 0 -1Z', '#5b3b26'), 0, s),
  mascherina: (gap, r, s, largo) => {
    const x = Math.min(gap + r * 2.9, largo * 1.04), R = r * 1.26, buco = (c) => `M${f(c - R)} 0A${f(R)} ${f(R)} 0 1 0 ${f(c + R)} 0A${f(R)} ${f(R)} 0 1 0 ${f(c - R)} 0Z`;
    return `<path fill-rule="evenodd" fill="#d2743a" d="M${f(-x)} ${f(-r * 1.2)}L${f(-x * .92)} ${f(-r * 4)}L${f(-gap * .55)} ${f(-r * 2.3)}Q0 ${f(-r * 1.9)} ${f(gap * .55)} ${f(-r * 2.3)}L${f(x * .92)} ${f(-r * 4)}L${f(x)} ${f(-r * 1.2)}Q${f(x)} ${f(r * 1.3)} ${f(gap)} ${f(r * 1.95)}Q${f(gap * .3)} ${f(r * 1.7)} 0 ${f(r * .7)}Q${f(-gap * .3)} ${f(r * 1.7)} ${f(-gap)} ${f(r * 1.95)}Q${f(-x)} ${f(r * 1.3)} ${f(-x)} ${f(-r * 1.5)}Z${buco(-gap)}${buco(gap)}"/>` + [-1, 1].map((d) => shape(`M${f(d * x * .84)} ${f(-r * 3.1)}L${f(d * x * .86)} ${f(-r * 1.9)}L${f(d * gap * .92)} ${f(-r * 2.3)}Z`, '#5a3426') + line(`M${f(d * (gap + R * .9))} ${f(R * 1.05)}Q${f(d * gap)} ${f(R * 1.75)} ${f(d * (gap - R * .8))} ${f(R * 1.05)}`, '#fbf1e2', 2.6)).join('');
  },
};

/**
 * Come si veste: { dietro, sopra, tiene }, in coordinate del corpo; tiene va dove sta la mano. m sono le misure di quel corpo:
 * { testa: [y, mezza larghezza], viso: [y, gap, raggio, scala, mezza larghezza], collo: [mezza larghezza, y, scala], corpo: [w, h] }.
 */
export function abito(k, m) {
  const posto = postoDi(k), [ny, nr] = m.testa, [w, h] = m.corpo;
  if (posto === 'testa') return { sopra: at(0, ny, TESTA[k](), 0, nr / 30) };
  if (posto === 'viso') { const [y, gap, r, s, largo] = m.viso; return { sopra: at(0, y, VISO[k](gap, r, s, largo)) }; }
  if (posto === 'collo') return { sopra: COLLO[k](...m.collo) };
  if (posto === 'mano') return { tiene: MANO[k]() };
  if (posto === 'schiena') { const [dietro, sopra] = SCHIENA[k](w, h, m.collo[1], m.collo[0]); return { dietro, sopra }; }
  return {};
}
/** L'accessorio da solo, per il guardaroba e per gli zaini. */
const SOLI = { testa: (k) => at(50, 66, TESTA[k](), 0, .86), collo: (k) => at(50, 42, COLLO[k](38, 0, 1.3)), mano: (k) => at(k === 'palloncino' ? 46 : 40, 82, MANO[k](), 0, .82), viso: (k) => at(50, 50, VISO[k](21, 9, 1.35, 44)), schiena: (k) => (k === 'ali' ? at(50, 28, SCHIENA.ali(3, 50)[0], 0, .92) : at(50, 14, SCHIENA[k](26, 72, 24, 20).join(''), 0, .96)) };
export const abitoSolo = (k) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${SOLI[postoDi(k)](k)}</svg>`;
