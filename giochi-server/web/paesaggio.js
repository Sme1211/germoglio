// Il paesaggio del giardino, dipinto dal codice: nessuna immagine salvata. Quattro strati che scorrono a velocità diverse
// (montagne, boschi, collina, prato), con la luce dell'ora, il tempo che fa e la stagione. Si dipinge una volta sola,
// quando cambia qualcosa: poi è il dispositivo a spostare gli strati, senza fatica.
import { mescola } from '/comune/luce.js';

// ---------- la tavolozza ----------
const ORE = {
  giorno: { cielo: ['#4b7fa6', '#8db7c6', '#e9e6cd'], luce: '#fff0c4', ombra: '#1d3440', foschia: '#c9dad2', prato: ['#b3b86d', '#7f9a50', '#3d6238'], bosco: ['#5d7f5a', '#2f5138'], monti: '#7d9aa6' },
  alba: { cielo: ['#465079', '#b0828f', '#f4c79c'], luce: '#ffd3a0', ombra: '#2a2844', foschia: '#e3bba6', prato: ['#b0a670', '#74875a', '#38553f'], bosco: ['#6d7565', '#364c45'], monti: '#8d7f98' },
  sera: { cielo: ['#2a2f55', '#94566c', '#f0a264'], luce: '#ffb870', ombra: '#1c1931', foschia: '#cd866f', prato: ['#9b8650', '#5f6a41', '#263a2d'], bosco: ['#5c5c50', '#25372f'], monti: '#75597a' },
  notte: { cielo: ['#060b19', '#11203a', '#2b4660'], luce: '#a9c4ee', ombra: '#040812', foschia: '#2c4760', prato: ['#36564f', '#213f3a', '#0e211f'], bosco: ['#233f42', '#0f2224'], monti: '#25384f' },
};
export const CHIOME = { primavera: ['#6f9447', '#94b45c', '#bccb7e'], estate: ['#466d35', '#6a8d44', '#97ad5e'], autunno: ['#8f4a28', '#c07a35', '#dfae55'] };
const FIORI = { primavera: ['#f4e9ee', '#e7b7c8', '#f1d768', '#9f8fd0', '#ffffff'], estate: ['#f7f3e6', '#d8553f', '#efc94c', '#7f86c9', '#c78bb4'], autunno: ['#d9a94b', '#b5654a', '#efe2c4', '#8a6aa0'], inverno: ['#e9e3d6', '#c9b8d6'] };
export const stagione = (d) => ['inverno', 'primavera', 'estate', 'autunno'][Math.floor(((d.getMonth() + 1) % 12) / 3)];

/** I colori di adesso. La pioggia spegne, la neve imbianca, l'afa scalda. */
function tavolozza({ ora, tempo, afa, anno }) {
  const p = structuredClone(ORE[ora]), verso = (c, k) => { p.cielo = p.cielo.map((x) => mescola(x, c, k)); p.foschia = mescola(p.foschia, c, k); p.luce = mescola(p.luce, c, k * .7); p.monti = mescola(p.monti, c, k * .5); };
  const spento = ora === 'notte' ? '#1a2734' : ora === 'giorno' ? '#93a3a8' : '#7a7480';
  p.nebbia = .5; p.neve = 0; p.sole = 1;
  if (tempo === 'nuvole') { verso(mescola(spento, '#ffffff', ora === 'notte' ? 0 : .2), .5); p.sole = .35; }
  if (tempo === 'pioggia' || tempo === 'temporale') { verso(tempo === 'temporale' ? mescola(spento, '#1c2733', .4) : spento, .74); p.prato = p.prato.map((c) => mescola(c, '#2f4a44', .3)); p.bosco = p.bosco.map((c) => mescola(c, '#24383a', .3)); p.sole = 0; p.nebbia = .75; }
  if (tempo === 'nebbia') { verso(mescola(spento, '#ffffff', ora === 'notte' ? .05 : .35), .7); p.nebbia = 1.25; p.sole = .15; }
  if (tempo === 'neve') { verso(mescola(spento, '#ffffff', ora === 'notte' ? .1 : .45), .55); p.neve = 1; p.sole = .2; p.nebbia = .8; }
  if (afa && ora === 'giorno') { verso('#f0c48a', .4); p.prato = p.prato.map((c) => mescola(c, '#c9a95a', .28)); }
  if (anno === 'inverno' && !p.neve) p.prato = p.prato.map((c, i) => mescola(c, ora === 'notte' ? '#2b3a3c' : '#8c8458', [.42, .34, .2][i]));
  if (anno === 'autunno') p.prato = p.prato.map((c) => mescola(c, ora === 'notte' ? '#2f3230' : '#a08a4a', .24));
  if (p.neve) { const n = ora === 'notte' ? '#6c8499' : ora === 'giorno' ? '#eef3f4' : '#d9d0d6'; p.prato = p.prato.map((c, i) => mescola(c, n, [.86, .8, .68][i])); p.bosco = p.bosco.map((c) => mescola(c, n, .25)); }
  const velo = { giorno: 0, alba: .22, sera: .3, notte: .62 }[ora], buio = { giorno: '#000000', alba: '#4b4257', sera: '#3a2c3c', notte: '#0c1c2a' }[ora];
  p.chiome = (CHIOME[anno] ?? CHIOME.estate).map((c) => mescola(c, buio, velo)); p.fiori = FIORI[anno].map((c) => mescola(c, buio, velo * .85)); p.tronco = mescola('#6b5442', buio, velo); p.terra = mescola('#a88c62', buio, velo * .9); p.pietra = mescola('#a7a598', buio, velo);
  if (p.neve) p.terra = mescola(p.terra, '#e6ebee', .55);
  return p;
}

