// I mattoncini degli addobbi: forme, lucine, fiocchi, pacchi e corde appese. Li usano tutte le feste.
import { asse, dado, erba, ombra } from './materia.js';
import { mescola } from '/comune/luce.js';

export const n = (v) => Math.round(v * 10) / 10, giro = (q, fn) => Array.from({ length: q }, (_, i) => fn(i)).join('');
export const S = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
export const P = (d, c, x = '') => `<path fill="${c}" d="${d}" ${x}/>`, L = (d, c, w, x = '') => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}" ${x}/>`, C = (x, y, r, c, o = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" ${o}/>`, E = (x, y, a, b, c, o = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="${c}" ${o}/>`;
export const metti = (x, y, body, a = 0, s = 1) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${s})">${body}</g>`;
/** Un alone morbido senza sfumature: cerchi sempre più piccoli. */
export const alone = (x, y, r, c, forza = 0.07) => giro(7, (i) => C(x, y, r * (1 - i * 0.13), c, `opacity="${forza}"`));
/** Una lucina: accesa a turno con le altre (classe lucina, quattro tempi). */
export const lucina = (x, y, r, c, i) => `<g class="lucina t${i % 4}">${alone(x, y, r * 4.2, c, 0.06)}${P(`M${n(x - r * 0.6)} ${n(y - r * 1.5)}H${n(x + r * 0.6)}V${n(y - r * 0.6)}H${n(x - r * 0.6)}Z`, '#2f3a33')}${E(x, y + r * 0.2, r * 0.82, r * 1.15, c)}${E(x - r * 0.26, y - r * 0.15, r * 0.24, r * 0.42, '#ffffff', 'opacity=".8"')}</g>`;
export const stella = (x, y, r, c) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.46 : r; d += `${i ? 'L' : 'M'}${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`; } return P(`${d}Z`, c, `stroke="${c}" stroke-width="${n(r * 0.16)}" stroke-linejoin="round"`); };
export const pallina = (x, y, r, c) => P(`M${n(x - r * 0.28)} ${n(y - r * 1.25)}H${n(x + r * 0.28)}V${n(y - r * 0.85)}H${n(x - r * 0.28)}Z`, '#d9a63a') + C(x, y, r, c) + E(x - r * 0.36, y - r * 0.38, r * 0.24, r * 0.17, '#ffffff', 'opacity=".8"') + L(`M${n(x - r * 0.75)} ${n(y + r * 0.45)}Q${n(x)} ${n(y + r * 1.05)} ${n(x + r * 0.78)} ${n(y + r * 0.35)}`, mescola(c, '#ffffff', 0.45), n(r * 0.1), 'opacity=".7"');
export const fiocco = (x, y, s, c, a = 0) => { const d = mescola(c, '#2a0a14', 0.35); return metti(x, y, P('M0 0C-8 -13 -24 -14 -23 -3C-22 8 -8 7 0 0Z', c) + P('M0 0C8 -13 24 -14 23 -3C22 8 8 7 0 0Z', c) + P('M-2 1L-13 18L-7 16L1 3Z', d) + P('M2 1L13 18L7 16L-1 3Z', d) + L('M-6 -2Q-13 -7 -18 -4M6 -2Q13 -7 18 -4', d, 1.6, 'opacity=".6"') + E(0, 0, 4.6, 5, d), a, s); };
/** Un pacco: x al centro, y alla base. */
export const pacco = (x, y, w, h, c, nastro, segni = 0) => { const s = mescola(c, '#1a0a14', 0.28), b = h * 0.2, r = dado(Math.round(w * 7 + h)); return P(`M${n(x - w * 0.46)} ${n(y - h + b)}H${n(x + w * 0.46)}V${n(y)}H${n(x - w * 0.46)}Z`, c) + giro(segni, () => C(x + (r() - 0.5) * w * 0.8, y - r() * (h - b) * 0.86 - h * 0.06, w * 0.025, mescola(c, '#ffffff', 0.6))) + P(`M${n(x + w * 0.24)} ${n(y - h + b)}H${n(x + w * 0.46)}V${n(y)}H${n(x + w * 0.3)}Z`, s, 'opacity=".45"') + P(`M${n(x - w * 0.46)} ${n(y - h + b)}H${n(x + w * 0.46)}V${n(y - h + b * 1.5)}H${n(x - w * 0.46)}Z`, '#1a0a14', 'opacity=".25"') + P(`M${n(x - w * 0.5)} ${n(y - h)}H${n(x + w * 0.5)}V${n(y - h + b)}H${n(x - w * 0.5)}Z`, mescola(c, '#ffffff', 0.14)) + P(`M${n(x - w * 0.08)} ${n(y - h)}H${n(x + w * 0.08)}V${n(y)}H${n(x - w * 0.08)}Z`, nastro) + L(`M${n(x - w * 0.055)} ${n(y - h + 1)}V${n(y - 1)}`, '#ffffff', 0.9, 'opacity=".5"') + fiocco(x, y - h, w / 46, nastro); };
export const fiamma = (x, y, s = 1) => `<g class="fiammella">${metti(x, y, alone(0, -9, 26, '#ffcf7a', 0.06) + P('M0 2C-8 -3 -6 -11 0 -21C6 -11 8 -3 0 2Z', '#ff9c3d') + P('M0 1C-4 -3 -3 -8 0 -13C3 -8 4 -3 0 1Z', '#fff0a8'), 0, s)}</g>`;

/** Una corda appesa fra pali, con quello che ci si vuole attaccare. cosa(x, y, i, giu) disegna un pezzo. */
export function corda(w, h, campate, pezzi, cosa, { c = '#3a4038', palo = '#7f5a3e', sopra = () => '' } = {}) {
  const l = (w - 24) / campate, cala = h * 0.24, y0 = h * 0.1, pal = giro(campate + 1, (i) => ombra(12 + i * l, h - 3, 16, 3) + asse(9 + i * l, y0 - 4, 7, h - y0, { c: palo, seme: i + 3 }) + sopra(12 + i * l, y0 - 4, i));
  const at = (t) => { const k = Math.min(campate - 1, Math.floor(t * campate)), q = t * campate - k; return [12 + (k + q) * l, y0 + 4 * cala * q * (1 - q)]; };
  let d = `M12 ${n(y0)}`; for (let i = 0; i < campate; i++) d += `Q${n(12 + (i + 0.5) * l)} ${n(y0 + cala * 2)} ${n(12 + (i + 1) * l)} ${n(y0)}`;
  return S(w, h, pal + L(d, c, 1.8) + giro(campate * pezzi, (i) => { const [x, y] = at((Math.floor(i / pezzi) + ((i % pezzi) + 0.5) / pezzi) / campate); return cosa(x, y, i); }) + giro(campate + 1, (i) => erba(4 + i * l, 22 + i * l, h - 1, 6, 10, i + 50)));
}
