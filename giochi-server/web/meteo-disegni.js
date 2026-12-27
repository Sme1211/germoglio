// I disegni del tempo: gocce, fiocchi, foglie, banchi di nebbia, fulmini e arcobaleno. Si dipingono una volta sola;
// a muoverli pensa chi li usa: l'animazione della pagina nel giardino e nei luoghi, il gioco stesso nei minigiochi.
import { mescola } from '/comune/luce.js';
import { CHIOME, dado, piano } from '/paesaggio.js';

const FERMA = { willReadFrequently: true }, TAU = Math.PI * 2;
const css = (h, a = 1) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join()},${a})`;
function tela(w, h, k = 1, classe = '') { const t = document.createElement('canvas'); t.width = Math.ceil(w * k); t.height = Math.ceil(h * k); if (classe) t.className = classe; const g = t.getContext('2d', FERMA); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; return [t, g]; }

// ---------- quello che cade ----------
/** Una goccia in corsa: una scia che si assottiglia in alto e una testa lucida in basso. */
function goccia(g, x, y, l, s, a) {
  const c = g.createLinearGradient(0, y - l, 0, y); c.addColorStop(0, css('#dbe8ef', 0)); c.addColorStop(.7, css('#dbe8ef', a * .55)); c.addColorStop(1, css('#ffffff', a));
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y - l); g.quadraticCurveTo(x + s * .55, y - l * .3, x + s * .5, y - s * .5); g.arc(x, y - s * .5, s * .5, 0, Math.PI); g.quadraticCurveTo(x - s * .55, y - l * .3, x, y - l); g.fill();
}
/** Un fiocco sfocato: bianco, con un filo d'ombra azzurra che lo stacca anche dalla neve per terra. */
function batuffolo(g, x, y, r, a) {
  const c = g.createRadialGradient(x, y, 0, x, y, r * 1.5); c.addColorStop(0, css('#ffffff', a)); c.addColorStop(.5, css('#fbfdff', a * .9)); c.addColorStop(.72, css('#9db2c4', a * .28)); c.addColorStop(1, css('#9db2c4', 0));
  g.fillStyle = c; g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
}
/** Pochi strati grandi, dipinti una volta: a farli scendere di continuo pensa la scheda grafica.
 * Ogni strato: lato del riquadro che si ripete, quanti pezzi, misure da-a, forza, secondi per scendere di un riquadro. */
export const STRATI = {
  pioggia: [{ lato: 300, n: 56, l: [13, 21], s: .9, a: .34, dura: 1 }, { lato: 420, n: 26, l: [34, 54], s: 1.5, a: .42, dura: .6667 }],
  temporale: [{ lato: 300, n: 84, l: [14, 24], s: 1, a: .36, dura: .8 }, { lato: 420, n: 42, l: [44, 70], s: 1.6, a: .44, dura: .5333 }],
  neve: [{ lato: 380, n: 74, l: [.9, 1.7], a: .7, dura: 13 }, { lato: 460, n: 26, l: [2, 3.4], a: .9, dura: 9 }],
};
/** Un riquadro che si ripete senza giunte in tutte e due le direzioni. */
function riquadro(tempo, q, seme, k, w = q.lato, h = q.lato, quanti = q.n) {
  const [t, g] = tela(w, h, k), r = dado(900 + seme * 7), neve = tempo === 'neve';
  for (let i = 0; i < quanti; i++) {
    const x = r() * w, y = r() * h, l = r.fra(...q.l), a = q.a * r.fra(.55, 1), m = neve ? l * 2 : l + 4;
    for (const px of [x, x - w, x + w]) for (const py of [y, y - h, y + h]) if (px > -m && px < w + m && py > -m && py < h + m) { if (neve) batuffolo(g, px, py, l, a); else goccia(g, px, py, l, q.s, a); }
  }
  return t;
}
/** Uno strato largo come la scena più un riquadro in alto: scendendo di un riquadro torna uguale a prima. */
export function falda(tempo, i, w, h) {
  const q = STRATI[tempo][i], k = Math.min(devicePixelRatio || 1, 1.5), W = Math.ceil(w * 1.24), H = Math.ceil(h * 1.1) + q.lato, [t, g] = tela(W, H, k, `falda ${tempo}`), uno = riquadro(tempo, q, i, k), p = g.createPattern(uno, 'repeat');
  p.setTransform(new DOMMatrix().scale(1 / k)); g.fillStyle = p; g.fillRect(0, 0, W, H);
  Object.assign(t.style, { width: `${W}px`, height: `${H}px`, left: `${-w * .12}px`, top: `${-q.lato - h * .05}px` }); t.style.setProperty('--lato', `${q.lato}px`); t.style.setProperty('--dura', `${q.dura}s`); return t;
}
/** Per i minigiochi: un quadro grande come il campo che, spostato in basso, ricomincia da capo. */
export function velo(tempo, w, h, grana) {
  const [t, g] = tela(w, h, grana); STRATI[tempo].slice(0, 2).forEach((q, i) => { const quanti = Math.round(q.n * (w * h) / (q.lato * q.lato) * .8); g.drawImage(riquadro(tempo, q, i, grana, w, h, quanti), 0, 0, w, h); });
  t.dataset.passo = tempo === 'neve' ? 34 : 520; return t;
}

/** Le poche gocce vicinissime: una per una, perché uno strato intero quasi vuoto costerebbe quanto uno pieno. */
export function gocciolone(seme) { const l = dado(seme * 5 + 2).fra(90, 150), [t, g] = tela(5, l + 4, 1.25, 'gocciolone'); goccia(g, 2.5, l, l, 2.4, .42); return t; }
/** Dove la goccia tocca terra: un anello schiacciato e tre spruzzi. */
export function schizzo(seme) {
  const [t, g] = tela(34, 20, 2, 'schizzo'), r = dado(seme + 40);
  g.strokeStyle = css('#e6f1f6', .8); g.lineWidth = 1.1; g.beginPath(); g.ellipse(17, 15, 12, 3.4, 0, 0, TAU); g.stroke(); g.strokeStyle = css('#e6f1f6', .4); g.lineWidth = .8; g.beginPath(); g.ellipse(17, 15, 6.5, 1.9, 0, 0, TAU); g.stroke();
  for (const x of [-7, 0, 7]) { const y = 15 - r.fra(5, 11); g.fillStyle = css('#f4fafc', .9); g.beginPath(); g.ellipse(17 + x + r.fra(-1, 1), y, .9, 1.4, 0, 0, TAU); g.fill(); }
  return t;
}
/** Un cristallo da vicino: sei bracci, ognuno con i suoi rametti. */
export function cristallo(seme, lato) {
  const [t, g] = tela(40, 40, Math.max(1, lato / 20), 'cristallo'), r = dado(seme * 13 + 5), rami = [r.fra(.34, .5), r.fra(.6, .76)], punta = r() < .5; batuffolo(g, 20, 20, 10, .3); g.translate(20, 20);
  for (const [c, s, a] of [['#7f9ab0', 3.4, .3], ['#ffffff', 1.9, .95]]) { g.strokeStyle = css(c, a); g.lineWidth = s; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -15); for (const q of rami) for (const d of [-1, 1]) { g.moveTo(0, -15 * q); g.lineTo(d * 4.4 * (1.25 - q), -15 * q - 4 * (1.25 - q)); } g.stroke(); if (punta) { g.fillStyle = css(c, a); g.beginPath(); g.arc(0, -15, s * .75, 0, TAU); g.fill(); } g.restore(); } }
  t.style.width = `${lato}px`; return t;
}
const FOGLIE = { ...CHIOME, inverno: ['#6b4a34', '#8a6444', '#a98458'] };
/** Una foglia con nervatura, luce e ombra, nei colori della stagione. */
export function foglia(anno, seme, lato, classe) {
  const [t, g] = tela(48, 34, Math.max(1, lato / 24), classe), r = dado(seme * 31 + 11), c = r.uno(FOGLIE[anno] ?? FOGLIE.autunno), pancia = r.fra(9, 13), dritta = r.fra(-2, 2);
  g.translate(4, 17); g.strokeStyle = mescola(c, '#3a2416', .5); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-2, 1.5); g.quadraticCurveTo(3, 0, 6, 0); g.stroke();
  const orlo = new Path2D(`M5 0C12 ${-pancia} 28 ${-pancia} 41 ${dritta}C28 ${pancia * .95} 12 ${pancia * .9} 5 0Z`), s = g.createLinearGradient(10, -pancia, 26, pancia); s.addColorStop(0, mescola(c, '#fff3cf', .42)); s.addColorStop(.5, c); s.addColorStop(1, mescola(c, '#2c2036', .4)); g.fillStyle = s; g.fill(orlo);
  g.save(); g.clip(orlo); g.fillStyle = css('#241a30', .13); g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(22, 1, 41, dritta); g.lineTo(41, 20); g.lineTo(5, 20); g.fill(); g.strokeStyle = css(mescola(c, '#fff6dc', .6), .75); g.lineWidth = .9; g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(22, .5, 40, dritta); for (let i = 0; i < 4; i++) { const x = 12 + i * 6.4; for (const d of [-1, 1]) { g.moveTo(x, .2); g.quadraticCurveTo(x + 3, d * 3, x + 7, d * pancia * .8); } } g.stroke(); g.restore();
  t.style.width = `${lato}px`; return t;
}
/** Un petalo di ciliegio: rosa al cuore, quasi bianco in punta, con la sua tacca. */
export function petalo(seme, lato) {
  const [t, g] = tela(30, 26, Math.max(1, lato / 15), 'petalo'), r = dado(seme * 17 + 3), c = r.uno(['#f4b3c8', '#f8c9d6', '#fbdfe6']), s = g.createLinearGradient(3, 13, 27, 13); s.addColorStop(0, mescola(c, '#c9577f', .4)); s.addColorStop(.45, c); s.addColorStop(1, mescola(c, '#ffffff', .6));
  g.fillStyle = s; g.beginPath(); g.moveTo(3, 13); g.bezierCurveTo(8, 2, 21, 0, 27, 8); g.lineTo(24.5, 13); g.lineTo(27, 18); g.bezierCurveTo(21, 26, 8, 24, 3, 13); g.fill(); g.strokeStyle = css('#c9577f', .28); g.lineWidth = .8; g.beginPath(); g.moveTo(5, 13); g.lineTo(18, 13); g.moveTo(7, 12); g.quadraticCurveTo(13, 8, 19, 7); g.moveTo(7, 14); g.quadraticCurveTo(13, 18, 19, 19); g.stroke();
  t.style.width = `${lato}px`; return t;
}

// ---------- il vento ----------
/** Una folata: un filo d'aria che nasce sottile, si allarga e finisce in un ricciolo. */
export function folata(seme, ora) {
  const [t, g] = tela(460, 120, 1.25, 'folata'), r = dado(seme * 23 + 9), c = ora === 'notte' ? '#b9cbe0' : '#ffffff';
  for (let f = 0; f < 3; f++) {
    const y0 = 52 + f * 17, amp = r.fra(5, 11), giri = f === 1 ? .92 : f ? .3 : .62, R = r.fra(10, 17), lungo = 250 + f * 30 + r.fra(0, 50), x0 = r.fra(4, 60), punti = [];
    for (let i = 0; i <= 60; i++) punti.push([x0 + lungo * i / 60, y0 + Math.sin(i / 60 * 5 + seme) * amp]);
    const [fx, fy] = punti.at(-1); for (let i = 1; i <= 44 * giri; i++) { const a = i / 44 * TAU, q = R * (1 - i / (44 * giri) * .5); punti.push([fx + Math.sin(a) * q, fy - R + Math.cos(a) * q + (R - q) * .4]); }
    for (let i = 1; i < punti.length; i++) { const u = i / punti.length, forte = Math.sin(Math.min(1, u * 1.12) * Math.PI) ** .8; g.strokeStyle = css(c, (.12 + forte * .5) * (f === 1 ? 1 : .65)); g.lineWidth = .5 + forte * 2.1; g.beginPath(); g.moveTo(...punti[i - 1]); g.lineTo(...punti[i]); g.stroke(); }
  }
  return t;
}

// ---------- la nebbia ----------
const TINTE_NEBBIA = { giorno: '#eef3f1', alba: '#f1e3da', sera: '#dcc9c8', notte: '#8499aa' };
/** Un banco di nebbia: sfilacciato davvero, non un ovale sfumato. Piccolo e poi ingrandito, che per la nebbia è un pregio. */
export function banco(seme, ora) {
  const W = 300, H = 74, [t, g] = tela(W, H, 1, 'banco'), n = piano(seme * 97 + 13), img = g.createImageData(W, H), c = [1, 3, 5].map((i) => parseInt((TINTE_NEBBIA[ora] ?? TINTE_NEBBIA.giorno).slice(i, i + 2), 16));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let v = 0, a = .55, k = .022; for (let o = 0; o < 5; o++) { v += n(i * k + o * 13, j * k * 2.6 + o * 5) * a; a *= .5; k *= 2; }
    const su = Math.sin(Math.PI * Math.min(1, (j + .5) / H)) ** .9, lato = Math.min(1, Math.min(i, W - i) / 54), d = Math.max(0, v * 1.5 - .42) * su * lato, m = (j * W + i) * 4;
    for (let q = 0; q < 3; q++) img.data[m + q] = c[q]; img.data[m + 3] = 255 * Math.min(.92, d * d * (3 - 2 * Math.min(1, d)));
  }
  g.putImageData(img, 0, 0); return t;
}

// ---------- il cielo che si accende ----------
/** Un fulmine: una spezzata che si dirama, con l'alone viola intorno. */
export function fulmine(seme) {
  const [t, g] = tela(260, 460, 1.25, 'fulmine'), r = dado(seme * 41 + 19);
  const ramo = (x, y, a, l, s, vivo) => { const p = [[x, y]]; let resta = l; while (resta > 0) { const passo = r.fra(9, 26); a += r.fra(-.62, .62) - a * .22; x += Math.sin(a) * passo; y += Math.cos(a) * passo; resta -= passo; p.push([x, y]); if (vivo && r() < .3 && resta > 50) ramo(x, y, a + (r() < .5 ? -1 : 1) * r.fra(.5, 1), resta * r.fra(.2, .5), s * .5, s > 2); } rami.push([p, s]); }, rami = [];
  ramo(130 + r.fra(-20, 20), 0, r.fra(-.2, .2), 440, 3, true);
  for (const [c, a, piu, sfoca] of [['#8f86ff', .3, 13, 16], ['#b9b4ff', .55, 4.5, 8], ['#ffffff', 1, 0, 0]]) { g.shadowColor = c; g.shadowBlur = sfoca; g.strokeStyle = css(c, a); for (const [p, s] of rami) { g.lineWidth = s + piu * (s / 3); g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } }
  return t;
}
/** Il chiarore che il fulmine lascia sulle nuvole. */
export function bagliore() { const [t, g] = tela(240, 170, 1, 'bagliore'), s = g.createRadialGradient(120, 55, 0, 120, 55, 118); s.addColorStop(0, css('#e9e6ff', .8)); s.addColorStop(.35, css('#b6b2f2', .4)); s.addColorStop(1, css('#8f8adf', 0)); g.fillStyle = s; g.fillRect(0, 0, 240, 170); return t; }
/** L'arcobaleno vero ha il rosso fuori e il viola dentro; il secondo, più debole, è al contrario, e in mezzo il cielo è un po' più scuro. */
export function arcobaleno() {
  const W = 1000, H = 500, [t, g] = tela(W, H, 1, 'arco'), arco = (da, a, colori, forza) => { const s = g.createRadialGradient(W / 2, H, da, W / 2, H, a); s.addColorStop(0, css(colori[0], 0)); colori.forEach((c, i) => s.addColorStop((i + 1) / (colori.length + 1), css(c, forza))); s.addColorStop(1, css(colori.at(-1), 0)); g.fillStyle = s; g.beginPath(); g.arc(W / 2, H, a, 0, TAU); g.arc(W / 2, H, da, 0, TAU, true); g.fill(); };
  const C = ['#7a5fc4', '#5a78d2', '#55aecb', '#6fbf83', '#e6d767', '#e9a052', '#d9605a']; arco(376, 432, C, .92); arco(462, 498, [...C].reverse(), .17); arco(432, 462, ['#26384a', '#26384a'], .1);
  g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#000'); v.addColorStop(.3, 'rgba(0,0,0,.8)'); v.addColorStop(.72, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, W, H); return t;
}