// ---------- pennelli ----------
const css = (h, a = 1) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join()},${a})`;
/** Numeri a caso, ma sempre gli stessi: il giardino resta quello di ieri. */
/** Le tele del giardino si dipingono una volta e poi stanno ferme: le fa il processore, e la scheda grafica riceve solo l'immagine finita. */
const FERMA = { willReadFrequently: true };
let base = 0; // ogni veduta ha il suo: stessi pennelli, altro posto
export function dado(seme) { let a = (seme + base * 7919) >>> 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.fra = (x, y) => x + r() * (y - x); r.uno = (l) => l[Math.floor(r() * l.length)]; return r; }
/** Onde lisce a più misure, da 0 a 1. */
function onda(seme) {
  const v = Array.from({ length: 512 }, dado(seme)), uno = (x) => { const i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t); return v[i & 511] * (1 - s) + v[(i + 1) & 511] * s; };
  return (x, giri = 4) => { let n = 0, a = .5, t = 0; for (let i = 0; i < giri; i++) { n += uno(x + i * 37.7) * a; t += a; a /= 2; x *= 2.07; } return n / t; };
}
const sfuma = (g, y0, y1, stops) => { const s = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => s.addColorStop(t, c)); return s; };
/** Nei giochi di corsa il paesaggio è un anello largo w: verso la fine ogni linea torna dolcemente dov'era all'inizio. */
let anello = 0;
const torna = (x) => { const t = Math.max(0, Math.min(1, (x / anello - .62) / .38)); return t * t * (3 - 2 * t); };
const chiusa = (f) => (x) => { if (!anello || x < anello * .62) return f(x); const t = torna(x); return f(x) * (1 - t) + f(x - anello) * t; };
function sagoma(g, w, h, f, fill) { const fine = anello ? w : w + 4; g.beginPath(); g.moveTo(0, h); for (let x = 0; x < fine; x += 4) g.lineTo(x, f(x)); g.lineTo(fine, f(fine)); g.lineTo(fine, h); g.closePath(); g.fillStyle = fill; g.fill(); }
function macchia(g, x, y, rx, ry, c, a) { g.save(); g.translate(x, y); g.scale(1, ry / rx); const s = g.createRadialGradient(0, 0, 0, 0, 0, rx); s.addColorStop(0, css(c, a)); s.addColorStop(1, css(c, 0)); g.fillStyle = s; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }

/** Rumore liscio su due dimensioni, da 0 a 1. */
export function piano(seme) {
  const v = Float32Array.from({ length: 4096 }, dado(seme)), l = (t) => t * t * (3 - 2 * t);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = l(x - i), b = l(y - j), n = (p, q) => v[((p & 63) << 6) | (q & 63)]; return (n(i, j) * (1 - a) + n(i + 1, j) * a) * (1 - b) + (n(i, j + 1) * (1 - a) + n(i + 1, j + 1) * a) * b; };
}
/** Una catena di montagne vera: un rilievo con le sue quote, guardato di fronte da vicino a lontano, e ogni punto illuminato secondo la sua pendenza.
 * base: dove finisce ai piedi; alto: quanto salgono le cime; fitto: quante cime. */
function* rilievo(g, w, base, alto, seme, fitto, colore, p, lontano) {
  const y0 = base - alto * 1.5, y1 = base + alto * .2, D = Math.max(1, Math.sqrt((w * (y1 - y0)) / 4e5)), W = Math.ceil(w / D), H = Math.ceil((y1 - y0) / D), tela = document.createElement('canvas'); tela.width = W; tela.height = H;
  const c = tela.getContext('2d', FERMA), img = c.createImageData(W, H), n = piano(seme), rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), aria = rgb(p.foschia), su = rgb(mescola(colore, p.luce, .42)), giu = rgb(mescola(colore, p.ombra, .64)), neve = rgb(mescola('#f6f9fb', p.luce, .12)), buia = rgb(mescola(mescola(colore, '#cfdcea', .45), p.ombra, .16));
  const N = 240, fondo = alto * 2.7, passo = fondo / N, limite = p.neve ? .2 : { inverno: .42, primavera: .64, autunno: .72 }[p.anno] ?? .88, dolce = (t) => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };
  // Le creste a più misure: le piccole nascono solo sulle grandi, così le valli restano lisce e le cime frastagliate.
  const misura = (x) => { const q = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const z = i * passo; let t = 0, a = .56, peso = 1, X = x * fitto + n(x * fitto * .7 + 5, z * fitto * .7) * .9, Z = z * fitto * 1.15 + 3; for (let o = 0; o < 6; o++) { let r = 1 - Math.abs(n(X, Z) * 2 - 1); r *= r * peso; t += r * a; peso = Math.min(1, r * 2.1); a *= .47; const v = X * 1.62 - Z * 1.27; Z = X * 1.27 + Z * 1.62 + 5.3; X = v + 9.7; } q[i] = t * 1.32 * alto * dolce(i / N * 1.5) * (.72 + .28 * dolce((1 - i / N) * 5)); } return q; };
  const quote = (x) => { const q = misura(x), t = anello ? torna(x) : 0; if (t > 0) { const z = misura(x - anello); for (let i = 0; i <= N; i++) q[i] += (z[i] - q[i]) * t; } return q; };
  let qui = quote(0);
  for (let i = 0; i < W; i++) {
    if (i % 12 === 0) yield; const poi = quote((i + 1) * D), x = i * D; let cima = H, prima = null;
    for (let j = 0; j <= N && cima > 0; j++) {
      const alta = qui[j], y = (base + alto * .16 - alta - j / N * alto * .3 - y0) / D;
      const dx = (poi[j] - alta) / D, dz = (qui[Math.min(N, j + 1)] - qui[Math.max(0, j - 1)]) / (2 * passo), luce = Math.max(-1, Math.min(1, ((dx * .78 + .42 + dz * .3) / Math.sqrt(1 + dx * dx + dz * dz) - .3) * 2.1)), su01 = alta / alto;
      let R = colore2(su, giu, luce); const ripido = Math.sqrt(dx * dx + dz * dz), quanta = dolce((su01 + n(x * .045, j * .16) * .22 - .11 - limite - Math.max(0, ripido - 1.1) * .16) / .13 + .5);
      if (quanta > 0) R = rgbMix(R, rgbMix(buia, neve, dolce(luce * .85 + .55)), quanta);
      R = rgbMix(R, aria, Math.min(1, lontano * .62 + (1 - Math.min(1, su01 * 1.15)) * .5));
      if (y < cima) { // si vede solo quello che spunta sopra a ciò che sta davanti
        const da = Math.max(0, Math.floor(y)), larga = Math.max(1, cima - y);
        for (let r = Math.min(H - 1, Math.ceil(cima) - 1); r >= da; r--) { const t = prima ? Math.min(1, (cima - r) / larga) : 1, C = prima ? rgbMix(prima, R, t) : R, m = (r * W + i) * 4; img.data[m] = C[0]; img.data[m + 1] = C[1]; img.data[m + 2] = C[2]; img.data[m + 3] = r < y ? Math.max(img.data[m + 3], 255 * (1 - (y - r))) : 255; }
        cima = y;
      }
      prima = R;
    }
    qui = poi;
  }
  c.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(tela, 0, y0, W * D, H * D);
}
const rgbMix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const colore2 = (su, giu, l) => rgbMix(giu, su, l * .5 + .5);

/** Un albero a foglia larga: prima le foglie in ombra, poi quelle in luce, dalla parte del sole. */
function latifoglia(g, x, y, s, p, r, { spoglio = false, fiorito = false, lontano = 0 } = {}) {
  const v = (c) => mescola(c, p.foschia, lontano), chiome = p.chiome.map(v), tronco = v(p.tronco);
  macchia(g, x + s * .16, y, s * .42, s * .06, p.ombra, .34 * (1 - lontano));
  g.lineCap = 'round';
  const punte = [], ramo = (x0, y0, a, l, w, n) => {
    const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l, cx = (x0 + x1) / 2 + r.fra(-l, l) * .12, cy = (y0 + y1) / 2;
    g.strokeStyle = mescola(tronco, p.ombra, .34); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
    if (w > 1.4) { g.strokeStyle = css(mescola(tronco, p.luce, .34), .8); g.lineWidth = w * .34; g.beginPath(); g.moveTo(x0 - w * .22, y0); g.quadraticCurveTo(cx - w * .22, cy, x1 - w * .16, y1); g.stroke(); }
    if (n <= 1) punte.push([x1, y1]);
    if (n > 0) for (let i = 0, k = n > 3 ? 3 : 2 + (r() < .35); i < k; i++) ramo(x1, y1, a + (i - (k - 1) / 2) * r.fra(.5, .78) + r.fra(-.12, .12), l * r.fra(.64, .8), w * .62, n - 1);
  };
  ramo(x, y, -Math.PI / 2 + r.fra(-.07, .07), s * .3, s * .055, spoglio ? (s > 90 ? 6 : 4) : 3);
  if (spoglio) { if (p.neve) { g.fillStyle = 'rgba(245,249,252,.75)'; for (const [a, b] of punte) g.fillRect(a - 1.4, b - 1.2, 2.8, 1.4); } return; }
  const lobi = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, q = i % 3 ? .24 : .1; return [x + Math.cos(a) * s * q * r.fra(.9, 1.25), y - s * .66 + Math.sin(a) * s * q * .78, s * r.fra(.15, .21)]; });
  const foglia = Math.max(1.3, s * .019), quante = Math.min(340, 90 + s * 1.5);
  for (const [t, dx, dy, k, da] of [[0, .05, .07, 1.06, 1], [1, -.01, 0, .95, .85], [2, -.055, -.07, .72, .6]]) for (let i = 0; i < quante * da; i++) {
    const [lx, ly, lr] = r.uno(lobi), a = r() * 6.283, q = Math.sqrt(r()) * lr * k, px = lx + Math.cos(a) * q + dx * s, py = ly + Math.sin(a) * q * .9 + dy * s;
    const su = (x - px) / s * .5 + (y - s * .66 - py) / s * .9; // verso il sole, in alto a sinistra
    let c = mescola(chiome[t], su > 0 ? p.luce : p.ombra, Math.min(.42, Math.abs(su) * (su > 0 ? .7 : 1.1))); if (fiorito && r() < .4 + t * .2) c = v(mescola(p.fiori[r() < .6 ? 0 : 1], p.ombra, .25 - t * .12));
    g.fillStyle = css(c, .92); g.beginPath(); g.ellipse(px, py, foglia * r.fra(.8, 1.7), foglia * r.fra(.6, 1), r() * 3.14, 0, 6.283); g.fill();
  }
}
/** Un abete: ventagli di rami dall'alto in basso. */
function conifera(g, x, y, s, p, r, lontano = 0) {
  const v = (c) => mescola(c, p.foschia, lontano), scuro = v(mescola(p.bosco[1], p.ombra, .2)), medio = v(p.bosco[0]), su = v(mescola(p.bosco[0], p.luce, .3)), largo = s * r.fra(.17, .22);
  if (s > 40) { macchia(g, x + s * .1, y, s * .3, s * .045, p.ombra, .32 * (1 - lontano)); g.fillStyle = v(mescola(p.tronco, p.ombra, .3)); g.fillRect(x - s * .013, y - s * .12, s * .026, s * .12); }
  if (s < 26) { g.fillStyle = scuro; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + largo, y); g.lineTo(x - largo, y); g.fill(); g.fillStyle = css(su, .4); g.beginPath(); g.moveTo(x, y - s); g.lineTo(x - largo * .2, y); g.lineTo(x - largo, y); g.fill(); return; }
  g.lineCap = 'round'; const file = Math.round(Math.min(26, s / 6));
  for (let i = 0; i <= file; i++) {
    const t = i / file, yy = y - s + t * s * .93, w = largo * (.05 + t * .95) * r.fra(.88, 1.1), n = 3 + Math.round(t * 13);
    for (let j = 0; j < n; j++) {
      const q = (j / (n - 1)) * 2 - 1, x1 = x + q * w, giu = s * (.018 + Math.abs(q) * .03) + r() * s * .014;
      g.strokeStyle = css(mescola(q < -.1 ? medio : scuro, q < -.3 && r() < .6 ? su : scuro, r() * .6), .95); g.lineWidth = Math.max(1, s * .017); g.beginPath(); g.moveTo(x + q * w * .15, yy - s * .02); g.quadraticCurveTo(x + q * w * .6, yy, x1, yy + giu); g.stroke();
      if (p.neve && r() < .55) { g.strokeStyle = 'rgba(243,248,251,.8)'; g.lineWidth = Math.max(.8, s * .009); g.beginPath(); g.moveTo(x + q * w * .4, yy - s * .012); g.lineTo(x1, yy + giu - s * .012); g.stroke(); }
    }
  }
}
function cespuglio(g, x, y, s, p, r, lontano = 0) {
  macchia(g, x + s * .2, y, s * .9, s * .16, p.ombra, .32 * (1 - lontano));
  const lobi = Array.from({ length: 6 }, (_, i) => [x + (i - 2.5) * s * .25, y - s * r.fra(.2, .5) * (1 - Math.abs(i - 2.5) * .22), s * r.fra(.24, .34)]);
  for (let i = 0; i < 420; i++) {
    const t = i / 420, [lx, ly, lr] = r.uno(lobi), a = r() * 6.283, q = Math.sqrt(r()) * lr, px = lx + Math.cos(a) * q - t * s * .05, py = Math.min(y, ly + Math.sin(a) * q * .85 - t * s * .06), su = (x - px) / s * .5 + (y - s * .34 - py) / s * 1.3;
    g.fillStyle = css(mescola(mescola(mescola(p.bosco[1], p.bosco[0], .25 + t * .6), su > 0 ? (p.neve ? '#f2f6f8' : p.luce) : p.ombra, Math.min(.5, Math.abs(su) * (p.neve ? 1.1 : .75))), p.foschia, lontano), .92); g.beginPath(); g.ellipse(px, py, s * r.fra(.03, .055), s * r.fra(.022, .036), r() * 3.14, 0, 6.283); g.fill();
  }
}
function sasso(g, x, y, s, p, r) {
  macchia(g, x + s * .2, y + s * .05, s * 1.1, s * .3, p.ombra, .38);
  g.beginPath(); g.moveTo(x - s, y); for (const [a, b] of [[-.86, -.42], [-.3, -.72], [.34, -.62], [.88, -.3], [1, 0]]) g.lineTo(x + s * a * r.fra(.92, 1.06), y + s * b * r.fra(.85, 1.1)); g.closePath();
  g.fillStyle = sfuma(g, y - s * .7, y, [[0, mescola(p.pietra, p.luce, .4)], [.5, p.pietra], [1, mescola(p.pietra, p.ombra, .55)]]); g.fill();
  if (p.neve) { g.fillStyle = 'rgba(245,249,252,.85)'; g.beginPath(); g.ellipse(x - s * .02, y - s * .58, s * .6, s * .15, 0, 0, 6.283); g.fill(); }
}
/** Un fiore visto da lontano: tocchi di colore, non petali contati. */
function fiore(g, x, y, s, c, tipo, p, r) {
  g.strokeStyle = css(mescola(p.prato[1], p.ombra, .25), .9); g.lineWidth = Math.max(.6, s * .16); const cima = y - s * r.fra(2.2, 3.6), px = x + r.fra(-1, 1) * s * .6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, (y + cima) / 2, px, cima); g.stroke();
  if (tipo === 0) { for (let i = 0; i < 6; i++) { const a = i * 1.047 + r() * .3; g.fillStyle = mescola(c, p.ombra, a > .4 && a < 2.8 ? .16 : 0); g.beginPath(); g.ellipse(px + Math.cos(a) * s * .55, cima + Math.sin(a) * s * .4, s * .42, s * .24, a, 0, 6.283); g.fill(); } g.fillStyle = mescola('#e6b84a', p.ombra, .15); g.beginPath(); g.ellipse(px, cima, s * .26, s * .2, 0, 0, 6.283); g.fill(); }
  else if (tipo === 1) for (let i = 0; i < 9; i++) { g.fillStyle = mescola(c, i % 2 ? p.luce : p.ombra, .16); g.beginPath(); g.ellipse(px + r.fra(-.3, .3) * s, cima + i * s * .22 - s * .4, s * .26, s * .17, r() * 3, 0, 6.283); g.fill(); }
  else { g.fillStyle = mescola(c, p.ombra, .2); g.beginPath(); g.ellipse(px, cima, s * .6, s * .46, 0, 0, 6.283); g.fill(); g.fillStyle = mescola(c, p.luce, .25); g.beginPath(); g.ellipse(px - s * .14, cima - s * .12, s * .38, s * .26, -.4, 0, 6.283); g.fill(); }
}
function filo(g, x, y, l, c, w, piega) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + piega * .3, y - l * .6, x + piega, y - l); g.stroke(); }

// ---------- gli strati ----------
// Ogni "yield" è un punto in cui ci si può fermare e lasciare che lo schermo si muova (vedi dipingi).
const STRATI = {
  * monti(g, w, h, p) {
    const passo = Math.max(1, Math.min(w, h * 1.3) / 700);
    yield* rilievo(g, w, h * .42, h * .185, 11, .0052 / passo, mescola(p.monti, p.foschia, .22), p, .3);
    yield* rilievo(g, w, h * .475, h * .1, 23, .0085 / passo, mescola(p.monti, p.bosco[0], .35), p, .14);
    g.fillStyle = sfuma(g, h * .3, h * .52, [[0, css(p.foschia, 0)], [1, css(p.foschia, Math.min(1, .55 + p.nebbia * .5))]]); g.fillRect(0, h * .3, w, h * .7);
  },
  * boschi(g, w, h, p, k) {
    const r = dado(5), passo = Math.max(1, Math.min(w, h * 1.4) / 620);
    for (const [base, alto, seme, lontano] of [[.485, .055, 31, .5], [.545, .05, 47, .26]]) {
      const o = onda(seme), f = chiusa((x) => h * base - (o(x * .0042 / passo, 3) - .5) * h * alto * 2);
      sagoma(g, w, h, f, sfuma(g, h * (base - alto), h * (base + .1), [[0, mescola(p.bosco[0], p.foschia, lontano)], [1, mescola(p.bosco[1], p.foschia, lontano + .12)]]));
      for (let fila = 0; fila < 4; fila++) for (let x = r() * 9; x < w; x += r.fra(5, 13) * passo) {
        yield;
        const folto = o(x * .009 / passo + 400, 2); if (folto < .4 + fila * .05) { x += 12 * passo; continue; }
        const s = r.fra(13, 25) * passo * (.8 + fila * .12), y = f(x) + fila * h * .012 + 3; if (r() < .62) conifera(g, x, y, s * 1.35, p, r, lontano + .06 - fila * .03);
        else { const c = k.anno === 'inverno' ? mescola(p.tronco, p.bosco[0], .5) : r.uno(p.chiome); for (let i = 0; i < 9; i++) { g.fillStyle = css(mescola(mescola(c, i > 5 ? p.luce : p.ombra, i > 5 ? .2 : .25), p.foschia, lontano), .9); g.beginPath(); g.ellipse(x + r.fra(-.34, .3) * s - (i > 5 ? s * .08 : 0), y - s * r.fra(.3, .85), s * .24, s * .19, 0, 0, 6.283); g.fill(); } }
      }
      g.fillStyle = sfuma(g, h * (base - .02), h * (base + .1), [[0, css(p.foschia, 0)], [1, css(p.foschia, .55 * p.nebbia)]]); g.fillRect(0, h * (base - .02), w, h);
    }
  },
  * collina(g, w, h, p, k) {
    const o = onda(71), r = dado(9), f = chiusa((x) => h * .6 - (o(x * .0026, 3) - .5) * h * .085), passo = Math.max(1, Math.min(w, h * 1.3) / 640);
    sagoma(g, w, h, f, sfuma(g, h * .55, h * .7, [[0, mescola(mescola(p.prato[0], p.luce, .18), p.foschia, .24)], [1, mescola(p.prato[1], p.foschia, .1)]]));
    // I campi: filari che seguono la collina.
    g.save(); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 4; x += 6) g.lineTo(x, f(x)); g.lineTo(w, h); g.clip();
    for (let i = 0; i < w / 260; i++) { const x = (i + .35) * 260 * passo, c = r.uno([p.prato[0], p.terra, p.prato[1], p.bosco[0]]); if (anello && (x < 135 * passo || x > w - 135 * passo)) continue; g.fillStyle = css(mescola(c, p.foschia, .22), .55); g.beginPath(); g.ellipse(x, f(x) + h * .035, 120 * passo, h * .022, r.fra(-.12, .12), 0, 6.283); g.fill(); g.strokeStyle = css(p.ombra, .12); g.lineWidth = 1; for (let j = -7; j < 8; j++) { g.beginPath(); g.moveTo(x + j * 15 * passo, f(x) + h * .016); g.lineTo(x + j * 19 * passo, f(x) + h * .054); g.stroke(); } }
    g.restore();
    for (let x = r.fra(0, 40); x < w; x += r.fra(16, 90) * passo) { yield; const s = r.fra(26, 58) * passo, y = f(x) + r.fra(2, h * .02), t = r(); if (t < .3) conifera(g, x, y, s * 1.5, p, r, .16); else if (t < .62) latifoglia(g, x, y, s * 1.35, p, r, { spoglio: k.anno === 'inverno', lontano: .16 }); else cespuglio(g, x, y, s * .4, p, r, .14); }
    g.fillStyle = sfuma(g, h * .56, h * .67, [[0, css(p.foschia, 0)], [1, css(p.foschia, .34 * p.nebbia)]]); g.fillRect(0, h * .56, w, h);
  },
  * prato(g, w, h, p, k) {
    const o = onda(101), o2 = onda(202), r = dado(17), T = k.terra, Y = (t) => h * (T + t * (1 - T)), fondo = h + k.sotto, orlo = chiusa((x) => Y(0) - (o(x * .003, 2) - .5) * h * .03), un = Math.max(.8, Math.min(1.5, h / 860));
    sagoma(g, w, fondo, orlo, sfuma(g, Y(-.05), h, [[0, p.prato[0]], [.34, p.prato[1]], [1, p.prato[2]]]));
    g.save(); g.beginPath(); g.moveTo(0, fondo); for (let x = 0; x < w; x += 6) g.lineTo(x, orlo(x)); g.lineTo(w, orlo(w)); g.lineTo(w, fondo); g.clip();
    for (let i = 0; i < w / 42; i++) { yield; const t = r(), y = Y(.02 + t * 1.1), s = (60 + t * 190) * un, chiaro = r() < .55, dove = r() * w; for (const x of anello ? [dove - w, dove, dove + w] : [dove]) macchia(g, x, y, s, s * .2, chiaro ? p.luce : p.ombra, chiaro ? .2 * (.4 + p.sole * .6) : .17); }
    // Il sentiero: parte dalla casa e viene avanti serpeggiando.
    const casa = k.casa * w, via = (t) => [casa + (Math.sin(t * 4.2) * .6 * t + t * t) * Math.min(w * .06, h * .16), orlo(casa) + h * .004 + (fondo * 1.02 - orlo(casa)) * t], largo = (t) => (7 + t * t * 120) * un;
    for (const [q, c, a] of [[1.16, mescola(p.terra, p.prato[2], .55), .7], [1, p.terra, .92], [.62, mescola(p.terra, p.luce, .26), .55]]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, [x, y] = via(t); g.lineTo(x - largo(t) * q * .5 * (1 + (o2(i * .7) - .5) * .3), y); } for (let i = 40; i >= 0; i--) { const t = i / 40, [x, y] = via(t); g.lineTo(x + largo(t) * q * .5 * (1 + (o2(i * .7 + 60) - .5) * .3), y); } g.closePath(); g.fillStyle = css(c, a); g.fill(); }
    for (let i = 0; i < 150; i++) { const t = Math.sqrt(r()), [x, y] = via(t), s = (.6 + t * 3.4) * un * r.fra(.5, 1.2); g.fillStyle = css(mescola(p.pietra, r() < .5 ? p.ombra : p.luce, .3), .75); g.beginPath(); g.ellipse(x + r.fra(-.42, .42) * largo(t), y, s, s * .5, 0, 0, 6.283); g.fill(); }
    // Lo stagno, in fondo: dove si specchia il cielo.
    const sx = k.stagno * w, sy = Y(.08), rx = Math.min(190, w * .1) * un, ry = h * .0145;
    g.fillStyle = css(mescola(p.terra, p.ombra, .45), .9); g.beginPath(); g.ellipse(sx, sy + 1.5, rx * 1.05, ry * 1.28, 0, 0, 6.283); g.fill();
    g.fillStyle = sfuma(g, sy - ry, sy + ry, p.neve ? [[0, '#c9dbe4'], [1, '#e4eef2']] : [[0, mescola(p.cielo[2], p.ombra, .12)], [.5, mescola(p.cielo[1], p.ombra, .2)], [1, mescola(p.cielo[0], p.ombra, .34)]]); g.beginPath(); g.ellipse(sx, sy, rx, ry, 0, 0, 6.283); g.fill();
    g.save(); g.beginPath(); g.ellipse(sx, sy, rx, ry, 0, 0, 6.283); g.clip(); for (let i = 0; i < 26; i++) { const l = r.fra(8, 46) * un; g.strokeStyle = css(r() < .6 ? p.luce : p.bosco[1], r.fra(.15, .5)); g.lineWidth = r.fra(.5, 1.3); const x = sx + r.fra(-1, .8) * rx, y = sy + r.fra(-.9, .9) * ry; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); } g.restore();
    // L'erba: migliaia di fili, corti e pallidi in fondo, lunghi e scuri davanti.
    g.lineCap = 'round'; const fili = Math.min(26000, w * (fondo - Y(0)) / (p.neve ? 95 : 23));
    const calpesto = (x, y) => { const t = (y - orlo(casa)) / (fondo * 1.02 - orlo(casa)); if (t < 0) return false; return Math.abs(x - via(t)[0]) < largo(t) * .46; };
    for (let i = 0; i < fili; i++) {
      if (i % 60 === 0) yield;
      const t = i / fili, y = Y(.01) + (fondo * 1.01 - Y(.01)) * t, x = r() * w; if (y < orlo(x) + 2 || calpesto(x, y) || (Math.abs(y - sy) < ry * 1.2 && Math.abs(x - sx) < rx)) continue;
      const zona = o2(x * .008 + y * .02, 3), l = (3 + t * 19) * un * (.55 + zona * .9), c = mescola(mescola(p.prato[t < .45 ? 0 : 1], p.prato[2], Math.min(1, t * .9) * r.fra(.35, 1)), r() < .36 ? p.luce : p.ombra, r() * (zona > .55 ? .32 : .22));
      filo(g, x, y, l, css(c, .85), .6 + t * 1.5, (r.fra(-.5, .9)) * l * .55);
    }
    const quanti = { primavera: 1, estate: .9, autunno: .4, inverno: .16 }[k.anno] * (p.neve ? .1 : 1);
    for (let i = 0; i < w / 3.4 * quanti; i++) { if (i % 20 === 0) yield; const t = r(), y = Y(.06) + (fondo - Y(.06)) * t, x = r() * w, zona = o(x * .006 + 77, 2); if (zona < .48 || calpesto(x, y) || y < Y(.13) && Math.abs(x - sx) < rx * 1.1) continue; fiore(g, x, y, (1.5 + t * 4.2) * un, p.fiori[Math.floor(o2(x * .004 + 9, 1) * 2.2 * p.fiori.length) % p.fiori.length], Math.floor(o(x * .01 + 300, 1) * 6) % 3, p, r); }
    g.restore();
    // Canne sulla riva, sassi, cespugli e gli alberi grandi in fondo al prato.
    for (let i = 0; i < 34; i++) { const lato = i % 2 ? 1 : -1, x = sx + lato * rx * r.fra(.8, 1.08), l = r.fra(16, 40) * un, piega = r.fra(-5, 7); filo(g, x, sy + ry * .5, l, css(mescola(p.prato[1], p.ombra, r() * .4), .95), 1.6 * un, piega); if (i % 5 === 0) { g.fillStyle = mescola('#7a5136', p.ombra, .3); g.beginPath(); g.ellipse(x + piega, sy + ry * .5 - l, 1.9 * un, 5.5 * un, 0, 0, 6.283); g.fill(); } }
    for (let i = 0; i < w / 170; i++) { const t = r() * .8, x = r() * w, y = Y(.1 + t * .85); if (!calpesto(x, y) && Math.abs(x - sx) > rx * 1.15) sasso(g, x, y, (4 + t * 11) * un, p, r); }
    for (let i = 0, x = w * .02; x < w; i++, x += Math.max(24, r.fra(.5, 1.1) * h * .23)) { yield; if (Math.abs(x - casa) < 100 * un || Math.abs(x - sx) < rx * .7) continue; const s = r.fra(.17, .27) * h, y = orlo(x) + h * r.fra(.006, .02), t = i % 4; if (t === 1) conifera(g, x, y, s * 1.12, p, r, .03); else if (t === 3) cespuglio(g, x, y + 3, s * .22, p, r); else latifoglia(g, x, y, s, p, r, { spoglio: k.anno === 'inverno', fiorito: k.anno === 'primavera' && i % 3 === 0, lontano: .03 }); }
    // Il sole scalda da sinistra, e in basso si scurisce: davanti si legge meglio.
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = sfuma(g, Y(.4), fondo, [[0, css(p.ombra, 0)], [1, css(p.ombra, .4)]]); g.fillRect(0, Y(.4), w, fondo - Y(.4)); g.globalCompositeOperation = 'source-over';
  },
};
/** Quanto si sposta ogni strato rispetto al prato. */
export const PASSI = { monti: .12, boschi: .34, collina: .62, prato: 1 };

/** Dipinge uno strato. larga: quanto è largo il mondo; terra: a che altezza sta l'orizzonte; sotto: il prato oltre il bordo, per quando la vista scende.
 * Lontano basta meno dettaglio, che sembra anche aria. Mai più di sette milioni di punti: un telefono li deve tenere in memoria.
 * Lavora a pezzi di pochi millesimi, su una tela a parte che si mostra solo finita. ancora: dice se il lavoro serve ancora. */
async function dipingi(vera, nome, vista, larga, alta, p, k, ancora = () => true) {
  const tela = document.createElement('canvas');
  const prato = nome === 'prato', w = Math.ceil(vista + (larga - vista) * PASSI[nome]), su = prato ? Math.floor(alta * (k.terra - .36)) : 0, h = prato ? Math.ceil(alta + k.sotto - su) : Math.ceil(alta * (k.terra + .06));
  const scala = Math.min(Math.max(1, (window.devicePixelRatio || 1) * { monti: .7, boschi: .85, collina: 1, prato: 1 }[nome]), 2, 4096 / w, Math.sqrt(7e6 / (w * h)));
  const bordo = k.anello ? Math.ceil(alta * .3) : 0; tela.width = Math.round((w + bordo * 2) * scala); tela.height = Math.round(h * scala);
  const g = tela.getContext('2d', FERMA); // al processore: decine di migliaia di fili d'erba ingolfano la grafica dei telefoni
  g.scale(scala, scala); g.translate(bordo, prato ? -su : (k.terra - .645) * alta); const lavoro = STRATI[nome](g, w, alta, p, k);
  for (let finito = false; !finito;) {
    // Due paesaggi possono dipingersi insieme: posto e anello si rimettono a ogni ripresa.
    base = k.seme ?? 0; anello = k.anello ? w : 0; const fine = performance.now() + 14; do finito = lavoro.next().done; while (!finito && performance.now() < fine); base = 0; anello = 0;
    if (!finito) { await attimo(); if (!ancora()) return false; }
  }
  vera.width = tela.width; vera.height = tela.height; Object.assign(vera.style, { width: `${w + bordo * 2}px`, height: `${h}px`, top: `${su}px` }); vera.getContext('2d', FERMA).drawImage(tela, 0, 0); tela.width = tela.height = 0;
  return true;
}
const attimo = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); });
const giri = new WeakMap(); let conta = 0;
/** come: { ora, tempo, afa, vista, larga, alta, casa, stagno, data }. Uno strato per volta, così lo schermo resta vivo. */
export async function paesaggio(tele, come) {
  if (!(come.vista >= 1 && come.larga >= 1 && come.alta >= 1)) return null; // appena aperta, una WebView può dire che lo schermo è alto zero
  const mio = ++conta; giri.set(tele.prato, mio); const k = { terra: .645, sotto: 0, ...come, anno: stagione(come.data ?? new Date()) }, p = tavolozza(k); p.anno = k.anno;
  for (const nome of ['prato', 'collina', 'boschi', 'monti']) { if (!await dipingi(tele[nome], nome, k.vista, k.larga, k.alta, p, k, () => mio === giri.get(tele.prato))) return null; await attimo(); if (mio !== giri.get(tele.prato)) return null; }
  return p;
}
export const coloriCielo = (come) => tavolozza({ ...come, anno: stagione(come.data ?? new Date()) });

/** Un ciuffo d'erba alta che sta in mezzo ai Germogli: chi passa dietro si nasconde un po'. */
export function ciuffo(come, seme, largo) {
  const p = coloriCielo(come), r = dado(seme * 97 + 3), tela = document.createElement('canvas'), scala = Math.min(window.devicePixelRatio || 1, 2), alto = largo * .8, anno = stagione(come.data ?? new Date());
  tela.width = largo * scala; tela.height = alto * scala; const g = tela.getContext('2d', FERMA); g.scale(scala, scala); g.lineCap = 'round';
  macchia(g, largo / 2, alto - 3, largo * .42, 4, p.ombra, .4);
  for (let i = 0; i < 46; i++) { const t = i / 46, x = largo * (.5 + r.fra(-.3, .3)), l = alto * r.fra(.35, .88) * (1 - Math.abs(x / largo - .5) * 1.1); filo(g, x, alto - 2 - r() * 3, l, css(mescola(mescola(p.prato[2], p.prato[0], t * .8), r() < .4 ? p.luce : p.ombra, r() * .3), .96), r.fra(1, 2.3), (x - largo / 2) * .7 + r.fra(-6, 10)); }
  if (!p.neve) for (let i = 0; i < ({ inverno: 1, autunno: 2 }[anno] ?? 4); i++) fiore(g, largo * r.fra(.3, .7), alto - 6, largo * r.fra(.05, .075), r.uno(p.fiori), Math.floor(r() * 3), p, r);
  return tela;
}

// ---------- il cielo ----------
/** La luna di stasera, con la sua fase vera. */
function luna(data, lato) {
  const fase = (((data - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1 + 1) % 1, tela = document.createElement('canvas'), n = piano(8), R = lato / 2 - 1; tela.width = tela.height = lato;
  const g = tela.getContext('2d', FERMA), img = g.createImageData(lato, lato), luce = Math.cos(fase * 2 * Math.PI);
  for (let j = 0; j < lato; j++) for (let i = 0; i < lato; i++) {
    const x = (i + .5 - lato / 2) / R, y = (j + .5 - lato / 2) / R, d = x * x + y * y; if (d > 1.03) continue;
    const z = Math.sqrt(Math.max(0, 1 - d)), sole = fase <= .5 ? x - luce * Math.sqrt(Math.max(0, 1 - y * y)) : -x - luce * Math.sqrt(Math.max(0, 1 - y * y)), chiaro = Math.max(0, Math.min(1, sole * 7 + .5));
    const mare = Math.max(0, n(x * 2.4 + 9, y * 2.4 + 5) * .65 + n(x * 6, y * 6 + 30) * .35 - .46) * 1.5, v = (238 - mare * 150) * (.72 + z * .28), m = (j * lato + i) * 4;
    img.data[m] = v; img.data[m + 1] = v * .985; img.data[m + 2] = v * .93; img.data[m + 3] = 255 * Math.min(1, (1.03 - d) * 20) * (.07 + chiaro * .93);
  }
  g.putImageData(img, 0, 0); return tela;
}
/** Un disco sfumato dal centro al bordo. Dipinto e non in CSS: con quelle sfumature il motore grafico dell'emulatore Android si spegneva. */
function sfumato(nome, lato, tappe) {
  const t = document.createElement('canvas'), g = t.getContext('2d', FERMA), m = lato / 2, s = g.createRadialGradient(m, m, 0, m, m, m); t.width = t.height = lato; t.className = nome;
  for (const [a, c] of tappe) s.addColorStop(a, c); g.fillStyle = s; g.fillRect(0, 0, lato, lato); return t;
}
/** Tinge il cielo e ci mette sole o luna e, di notte, stelle di grandezze diverse. */
export function cielo(box, come) {
  const p = coloriCielo(come), t = (come.terra ?? .645) * 100, notte = come.ora === 'notte', r = dado(41), astro = document.createElement('b');
  box.style.background = `linear-gradient(${p.cielo[0]},${p.cielo[1]} ${t * .56}%,${p.cielo[2]} ${t * .92}%)`; box.replaceChildren();
  if (notte) for (let i = 0; i < 150; i++) { const s = document.createElement('i'), g = Math.pow(r(), 5) * 2.2 + .8; s.style.cssText = `left:${(r() * 100).toFixed(1)}%;top:${(Math.pow(r(), 1.2) * t * .8).toFixed(1)}%;width:${g.toFixed(1)}px;height:${g.toFixed(1)}px;opacity:${((.25 + r() * .7) * (.25 + p.sole * .75)).toFixed(2)}`; if (g > 2) s.className = 'brilla'; box.append(s); }
  astro.className = notte ? 'luna' : 'sole'; astro.style.cssText = `opacity:${Math.max(.12, p.sole)};top:${(box.id === 'cielo' && { giorno: innerWidth <= 700 ? 4 : 9, notte: innerWidth <= 700 ? 4 : 9 }[come.ora]) || { giorno: 16, alba: 30, sera: 33, notte: 13 }[come.ora]}%`; // nel giardino i monti arrivano in alto: di giorno e di notte l'astro sta sopra le cime
  const forza = notte ? .3 : .62, cuore = mescola(p.luce, '#ffffff', come.ora === 'giorno' ? .75 : .3); astro.append(sfumato('alone', 256, [[0, css(p.luce, forza)], [.34, css(p.luce, forza * .38)], [.68, css(p.luce, forza * .1)], [1, css(p.luce, 0)]]));
  if (!notte) astro.append(sfumato('disco', 160, [[0, '#ffffff'], [.62, cuore], [1, css(cuore, 0)]]));
  if (notte) astro.append(luna(come.data ?? new Date(), 160)); box.append(astro); return p;
}
/** Una nuvola vera: densa in mezzo, sfrangiata ai bordi, chiara dove guarda il sole. velo: di quelle sottili, d'alta quota. */
export function nuvola(come, seme, { velo = false } = {}) {
  const p = coloriCielo(come), W = velo ? 220 : 200, H = velo ? 50 : 96, tela = document.createElement('canvas'), n = piano(seme * 131 + 7), r = dado(seme + 1); tela.width = W; tela.height = H;
  const g = tela.getContext('2d', FERMA), img = g.createImageData(W, H), rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), scura = come.tempo === 'pioggia' || come.tempo === 'temporale', notte = come.ora === 'notte';
  const su = rgb(notte ? mescola(p.cielo[2], '#c8d6ea', .3) : scura ? mescola(p.luce, '#a9b5be', come.ora === 'giorno' ? .82 : .55) : come.tempo === 'neve' ? mescola(p.luce, '#dde4ea', .72) : mescola(p.luce, '#ffffff', .6)), giu = rgb(mescola(p.cielo[1], p.ombra, scura ? .45 : notte ? .3 : .16)), gobbe = Array.from({ length: 5 }, (_, i) => [W * (.2 + i * .15), H * r.fra(.42, .62), W * r.fra(.13, .2), H * r.fra(.3, .44)]);
  const rumore = (x, y) => { let t = 0, a = .5, k = velo ? .02 : .035; for (let i = 0; i < 5; i++) { t += n(x * k + i * 11, y * k * (velo ? 3.2 : 1.25) + i * 7) * a; a *= .52; k *= 2.05; } return t; };
  const forma = velo ? (x, y) => .5 - Math.hypot((x - W / 2) / (W * .5), (y - H / 2) / (H * .5)) * .62 : (x, y) => { let m = 1 - Math.hypot((x - W / 2) / (W * .4), (y - H * .62) / (H * .3)); for (const [a, b, c, d] of gobbe) m = Math.max(m, 1 - Math.hypot((x - a) / c, (y - b) / d)); return Math.min(m, (H * .84 - y) / (H * .2)); };
  const denso = (x, y) => forma(x, y) * (velo ? .62 : .95) + (rumore(x, y) - .5) * (velo ? 1.35 : 1.1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const d = denso(i, j); if (d <= 0) continue; const orlo = Math.min(1, Math.min(i, W - i, j, H - j) / 8), a = Math.min(1, d / (velo ? .55 : .3)), l = Math.max(0, Math.min(1, .62 + (d - denso(i - 5, j - 6)) * 1.5 - (j / H - .45) * .85)), m = (j * W + i) * 4;
    for (let q = 0; q < 3; q++) img.data[m + q] = giu[q] + (su[q] - giu[q]) * l; img.data[m + 3] = 255 * a * a * (3 - 2 * a) * orlo * (velo ? .5 : .95);
  }
  g.putImageData(img, 0, 0); tela.className = 'nuvola'; return tela;
}

/** Un paesaggio fermo dentro un riquadro: per i luoghi della cura. Si ridipinge solo se cambia qualcosa. */
export function veduta(box, come, seme) {
  const w = box.clientWidth, h = box.clientHeight, key = [w, h, come.ora, come.tempo, come.afa].join(); if (!w || !h || box.dataset.chi === key) return; box.dataset.chi = key;
  const k = { ...come, seme, vista: w, larga: w, alta: h, terra: .56, sotto: 0, data: new Date() }, sopra = document.createElement('div'), tele = Object.fromEntries(['monti', 'boschi', 'collina', 'prato'].map((n) => [n, document.createElement('canvas')]));
  box.replaceChildren(sopra, ...Object.values(tele)); cielo(sopra, k); paesaggio(tele, k);
}

/** Il paesaggio come immagine sola, per i minigiochi. linea: dove comincia il prato. L'ora si capisce dalle tinte del gioco; un velo d'aria tiene lo sfondo indietro. */
/** grana: punti veri per ogni unità del gioco. Così l'immagine si copia punto per punto: più nitida e molto più leggera di una da ingrandire a ogni fotogramma. */
/** fuori: che tempo fa davvero. Le regole del gioco non cambiano, cambia solo il paesaggio. */
export async function quadro(w, h, linea, [su], giro = false, grana = Math.min(window.devicePixelRatio || 1, 2), fuori = '') {
  const [r, g0, b] = [1, 3, 5].map((i) => parseInt(su.slice(i, i + 2), 16)), lume = (r * .3 + g0 * .59 + b * .11) / 255, ora = lume < .32 && r <= b ? 'notte' : r > b * 1.12 ? 'sera' : 'giorno', tempo = { temporale: 'pioggia', pioggia: 'pioggia', neve: 'neve', nebbia: 'nebbia' }[fuori] ?? (ora === 'giorno' && b - r < 60 ? 'nuvole' : 'sereno');
  const k = { ora, tempo, afa: false, seme: Math.round(linea * 100), vista: w, larga: w, alta: h, terra: linea, sotto: 0, casa: -9, stagno: -9, data: new Date(), anello: giro };
  const tele = Object.fromEntries(['monti', 'boschi', 'collina', 'prato'].map((n) => [n, document.createElement('canvas')])), p = await paesaggio(tele, k), tela = document.createElement('canvas'), d = grana;
  tela.width = Math.round(w * d); tela.height = Math.round(h * d); const g = tela.getContext('2d'); g.scale(d, d); g.fillStyle = sfuma(g, 0, h * linea, [[0, p.cielo[0]], [.56, p.cielo[1]], [1, p.cielo[2]]]); g.fillRect(0, 0, w, h);
  if (ora === 'notte') { const n = dado(5); for (let i = 0; i < 90; i++) { g.fillStyle = css('#f4f6ff', .2 + n() * .6); const q = .5 + Math.pow(n(), 5) * 1.3; g.beginPath(); g.arc(n() * w, n() * h * linea * .8, q, 0, 7); g.fill(); } }
  for (const n of ['monti', 'boschi', 'collina', 'prato']) { const t = tele[n], larga = parseFloat(t.style.width), bordo = (larga - w) / 2, y = parseFloat(t.style.top), alto = parseFloat(t.style.height), q = t.width / larga;
    // Gli alberi che escono da un lato rientrano dall'altro.
    for (const [da, l, x] of giro ? [[bordo, w, 0], [bordo + w, bordo, 0], [0, bordo, w - bordo]] : [[0, larga, 0]]) g.drawImage(t, da * q, 0, l * q, t.height, x, y, l, alto);
    if (n === 'collina') { g.fillStyle = sfuma(g, h * (linea - .4), h * linea, [[0, css(p.foschia, 0)], [1, css(p.foschia, .26)]]); g.fillRect(0, 0, w, h); } }
  tela.dataset.cielo = p.cielo[0]; return tela;
}
/** Il prato visto dall'alto: solo erba e qualche fiore, senza orizzonte. */
export async function erbaDallAlto(w, h, grana = Math.min(window.devicePixelRatio || 1, 2), fuori = '') {
  const k = { ora: 'giorno', tempo: fuori === 'neve' ? 'neve' : 'sereno', afa: false, anno: stagione(new Date()), vista: w, larga: w, alta: h, terra: -.42, sotto: 0, casa: -9, stagno: -9 }, t = document.createElement('canvas'); await attimo(); await dipingi(t, 'prato', w, w, h, tavolozza(k), k);
  const tela = document.createElement('canvas'), d = grana; tela.width = Math.round(w * d); tela.height = Math.round(h * d); const g = tela.getContext('2d'); g.scale(d, d); g.drawImage(t, 0, parseFloat(t.style.top), parseFloat(t.style.width), parseFloat(t.style.height)); return tela;
}
