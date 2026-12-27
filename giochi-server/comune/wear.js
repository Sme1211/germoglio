// Quello che si aggiunge al corpo: dettagli di maschi e femmine, accessori per il meteo, ricordi della crescita.
import { f, lerp, circle, ellipse, line, shape, at, leaf, petals, star, heart } from './brush.js';

// ---------- dettagli di maschi e femmine ----------
export const bow = (x, y, s, fill, knot, rot = 0) => at(x, y, shape('M0 0C-6 -11 -17 -12 -18 -7C-19 -2 -19 4 -17 7C-14 11 -6 9 0 0C6 9 14 11 17 7C19 4 19 -2 18 -7C17 -12 6 -11 0 0Z', fill) + circle(0, 0, 4.6, knot), rot, s);

/** Disegna il dettaglio in coordinate del corpo: { sotto, sopra } rispetto al viso. */
export function sexDetail(detail, { h, seat: at7, faceY, gap, eyeR, c, grow, small = 1 }) {
  const s = lerp(.62, 1, grow) * small;
  const chin = Math.min(h * .84, faceY + eyeR + 21 * s);
  switch (detail) {
    case 'fiocco': return bow(at7(.12) * .72, h * .1, .82 * s, c.accent, c.accent2, 16);
    case 'fiore': return at(-at7(.14) * .82, h * .12, petals(5, 12, 5.2, c.accent2) + circle(0, 0, 4.2, c.heart), 0, s);
    case 'ciglia': return [-1, 1].map((d) => at(d * gap, faceY, line(`M${f(d * eyeR * .75)} ${f(-eyeR * .85)}l${d * 5} -5M${f(d * eyeR * 1.05)} ${f(-eyeR * .4)}l${d * 6.5} -2.6M${f(d * eyeR * .3)} ${f(-eyeR * 1.1)}l${d * 2.4} -6`, c.ink, 2.4))).join('');
    case 'orecchini': {
      // Scendono lungo il fianco finché non toccano più gli occhi.
      let t = .36; while (t < .56 && at7(t) - 9 * s < gap + eyeR) t += .02;
      return [-1, 1].map((d) => at(d * (at7(t) - 1), h * t, line('M0 -5V3', c.leafDark, 2.4) + circle(-3.4, 7, 4.2, c.accent) + circle(3.4, 7, 4.2, c.accent) + circle(0, 12, 4.2, c.accent), 0, s)).join('');
    }
    case 'collana': { const n = 9, r = Math.min(at7(.68), at7(.74)) * .92; return Array.from({ length: n }, (_, i) => { const p = (i / (n - 1)) * 2 - 1; return circle(p * r, h * .68 + (1 - p * p) * 13 * s, 4.1 * s, i % 2 ? c.accent : c.white); }).join(''); }
    case 'nastro': return line(`M${f(-at7(.13) * .95)} ${f(h * .13)}Q0 ${f(h * .13 + 9)} ${f(at7(.13) * .95)} ${f(h * .13)}`, c.accent, 6.5 * s) + bow(0, h * .13 + 4, .56 * s, c.accent, c.accent2);
    case 'papillon': return bow(0, chin, .84 * s, c.accent, c.accent2);
    case 'baffetti': return at(0, faceY + eyeR + 3.4, shape('M0 0C-4 -5 -13 -5 -17 2C-12 2 -8 6 0 1.6C8 6 12 2 17 2C13 -5 4 -5 0 0Z', c.leafDark), 0, s * .86);
    case 'sopracciglia': return [-1, 1].map((d) => at(d * gap, faceY - eyeR * 1.65, leaf(90, 21, 5.2, { leaf: c.leafDark }, false, -10.5, 0), d * 9, s)).join('');
    case 'cravatta': return at(0, chin - 5 * s, shape('M-5 0H5L3.4 7L8 25L0 33L-8 25L-3.4 7Z', c.accent, `stroke="${c.accent}" stroke-width="2.4" stroke-linejoin="round"`) + line('M-4.6 14L3.6 18M-6 21L5 26', c.accent2, 2.6) + shape('M-6 -2H6L3.6 7H-3.6Z', c.accent2), 0, Math.min(s * .92, (h * .95 - chin + 5 * s) / 34));
    case 'bretelle': return [-1, 1].map((d) => line(`M${f(d * at7(.55) * .8)} ${f(h * .56)}Q${f(d * at7(.7) * .66)} ${f(h * .72)} ${f(d * at7(.86) * .6)} ${f(h * .95)}`, c.accent, 6.5 * s) + circle(d * at7(.86) * .62, h * .87, 3.6 * s, c.white)).join('');
    case 'toppa': return at(at7(.76) * .5, h * .78, `<rect x="-9" y="-9" width="18" height="18" rx="4" fill="${c.accent}"/>` + line('M-9 -4H-13M-9 4H-13M9 -4H13M9 4H13M-4 -9V-13M4 -9V-13M-4 9V13M4 9V13', c.white, 2), -12, s);
    case 'farfalla': return at(at7(.12) * .74, h * .1, at(-6, -5, ellipse(0, 0, 7, 5.6, c.accent), 28) + at(6, -5, ellipse(0, 0, 7, 5.6, c.accent), -28) + ellipse(-4.6, 4, 4.8, 4.4, c.accent2) + ellipse(4.6, 4, 4.8, 4.4, c.accent2) + line('M0 -6V7M0 -6L-3 -11M0 -6L3 -11', c.ink, 2.2), 14, s);
    case 'coroncina': return at(0, h * .05, shape('M-17 5L-19 -9L-9 -2L0 -14L9 -2L19 -9L17 5Q0 10 -17 5Z', c.heart, `stroke="${c.heart}" stroke-width="2.6" stroke-linejoin="round"`) + circle(0, 1, 2.8, c.accent) + circle(-9, 2, 2, c.white) + circle(9, 2, 2, c.white), 0, s);
    case 'ciliegie': return at(-at7(.14) * .8, h * .1, line('M-5 5Q-3 -6 3 -9M6 6Q7 -4 3 -9', c.leafDark, 2.4) + leaf(70, 12, 4.4, c, false, 3, -9) + circle(-5, 7, 5, '#ff6b7d') + circle(6, 8, 5, '#ff6b7d') + circle(-6.6, 5.4, 1.4, c.white) + circle(4.4, 6.4, 1.4, c.white), 0, s);
    case 'ciondolo': return line(`M${f(-at7(.66) * .8)} ${f(h * .64)}Q0 ${f(h * .64 + 22 * s)} ${f(at7(.66) * .8)} ${f(h * .64)}`, c.white, 2.6) + heart(0, h * .64 + 15 * s, 6.4 * s, c.accent);
    case 'cappellino': return at(0, h * .035, shape(`M${f(-at7(.13) * .94)} 9C${f(-at7(.13) * .94)} -13 ${f(at7(.13) * .94)} -13 ${f(at7(.13) * .94)} 9Z`, c.accent) + shape(`M${f(at7(.13) * .2)} 6Q${f(at7(.13) + 14)} 4 ${f(at7(.13) + 17)} 13Q${f(at7(.13) * .7)} 11 ${f(at7(.13) * .2)} 12Z`, c.accent2) + circle(0, -8, 2.8, c.accent2));
    case 'monocolo': return at(gap, faceY, `<circle cx="0" cy="0" r="${f(eyeR * 1.55)}" fill="none" stroke="${c.heart}" stroke-width="2.8"/>` + line(`M${f(eyeR * 1.3)} ${f(eyeR * .9)}Q${f(eyeR * 2)} ${f(eyeR * 2.4)} ${f(eyeR * 1.1)} ${f(eyeR * 3.4)}`, c.heart, 1.8));
    case 'medaglia': return at(-at7(.72) * .46, h * .7, shape('M-6 -7H6L3 5H-3Z', c.accent) + circle(0, 9, 6.6, c.heart) + star(0, 9, 3.2, c.white), 0, s);
    case 'piuma': return at(-at7(.1) * .9, h * .1, shape('M2 5C-14 -6 -17 -24 -10 -36C1 -28 6 -12 2 5Z', c.accent) + line('M2 6Q-3 -14 -9 -30M-1 -8L-9 -12M-4 -17L-11 -21', c.accent2, 2.2), 0, s);
    case 'cerchietto': return line(`M${f(-at7(.2) * .98)} ${f(h * .2)}Q0 ${f(-h * .1)} ${f(at7(.2) * .98)} ${f(h * .2)}`, c.accent, 6 * s) + [-1, 1].map((d) => at(d * at7(.12) * .66, h * .06, circle(0, -5, 6.4, c.accent2) + circle(0, -5, 3, c.white), 0, s)).join('');
    case 'treccine': {
      // Seguono il fianco: sulle teste strette si aprono verso fuori, così il viso resta libero.
      const x = at7(.24) + 1, lean = Math.max(0, Math.min(52, Math.atan2(Math.max(at7(.5), gap + eyeR + 7) - x, h * .22) * 57.3));
      return [-1, 1].map((d) => at(d * x, h * .2, [0, 1, 2].map((i) => ellipse(d * i * 1.6, i * 8.4, 5.4 - i * .7, 5.4, i % 2 ? c.leaf : c.leafDark)).join('') + circle(d * 4.6, 22, 3, c.accent) + shape(`M${d * 4.6 - 3} 24H${d * 4.6 + 3}L${d * 5 + 4} 31H${d * 5 - 4}Z`, c.leaf), -d * lean, s * 1.24)).join('');
    }
    case 'spilla': return at(at7(.7) * .56, h * .7, petals(6, 10, 4, c.white) + circle(0, 0, 4.4, c.accent) + line('M-3 8L-6 17M3 8L6 17', c.accent, 3.4), 0, s);
    case 'gorgiera': return [-.86, -.58, -.29, 0, .29, .58, .86].map((p, i) => at(p * Math.min(at7(.68), at7(chin / h)), chin - 8 * s + (1 - p * p) * 8 * s, ellipse(0, 0, 5.8, 6.8, i % 2 ? c.accent2 : c.white) + line('M0 -3V3', c.accent, 1.6), -p * 26, s)).join('');
    case 'bombetta': return at(at7(.1) * .3, h * .015, shape('M-13 4C-14 -19 14 -19 13 4Z', c.leafDark) + line('M-19 5Q0 10 19 5', c.leafDark, 5.4) + line('M-12.4 0Q0 4 12.4 0', c.accent, 4), 10, s);
    case 'pizzetto': return at(0, faceY + eyeR + 12.4 * lerp(.8, 1, s), shape('M-6 -3Q0 1 6 -3Q6 7 0 12Q-6 7 -6 -3Z', c.leafDark), 0, s * .8);
    case 'bandana': return line(`M${f(-at7(.17) * .97)} ${f(h * .16)}Q0 ${f(h * .16 + 7)} ${f(at7(.17) * .97)} ${f(h * .16)}`, c.accent, 8.4 * s) + [-.5, 0, .5].map((p) => circle(p * at7(.17), h * .16 + (1 - p * p) * 3.6, 1.7 * s, c.white)).join('') + at(at7(.17) * .98, h * .16, shape('M0 0L13 -5L11 3ZM0 0L10 10L3 11Z', c.accent, `stroke="${c.accent}" stroke-width="3" stroke-linejoin="round"`), 0, s);
    case 'stella da sceriffo': return at(-at7(.74) * .46, h * .75, star(0, 0, 9.5, c.heart) + [0, 72, 144, 216, 288].map((a) => at(0, 0, circle(0, -11, 2.4, c.heart), a)).join('') + circle(0, 0, 3.6, c.white), -8, s);
    default: return '';
  }
}


