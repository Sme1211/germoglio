// I materiali: legno con le venature, coccio, erba, foglie, fiori. Servono a disegnare arredi e luoghi che sembrino cose vere.
// Restano disegni SVG, senza immagini: pesano poco e si illuminano come tutto il resto (comune/luce.js).
import { mescola } from '/comune/luce.js';

const n = (v) => Math.round(v * 10) / 10;
/** Un dado sempre uguale per lo stesso seme: le venature non cambiano a ogni apertura. */
export function dado(seme) {
  let a = (seme * 7919 + 13) | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** L'ombra a terra: la luce la rende sfumata. */
export const ombra = (x, y, rx, ry) => `<ellipse class="ombra" cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="#000000" opacity=".28"/>`;

/** Un'asse di legno. Le venature seguono il lato lungo. punta: quanto sale la punta in cima; chiodi: due per capo. */
export function asse(x, y, w, h, { c = '#a87a50', seme = 1, punta = 0, chiodi = false, fitte = 1 } = {}) {
  const r = dado(seme), piano = w >= h, L = piano ? w : h, T = piano ? h : w, scuro = mescola(c, '#24140a', 0.55), P = (l, t) => (piano ? `${n(x + l)} ${n(y + t)}` : `${n(x + t)} ${n(y + l)}`);
  const corpo = punta ? `M${n(x)} ${n(y)}L${n(x + w / 2)} ${n(y - punta)}L${n(x + w)} ${n(y)}V${n(y + h)}H${n(x)}Z` : `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`, vene = Math.max(2, Math.round((T > 14 ? 5 : T > 6 ? 3 : 2) * fitte));
  let out = `<path fill="${c}" d="${corpo}"/>`;
  for (let i = 0; i < vene; i++) {
    const t = T * ((i + 0.5 + (r() - 0.5) * 0.5) / vene), da = L * r() * 0.22, a = L * (0.78 + r() * 0.22), onda = T * (r() - 0.5) * 0.16;
    out += `<path fill="none" stroke="${scuro}" stroke-width="${n(Math.max(0.4, T * (0.025 + r() * 0.03)))}" stroke-linecap="round" opacity="${n(0.25 + r() * 0.35)}" d="M${P(da, t)}Q${P((da + a) * 0.33, t + onda)} ${P((da + a) / 2, t)}T${P(a, t)}"/>`;
  }
  if (L > T * 4 && r() < 0.55) { const l = L * (0.2 + r() * 0.6), t = T * (0.35 + r() * 0.3), [cx, cy] = piano ? [x + l, y + t] : [x + t, y + l]; for (const [q, o] of [[0.2, 0.35], [0.1, 0.6]]) out += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(T * q * (piano ? 1.7 : 1))}" ry="${n(T * q * (piano ? 1 : 1.7))}" fill="none" stroke="${scuro}" stroke-width="${n(Math.max(0.4, T * 0.035))}" opacity="${o}"/>`; }
  const filo = Math.max(0.5, T * 0.07);
  out += `<path stroke="#fff0cf" stroke-width="${n(filo)}" opacity=".45" d="M${P(0, filo / 2)}L${P(L, filo / 2)}"/><path stroke="${mescola(c, '#120a06', 0.7)}" stroke-width="${n(filo * 1.3)}" opacity=".6" d="M${P(0, T - filo * 0.65)}L${P(L, T - filo * 0.65)}"/>`;
  if (chiodi) for (const l of [T * 0.35, L - T * 0.35]) { const [cx, cy] = piano ? [x + l, y + T / 2] : [x + T / 2, y + l], q = Math.max(0.6, T * 0.075); out += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(q)}" fill="#3b3431" opacity=".9"/><circle cx="${n(cx - q * 0.3)}" cy="${n(cy - q * 0.3)}" r="${n(q * 0.35)}" fill="#d8d0c4" opacity=".9"/>`; }
  return out;
}
/** Una foglia con la nervatura, che parte da x,y e guarda verso gradi (0 è in su). */
export const foglia = (x, y, lunga, gradi, c = '#5f8f4a', larga = 0.34) => { const l = lunga, w = lunga * larga; return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(gradi)})"><path fill="${c}" d="M0 0C${n(-w)} ${n(-l * 0.3)} ${n(-w * 0.8)} ${n(-l * 0.8)} 0 ${n(-l)}C${n(w * 0.8)} ${n(-l * 0.8)} ${n(w)} ${n(-l * 0.3)} 0 0Z"/><path fill="none" stroke="${mescola(c, '#eaf5c8', 0.45)}" stroke-width="${n(Math.max(0.4, l * 0.035))}" opacity=".7" d="M0 0V${n(-l * 0.88)}"/></g>`; };
/** Fili d'erba da x0 a x1: ai piedi delle cose, così stanno nel prato e non sopra. */
export function erba(x0, x1, y, quanti, alta, seme = 3) {
  const r = dado(seme), toni = ['#4d6a34', '#64843f', '#7f9c4e', '#96ad5f'];
  return Array.from({ length: quanti }, () => { const x = x0 + r() * (x1 - x0), h = alta * (0.45 + r() * 0.55), p = (r() - 0.5) * h * 0.7, g = y + (r() - 0.5) * alta * 0.2; return `<path fill="${toni[Math.floor(r() * 4)]}" d="M${n(x - h * 0.05)} ${n(g)}Q${n(x + p * 0.3)} ${n(g - h * 0.6)} ${n(x + p)} ${n(g - h)}Q${n(x + p * 0.45)} ${n(g - h * 0.55)} ${n(x + h * 0.06)} ${n(g)}Z"/>`; }).join('');
}
/** Un fiore a petali. */
export const corolla = (x, y, r, c, cuore = '#d9a441', petali = 6, giro = 0) => `<g transform="translate(${n(x)} ${n(y)})">${Array.from({ length: petali }, (_, i) => `<ellipse cx="0" cy="${n(-r * 0.62)}" rx="${n(r * (petali > 6 ? 0.24 : 0.36))}" ry="${n(r * 0.46)}" fill="${c}" transform="rotate(${n((i * 360) / petali + giro)})"/>`).join('')}<circle cx="0" cy="0" r="${n(r * 0.28)}" fill="${cuore}"/></g>`;
/** Una rosa: tre giri di petali. */
export const rosa = (x, y, r, c) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${mescola(c, '#5a1430', 0.3)}"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${n(x + Math.cos(a / 57.3) * r * 0.5)}" cy="${n(y + Math.sin(a / 57.3) * r * 0.5)}" rx="${n(r * 0.56)}" ry="${n(r * 0.48)}" fill="${c}" transform="rotate(${a} ${n(x + Math.cos(a / 57.3) * r * 0.5)} ${n(y + Math.sin(a / 57.3) * r * 0.5)})"/>`).join('')}<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.42)}" fill="${mescola(c, '#5a1430', 0.22)}"/><path fill="none" stroke="${mescola(c, '#ffffff', 0.35)}" stroke-width="${n(r * 0.14)}" stroke-linecap="round" opacity=".8" d="M${n(x - r * 0.18)} ${n(y + r * 0.08)}a${n(r * 0.2)} ${n(r * 0.2)} 0 1 1 ${n(r * 0.32)} ${n(r * 0.06)}"/>`;
/** Un vaso di coccio, con x al centro e y alla base. */
export function vaso(x, y, w, h, c = '#b5654a') {
  const b = h * 0.24, k = w * 0.36;
  return `<path fill="${c}" d="M${n(x - w * 0.45)} ${n(y - h + b)}H${n(x + w * 0.45)}L${n(x + k)} ${n(y)}Q${n(x)} ${n(y + h * 0.06)} ${n(x - k)} ${n(y)}Z"/><path fill="#2a1410" opacity=".3" d="M${n(x - w * 0.45)} ${n(y - h + b)}H${n(x + w * 0.45)}L${n(x + w * 0.43)} ${n(y - h + b * 1.7)}H${n(x - w * 0.43)}Z"/><path fill="#ffe9d2" opacity=".28" d="M${n(x - w * 0.33)} ${n(y - h + b * 1.8)}L${n(x - w * 0.22)} ${n(y - h + b * 1.8)}L${n(x - w * 0.18)} ${n(y - h * 0.06)}L${n(x - w * 0.27)} ${n(y - h * 0.06)}Z"/><path fill="${mescola(c, '#ffd9b8', 0.16)}" d="M${n(x - w / 2)} ${n(y - h)}H${n(x + w / 2)}V${n(y - h + b)}H${n(x - w / 2)}Z"/><ellipse cx="${n(x)}" cy="${n(y - h)}" rx="${n(w / 2)}" ry="${n(w * 0.09)}" fill="#4a3324"/>`;
}
/** Pietre a corsi sfalsati dentro un riquadro. */
export function pietre(x, y, w, h, file, seme = 5, toni = ['#9aa19a', '#8a918c', '#a8aba0', '#7f8784']) {
  const r = dado(seme), a = h / file; let out = `<path fill="#5c625f" d="M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z"/>`;
  for (let i = 0; i < file; i++) for (let q = x - (i % 2) * a; q < x + w;) { const l = a * (1.5 + r() * 1.1), da = Math.max(x, q), fin = Math.min(x + w, q + l); q += l; if (fin - da > a * 0.3) out += `<rect x="${n(da + a * 0.05)}" y="${n(y + i * a + a * 0.05)}" width="${n(fin - da - a * 0.1)}" height="${n(a * 0.9)}" rx="${n(a * 0.16)}" fill="${toni[Math.floor(r() * toni.length)]}"/>`; }
  return out;
}
/** Un tendone a strisce: il telo in discesa e davanti il bordo a festoni, con le pieghe. */
export function tendone(x, y, w, sale, bordo, strisce, colori = ['#b9563f', '#efe4cd']) {
  const l = w / strisce, su = w * 0.05, ls = (w - su * 2) / strisce; let telo = '', giu = '';
  for (let i = 0; i < strisce; i++) {
    const c = colori[i % 2], a = x + i * l, t = x + su + i * ls, yb = y + sale;
    telo += `<path fill="${c}" d="M${n(t)} ${n(y)}H${n(t + ls)}L${n(a + l)} ${n(yb)}H${n(a)}Z"/><path fill="#1c0f14" opacity=".16" d="M${n(t + ls * 0.78)} ${n(y)}H${n(t + ls)}L${n(a + l)} ${n(yb)}H${n(a + l * 0.8)}Z"/><path fill="#fff6e0" opacity=".16" d="M${n(t + ls * 0.12)} ${n(y)}H${n(t + ls * 0.36)}L${n(a + l * 0.36)} ${n(yb)}H${n(a + l * 0.1)}Z"/>`;
    giu += `<path fill="${mescola(c, '#3a1a1c', 0.12)}" d="M${n(a)} ${n(yb)}H${n(a + l)}V${n(yb + bordo * 0.55)}A${n(l / 2)} ${n(bordo * 0.45)} 0 0 1 ${n(a)} ${n(yb + bordo * 0.55)}Z"/><path fill="#1c0f14" opacity=".2" d="M${n(a + l * 0.72)} ${n(yb)}H${n(a + l)}V${n(yb + bordo * 0.55)}Q${n(a + l * 0.95)} ${n(yb + bordo * 0.8)} ${n(a + l * 0.74)} ${n(yb + bordo * 0.94)}Z"/>`;
  }
  return `${telo}<path fill="#1c0f14" opacity=".28" d="M${n(x)} ${n(y + sale)}H${n(x + w)}V${n(y + sale + bordo * 0.14)}H${n(x)}Z"/>${giu}<path stroke="#fff6e0" stroke-width="${n(bordo * 0.05)}" opacity=".5" d="M${n(x + su)} ${n(y + 1)}H${n(x + w - su)}"/>`;
}
/** Paglia o rametti intrecciati lungo un arco: tanti fili di toni diversi. disegna(t, giro) dà il punto. */
export function intreccio(quanti, seme, punto, toni = ['#8d6a3c', '#a98350', '#c6a068', '#6d4f2c', '#dcbb82'], grosso = 4) {
  const r = dado(seme); let out = '';
  for (let i = 0; i < quanti; i++) { const t = r(), l = 0.08 + r() * 0.14, q = r(), a = punto(t, q), b = punto(Math.min(1, t + l / 2), Math.min(1, Math.max(0, q + (r() - 0.5) * 0.3))), c = punto(Math.min(1, t + l), Math.min(1, Math.max(0, q + (r() - 0.5) * 0.5))); out += `<path fill="none" stroke="${toni[Math.floor(r() * toni.length)]}" stroke-width="${n(grosso * (0.55 + r() * 0.6))}" stroke-linecap="round" opacity=".96" d="M${n(a[0])} ${n(a[1])}Q${n(b[0])} ${n(b[1])} ${n(c[0])} ${n(c[1])}"/>`; }
  return out;
}
/** Mette un disegno dentro un altro. */
export const posa = (svg, x, y, s, a = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${s})">${svg.replace(/<\/?svg[^>]*>/g, '')}</g>`;