// ---------- accessori per il meteo ----------
/** Ombrello: 0,0 è la mano, il telo sta sopra a destra. Quattro teli diversi. */
export const CLOTH = 'M-36 6C-34 -24 34 -24 36 6Q30 0 24 6Q18 0 12 6Q6 0 0 6Q-6 0 -12 6Q-18 0 -24 6Q-30 0 -36 6Z';
export const CANOPY = [
  (c) => shape(CLOTH, c.accent) + shape('M-12 6C-12 -10 -6 -17 0 -17C6 -17 12 -10 12 6Q6 0 0 6Q-6 0 -12 6Z', c.white) + circle(0, -18, 3, '#8a5f3c'),
  (c) => shape(CLOTH, c.accent) + [[-22, -3], [-10, -10], [0, -1], [11, -11], [22, -3]].map(([x, y]) => circle(x, y, 3.6, c.white)).join('') + circle(0, -18, 3, '#8a5f3c'),
  (c) => shape('M-34 9C-36 -34 36 -34 34 9Q0 16 -34 9Z', '#d5f0fb', 'opacity=".62"') + line('M-34 9C-36 -34 36 -34 34 9M-12 11C-13 -10 -6 -23 0 -23C6 -23 13 -10 12 11', c.accent, 2.8) + circle(0, -25, 3, c.accent),
  (c) => shape('M-38 7C-36 -32 36 -32 38 7Q0 -1 -38 7Z', '#ff7d6b') + ellipse(-17, -7, 6, 4.6, '#fffaf0') + ellipse(3, -15, 7, 4.8, '#fffaf0') + ellipse(20, -4, 5.4, 4, '#fffaf0'),
  (c) => shape('M-40 8C-34 -18 4 -36 38 -10Q36 6 20 5Q-8 -2 -40 8Z', c.leaf) + line('M-36 6C-18 -8 6 -14 32 -8M-14 -4L-10 -16M4 -9L10 -20M4 -9L12 0', c.leafDark, 2.6),
  (c) => shape('M-36 6C-34 -24 34 -24 36 6Q0 -2 -36 6Z', c.accent) + [[-27, 3, -17, -13], [-8, 1, -5, -16], [10, 1, 7, -16], [28, 3, 18, -13]].map(([a, b, x, y]) => line(`M${a} ${b}L${x} ${y}`, c.white, 5)).join('') + circle(0, -18, 3, '#8a5f3c'),
];
export const umbrella = (c, tall, s = 1, lean = 9, style = 0) => line(`M0 8V${f(-tall)}M0 8q0 7 -6 6`, '#8a5f3c', 4) + at(-7, -tall, CANOPY[style](c), lean, s);
/** Berretto di lana: 0,0 è la cima della testa, r la mezza larghezza della testa a quell'altezza. */
export const beanie = (c, r, deep, style = 0) => {
  const wool = shape(`M${f(-r)} ${f(deep)}C${f(-r)} ${f(-deep * .95)} ${f(r)} ${f(-deep * .95)} ${f(r)} ${f(deep)}Z`, c.accent)
  + line(`M${f(-r * .45)} ${f(deep * .5)}V${f(-deep * .1)}M0 ${f(deep * .5)}V${f(-deep * .3)}M${f(r * .45)} ${f(deep * .5)}V${f(-deep * .1)}`, c.accent2, 2.6)
  + line(`M${f(-r)} ${f(deep)}Q0 ${f(deep + 5)} ${f(r)} ${f(deep)}`, c.white, 8);
  if (style === 1) return wool + circle(0, -deep * .78, 6.4, c.white);
  if (style === 2) return wool + [-1, 1].map((d) => shape(`M${f(d * r * .92)} ${f(deep * .7)}L${f(d * r * 1.08)} ${f(deep * 2.3)}Q${f(d * r * .86)} ${f(deep * 2.7)} ${f(d * r * .7)} ${f(deep * 2)}Z`, c.accent2)).join('');
  if (style === 3) return shape(`M${f(-r * .8)} ${f(deep * .2)}Q${f(-r * .1)} ${f(-deep * 1.7)} ${f(r * .9)} ${f(-deep * 1.5)}Q${f(r * .5)} ${f(-deep * .6)} ${f(r * .84)} ${f(deep * .3)}Z`, c.accent) + wool + circle(r * .92, -deep * 1.45, 5.4, c.white);
  if (style === 4) return shape(`M${f(-r * .86)} ${f(deep * .4)}C${f(-r * .9)} ${f(-deep * 1.1)} ${f(r * .9)} ${f(-deep * 1.1)} ${f(r * .86)} ${f(deep * .4)}Z`, c.accent) + Array.from({ length: 7 }, (_, i) => { const p = (i / 6) * 2 - 1; return circle(p * r * .94, deep * .8 + (1 - p * p) * 4, r * .24, i % 2 ? '#c99a6c' : '#b98757'); }).join('');
  if (style === 5) return [-1, 1].map((d) => circle(d * r * .62, -deep * .42, r * .27, c.accent) + circle(d * r * .62, -deep * .42, r * .14, c.accent2)).join('') + wool;
  return wool;
};
export const LENS = [
  (R) => `M${f(-R)} ${f(-R * .72)}H${f(R)}C${f(R)} ${f(R * 1.1)} ${f(-R)} ${f(R * 1.1)} ${f(-R)} ${f(-R * .72)}Z`,
  (R) => `M${f(-R)} 0A${f(R)} ${f(R)} 0 1 0 ${f(R)} 0A${f(R)} ${f(R)} 0 1 0 ${f(-R)} 0Z`,
  (R) => `M${f(-R)} ${f(-R * .7)}H${f(R)}Q${f(R * .9)} ${f(R * .5)} ${f(R * .1)} ${f(R)}Q${f(-R * .9)} ${f(R * .8)} ${f(-R)} ${f(-R * .7)}Z`,
  (R) => `M${f(-R * .9)} ${f(-R * .8)}H${f(R * .9)}V${f(R * .8)}H${f(-R * .9)}Z`,
];
export const sunglasses = (gap, r, style = 0) => {
  const R = r * 1.55, dark = '#23262e';
  const flat = style < 2 || style > 3;
  const lens = flat ? shape(LENS[style < 2 ? style : style - 2](R), style === 4 ? '#4a6d8c' : dark, `stroke="${style === 4 ? '#e8b64c' : dark}" stroke-width="2.4" stroke-linejoin="round"`) : style === 2 ? heart(0, R * .1, R * 1.02, '#e2557a') : star(0, 0, R * 1.18, '#f2a93b');
  const frame = style === 4 ? '#e8b64c' : flat ? dark : style === 2 ? '#e2557a' : '#f2a93b';
  return line(`M${f(-gap - R)} -2L${f(-gap - R - 7)} -5M${f(gap + R)} -2L${f(gap + R + 7)} -5M${f(-gap + R * .8)} -3Q0 -7 ${f(gap - R * .8)} -3`, frame, 3.4)
    + [-1, 1].map((d) => at(d * gap, 0, lens + line(`M${f(-R * .5)} ${f(-R * .3)}L${f(-R * .1)} ${f(R * .25)}`, flat ? '#7d8796' : '#fff3d6', 2.6))).join('');
};
/** Sciarpa per il freddo e per il vento: w è la mezza larghezza del collo. */
export const scarf = (c, w, y, s, style = 0) => {
  const band = (fill, wide) => line(`M${f(-w)} ${f(y - 9 * s)}Q0 ${f(y + 23 * s)} ${f(w)} ${f(y - 9 * s)}`, fill, wide * s);
  const tail = (fill, x) => line(`M${f(x)} ${f(y + 9 * s)}V${f(y + 28 * s)}`, fill, 10 * s);
  if (style === 1) return band(c.accent, 12) + tail(c.accent, w * .46) + [0, 1].map((i) => line(`M${f(w * .46 - 5 * s)} ${f(y + (17 + i * 7) * s)}h${f(10 * s)}`, c.white, 3 * s)).join('') + [-.6, -.15, .2].map((p) => circle(p * w, y + (1 - p * p) * 7.5 * s, 2 * s, c.white)).join('');
  if (style === 2) return band(c.accent2, 15) + band(c.accent, 5) + circle(-w * .4, y + 20 * s, 6 * s, c.white) + circle(-w * .14, y + 23 * s, 6 * s, c.white) + line(`M${f(-w * .3)} ${f(y + 6 * s)}L${f(-w * .4)} ${f(y + 16 * s)}M${f(-w * .24)} ${f(y + 6 * s)}L${f(-w * .14)} ${f(y + 18 * s)}`, c.accent, 2.4 * s);
  if (style === 3) return band(c.accent, 14) + tail(c.accent, w * .4) + line(`M${f(-w * .96)} ${f(y - 10 * s)}Q0 ${f(y + 18 * s)} ${f(w * .96)} ${f(y - 10 * s)}`, c.accent2, 2.4 * s) + [-.7, -.35, 0, .35, .7].map((p) => line(`M${f(p * w)} ${f(y + (1 - p * p) * 7 * s - 6 * s)}v${f(12 * s)}`, c.accent2, 2.4 * s)).join('') + line(`M${f(w * .4 - 4 * s)} ${f(y + 21 * s)}h${f(8 * s)}M${f(w * .4)} ${f(y + 12 * s)}v${f(18 * s)}`, c.accent2, 2.2 * s);
  if (style === 4) return line(`M${f(-w * .88)} ${f(y - 6 * s)}Q0 ${f(y + 20 * s)} ${f(w * .88)} ${f(y - 6 * s)}`, c.accent2, 17 * s) + [-.8, -.55, -.28, 0, .28, .55, .8].map((p) => line(`M${f(p * w)} ${f(y + (1 - p * p) * 7 * s - 8 * s)}v${f(15 * s)}`, c.accent, 2 * s, 'opacity=".55"')).join('');
  return band(c.accent, 12) + tail(c.accent, -w * .46) + line(`M${f(-w * .46 - 4 * s)} ${f(y + 32 * s)}v${f(4 * s)}M${f(-w * .46)} ${f(y + 32 * s)}v${f(4 * s)}M${f(-w * .46 + 4 * s)} ${f(y + 32 * s)}v${f(4 * s)}`, c.accent2, 2.4 * s);
};
/** Ventaglio per il caldo: 0,0 è la mano. */
export const fan = (c, s, style = 0) => at(0, 0, style === 1
  ? line('M0 4V-10', '#8a5f3c', 4.4) + circle(0, -24, 16, c.white) + circle(0, -24, 11, c.accent) + circle(0, -24, 5, c.white)
  : style === 2 ? line('M0 4V-8', c.leafDark, 4.4) + [-60, -30, 0, 30, 60].map((r) => leaf(r, 34, 8, c, true, 0, -6)).join('')
    : style === 3 ? line('M0 4V-14', '#8a5f3c', 4.4) + at(0, -24, petals(7, 21, 7, c.accent) + circle(0, 0, 7, c.heart))
    : style === 4 ? line('M0 4V-16', '#8a5f3c', 4) + at(0, -22, [0, 90, 180, 270].map((a, i) => at(0, 0, shape('M0 0V-20Q13 -18 11 -8Z', i % 2 ? c.accent2 : c.accent), a)).join('') + circle(0, 0, 4, c.white))
    : shape('M0 3L-25 -21Q0 -46 25 -21Z', c.accent) + line('M0 2L-15 -29M0 2V-33M0 2L15 -29', c.accent2, 2.6) + circle(0, 1, 3.4, '#8a5f3c'), 12, s);

// ---------- ricordi della crescita: un segno per ogni tendenza, ognuno al suo posto ----------
export function accessories(axes, style, { w, hand, headW, h, topY, neckW, c }) {
  const back = [], front = [];
  const has = (a, n = 0) => axes.includes(a) && (style[a] ?? 0) === n;
  const wood = '#9c6d45';
  if (has('luna')) back.push(`<g class="luna">${shape(`M${f(w + 26)} ${f(topY - 26)}A21 21 0 1 0 ${f(w + 42)} ${f(topY + 9)}A17 17 0 0 1 ${f(w + 26)} ${f(topY - 26)}Z`, '#ffe6a3')}${star(-w - 24, topY - 8, 5, '#ffe6a3')}${star(-w - 6, topY - 34, 3.4, '#ffe6a3')}</g>`);
  if (has('energia')) {
    const y = h * .34;
    back.push(`<rect x="${f(-w - 17)}" y="${f(y)}" width="${f(w)}" height="${f(h * .46)}" rx="13" fill="#c07f52"/>`
      + shape(`M${f(-w - 17)} ${f(y + 13)}q0 -13 13 -13h${f(w)}v${f(h * .2)}h${f(-w)}q-13 0 -13 -8Z`, '#9c5f3a')
      + circle(-w - 4, y + h * .2, 3.2, '#ffd166')
      + `<rect x="${f(-w - 13)}" y="${f(y - 17)}" width="${f(w)}" height="18" rx="9" fill="#7fb2a6"/>` + circle(-w - 4, y - 8, 9, '#a5d2c7') + circle(-w - 4, y - 8, 4, '#7fb2a6'));
    front.push([-1, 1].map((s) => line(`M${f(s * neckW * .74)} ${f(h * .66)}Q${f(s * neckW * .66)} ${f(h * .76)} ${f(s * neckW * .84)} ${f(h * .85)}`, '#9c5f3a', 5.5)).join(''));
  }
  if (has('calma')) front.push(line(`M${f(-neckW)} ${f(h * .7)}Q0 ${f(h * .7 + 17)} ${f(neckW)} ${f(h * .7)}`, '#f6efe0', 12) + line(`M${f(neckW * .48)} ${f(h * .7 + 11)}V${f(h * .7 + 33)}`, '#f6efe0', 12) + line(`M${f(neckW * .48 - 5)} ${f(h * .7 + 28)}H${f(neckW * .48 + 5)}`, '#7fb2a6', 4));
  if (has('compagnia')) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const p = (i / (n - 1)) * 2 - 1;
      front.push(at(p * headW * .92, h * .1 + p * p * h * .09, petals(5, 9.5, 4.2, i % 2 ? '#ff9db0' : '#fff3d6') + circle(0, 0, 3.4, i % 2 ? '#fff3d6' : '#f7b538')));
    }
  }
  if (has('armonia')) for (let i = 0; i < 6; i++) {
    const p = (i / 5) * 2 - 1;
    front.push(at(p * headW * .92, h * .1 + p * p * h * .09, petals(5, 9, 4, ['#ff9aa8', '#ffc98a', '#fff0a0', '#a8e6b0', '#9cd3f5', '#c9b1f2'][i]) + circle(0, 0, 3.2, '#fffaf0')));
  }
  if (has('altitudine')) front.push(line(`M${f(hand + 13)} ${f(h + 2)}V${f(h * .16)}`, wood, 5) + shape(`M${f(hand + 15)} ${f(h * .16)}L${f(hand + 42)} ${f(h * .16 + 10)}L${f(hand + 15)} ${f(h * .16 + 21)}Z`, '#ff7d5c', 'stroke="#ff7d5c" stroke-width="3" stroke-linejoin="round"'));
  if (has('casa')) front.push(at(-hand - 14, h * .73, `<g class="lanterna">${circle(0, 13, 25, '#ffd166', 'opacity=".2"')}${line('M-6 0A6 7 0 0 1 6 0', '#6d5033', 3)}${shape('M-9 1H9L11 24H-11Z', '#ffdf8c', 'stroke="#6d5033" stroke-width="3.4" stroke-linejoin="round"')}${ellipse(0, 14, 3.4, 5.4, '#ff9b42')}</g>`));
  if (has('luna', 1)) back.push(`<g class="luna">${circle(w + 30, topY - 10, 14, '#c9b1f2')}${line(`M${f(w + 8)} ${f(topY - 2)}Q${f(w + 32)} ${f(topY + 6)} ${f(w + 52)} ${f(topY - 20)}`, '#ffe6a3', 4)}${circle(w + 25, topY - 15, 3.4, '#e4d6fb')}${star(-w - 20, topY - 10, 5, '#ffe6a3')}</g>`);
  if (has('luna', 2)) back.push(`<g class="luna">${line(`M${f(w + 8)} ${f(topY - 34)}L${f(w + 26)} ${f(topY - 14)}M${f(w + 20)} ${f(topY - 38)}L${f(w + 32)} ${f(topY - 22)}M${f(w + 4)} ${f(topY - 20)}L${f(w + 20)} ${f(topY - 6)}`, '#ffe6a3', 3.4, 'opacity=".6"')}${star(w + 34, topY - 5, 12, '#ffe6a3')}${star(-w - 22, topY - 16, 4, '#ffe6a3')}</g>`);
  if (has('energia', 1)) back.push(line(`M${f(w * .3)} ${f(h * .72)}L${f(-w - 20)} ${f(h * .1)}`, wood, 5) + at(-w - 20, h * .1, circle(0, 12, 17, '#ff7d5c') + shape('M-4 -4L-13 -13L-2 -9L4 -15L5 -4Z', '#ff7d5c') + circle(-7, 9, 2.6, '#ffe6c9') + circle(5, 6, 2.6, '#ffe6c9') + circle(2, 18, 2.6, '#ffe6c9')));
  if (has('energia', 2)) front.push(line(`M${f(neckW * .8)} ${f(h * .58)}Q0 ${f(h * .78)} ${f(-neckW * .86)} ${f(h * .8)}`, '#7c5232', 4) + at(-neckW * .86, h * .76, '<rect x="-9" y="0" width="18" height="22" rx="7" fill="#7fb2a6"/><rect x="-5" y="-6" width="10" height="8" rx="3" fill="#f6efe0"/>' + line('M-5 9H5', '#a5d2c7', 3)));
  if (has('calma', 1)) front.push(Array.from({ length: 9 }, (_, i) => { const p = (i / 8) * 2 - 1; return circle(p * neckW * .92, h * .69 + (1 - p * p) * 15, i === 4 ? 6.4 : 4.6, i === 4 ? '#7fb2a6' : i % 2 ? '#c79a6b' : '#9c6d45'); }).join(''));
  if (has('calma', 2)) front.push(line(`M${f(-neckW * .94)} ${f(h * .7)}Q0 ${f(h * .7 + 15)} ${f(neckW * .94)} ${f(h * .7)}`, '#e2786a', 6) + at(0, h * .7 + 12, shape('M-8 8Q-8 -4 0 -4T8 8Z', '#ffd166') + circle(0, 9, 3, '#9c5f3a')));
  if (has('compagnia', 1)) front.push(at(w * .3, h * .07, shape('M-13 5L2 -32L15 5Q1 10 -13 5Z', '#ff9db0') + line('M-8 -3L10 -5M-3 -14L7 -16', '#fff3d6', 3.4) + circle(2, -33, 5, '#f7b538'), 16));
  if (has('compagnia', 2)) front.push(line(`M${f(-neckW * .95)} ${f(h * .66)}Q0 ${f(h * .66 + 18)} ${f(neckW * .95)} ${f(h * .66)}`, '#fff3d6', 2.6) + [-.72, -.36, 0, .36, .72].map((p, i) => at(p * neckW * .95, h * .66 + (1 - p * p) * 9, shape('M-6 0H6L0 12Z', ['#ff9db0', '#f7b538', '#7fb2a6', '#9cd3f5', '#ff7d5c'][i]), -p * 14)).join(''));
  if (has('altitudine', 1)) front.push(line(`M${f(hand + 13)} ${f(h + 2)}V${f(h * .2)}Q${f(hand + 13)} ${f(h * .06)} ${f(hand + 24)} ${f(h * .1)}`, wood, 5.4) + leaf(48, 15, 6, c, false, hand + 14, h * .32) + line(`M${f(hand + 9)} ${f(h * .5)}H${f(hand + 17)}`, '#ff7d5c', 4));
  if (has('altitudine', 2)) front.push(line(`M${f(hand + 12)} ${f(h * .68)}Q${f(hand + 34)} ${f(h * .4)} ${f(hand + 30)} ${f(h * .02)}`, '#f6efe0', 2) + at(hand + 32, h * .02 - 16, shape('M0 -20L15 0L0 22L-15 0Z', '#9cd3f5') + shape('M0 -20L15 0H0ZM0 22L-15 0H0Z', '#ff9db0') + line('M0 22Q-8 30 0 36T0 46', '#f7b538', 2.6), 16));
  if (has('casa', 1)) front.push(at(-hand - 11, h * .72, line('M-10 5Q-19 6 -17 13T-8 18', '#f6efe0', 4) + shape('M-11 0H11L9 21Q0 25 -9 21Z', '#f6efe0') + heart(0, 11, 4.4, '#ff7d5c') + line('M-4 -5Q-8 -10 -4 -15M4 -5Q0 -10 4 -15', '#e8eee9', 2.6, 'opacity=".8"')));
  if (has('casa', 2)) front.push(at(-hand - 12, h * .72, line('M-9 9L-21 -3M-24 0L-18 -6', '#7fb2a6', 4.4) + line('M6 2Q20 4 9 18', '#5f968a', 4) + shape('M-9 1H9L11 22H-11Z', '#7fb2a6') + line('M-9 8H10', '#a5d2c7', 3)));
  if (has('energia', 3)) front.push(line(`M${f(-neckW * 1.02)} ${f(h * .74)}Q0 ${f(h * .74 + 12)} ${f(neckW * 1.02)} ${f(h * .74)}`, '#7c5232', 4) + at(neckW * .2, h * .76, shape('M-13 0H13Q14 15 0 16Q-14 15 -13 0Z', '#ff9d5c') + line('M-9 5H9', '#fff3d6', 2.6)));
  if (has('energia', 4)) front.push(line(`M${f(-neckW * .8)} ${f(h * .64)}Q0 ${f(h * .64 + 24)} ${f(neckW * .8)} ${f(h * .64)}`, '#7c5232', 2.8) + at(0, h * .64 + 17, circle(0, 0, 8.6, '#e8b64c') + circle(0, 0, 6.2, '#fffaf0') + shape('M0 -5L2 0H-2Z', '#ff5f5f') + shape('M0 5L2 0H-2Z', '#5b6b78'), 24));
  if (has('altitudine', 3)) front.push(line(`M${f(hand + 13)} ${f(h + 2)}V${f(h * .2)}`, wood, 5) + shape(`M${f(hand - 4)} ${f(h * .2 + 8)}Q${f(hand + 8)} ${f(h * .2 - 7)} ${f(hand + 32)} ${f(h * .2 - 1)}Q${f(hand + 14)} ${f(h * .2 + 1)} ${f(hand - 4)} ${f(h * .2 + 8)}Z`, '#9fb0bd', 'stroke="#9fb0bd" stroke-width="2.6" stroke-linejoin="round"'));
  if (has('altitudine', 4)) front.push(line(`M${f(hand + 12)} ${f(h * .66)}Q${f(hand + 18)} ${f(h * .3)} ${f(hand + 24)} ${f(h * .1)}`, '#f6efe0', 2) + at(hand + 25, h * .1 - 20, ellipse(0, 0, 14, 17, '#ff8fa3') + shape('M-4 20H4L0 15Z', '#ff8fa3') + line('M-7 -5Q-6 -11 -1 -12', '#ffd3dc', 3)));
  if (has('luna', 3)) back.push(`<g class="luna">${[[w + 22, topY - 14], [w + 38, topY + 14], [-w - 22, topY - 4], [-w - 8, topY - 30], [w + 6, topY - 36]].map(([x, y]) => circle(x, y, 7.5, '#e9ff8f', 'opacity=".3"') + circle(x, y, 3.2, '#e9ff8f')).join('')}</g>`);
  if (has('luna', 4)) back.push(`<g class="luna">${circle(w + 18, topY - 8, 9, '#dfe7f2')}${circle(w + 32, topY - 14, 11, '#dfe7f2')}${circle(w + 44, topY - 6, 8, '#dfe7f2')}${ellipse(w + 31, topY - 3, 18, 6, '#dfe7f2')}${star(w + 27, topY + 14, 5, '#ffe6a3')}${star(-w - 18, topY - 14, 4, '#ffe6a3')}</g>`);
  if (has('calma', 3)) front.push(line(`M${f(-neckW * .82)} ${f(h * .66)}Q0 ${f(h * .66 + 22)} ${f(neckW * .82)} ${f(h * .66)}`, '#7c5232', 2.8) + at(0, h * .66 + 16, shape('M-7 -3Q0 -10 7 -3Q9 7 0 10Q-9 7 -7 -3Z', '#8fa7b8') + line('M-3 -2Q-4 2 -2 5', '#c4d3de', 2.4)));
  if (has('calma', 4)) front.push(line(`M${f(-neckW * .92)} ${f(h * .69)}Q0 ${f(h * .69 + 17)} ${f(neckW * .92)} ${f(h * .69)}`, '#f6efe0', 2.6) + [-.7, -.35, 0, .35, .7].map((p, i) => at(p * neckW * .92, h * .69 + (1 - p * p) * 8.5, shape('M0 -3Q-9 1 -6 8Q0 12 6 8Q9 1 0 -3Z', i % 2 ? '#ffd3c2' : '#fff3d6') + line('M0 0V7M-2 1L-3 7M2 1L3 7', '#e0a68f', 1.3), -p * 14)).join(''));
  if (has('compagnia', 3)) front.push(Array.from({ length: 9 }, (_, i) => { const p = (i / 8) * 2 - 1; return at(p * neckW * .95, h * .67 + (1 - p * p) * 13, petals(5, 8, 3.6, ['#ff9db0', '#ffd166', '#fff3d6'][i % 3]) + circle(0, 0, 2.6, '#f7b538')); }).join(''));
  if (has('compagnia', 4)) front.push(line(`M${f(-w * .72)} ${f(h * .17)}Q0 ${f(h * .04)} ${f(w * .72)} ${f(h * .17)}`, '#9cd3f5', 5) + [-.6, -.2, .2, .6].map((p) => star(p * w * .72, h * .1 + p * p * h * .06, 5, '#ffd166')).join(''));
  if (has('casa', 3)) front.push(at(-hand - 17, h * .53, `<g class="lanterna">${circle(0, -4, 17, '#ffd166', 'opacity=".22"')}<rect x="-6" y="3" width="12" height="17" rx="3" fill="#fff3d6"/>${line('M0 3V-1', '#6d5033', 2)}${shape('M0 -13C5 -7 5 -2 0 -1C-5 -2 -5 -7 0 -13Z', '#ff9b42')}${ellipse(0, 21, 12, 4, '#7fb2a6')}</g>`));
  if (has('casa', 4)) front.push(at(-hand - 13, h * .73, shape('M0 3Q-9 -3 -17 0V19Q-9 16 0 21Z', '#ff8b6b') + shape('M0 3Q9 -3 17 0V19Q9 16 0 21Z', '#ff8b6b') + shape('M0 2Q-8 -5 -14 -2V15Q-8 13 0 18Z', '#fffaf0') + shape('M0 2Q8 -5 14 -2V15Q8 13 0 18Z', '#fffaf0') + line('M-10 3L-4 5M-10 8L-4 10M4 5L10 3M4 10L10 8', '#c7b79a', 1.8), -8));
  if (has('armonia', 1)) front.push(Array.from({ length: 11 }, (_, i) => { const p = (i / 10) * 2 - 1; return circle(p * neckW * .94, h * .68 + (1 - p * p) * 15, 4.6, ['#ff9aa8', '#ffc98a', '#fff0a0', '#a8e6b0', '#9cd3f5', '#c9b1f2'][i % 6]); }).join(''));
  if (has('armonia', 2)) back.push(['#ff9aa8', '#ffc98a', '#fff0a0', '#a8e6b0', '#9cd3f5', '#c9b1f2'].map((k, i) => line(`M${f(-w - 34 + i * 5)} ${f(topY + 34)}A${f(w + 34 - i * 5)} ${f(w + 34 - i * 5)} 0 0 1 ${f(w + 34 - i * 5)} ${f(topY + 34)}`, k, 5)).join(''));
  return [back.join(''), front.join('')];
}

