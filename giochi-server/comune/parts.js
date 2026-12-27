// Le parti del corpo: ogni elenco è un gene, ogni voce una variante. I nomi stanno in names.js.
// Le varianti nuove si aggiungono solo in fondo, così chi è già nato non cambia.
import { f, lerp, smooth, circle, ellipse, line, shape, at, leaf, petals, star, heart } from './brush.js';

// ---------- corpo ----------
// Mezze larghezze a cinque altezze, dall'alto al basso.
export const BODIES = [
  [.46, .88, 1, .92, .52], [.34, .62, .86, 1, .7], [.5, .94, 1, .78, .42], [.3, .7, .98, 1, .56],
  [.58, .96, 1, .98, .7], [.44, .76, .8, .92, .84], [.24, .54, .9, 1, .62], [.68, .92, .95, .95, .74],
  [.5, .8, .7, 1, .7], [.6, .86, .88, .88, .66], [.7, 1, .9, .74, .46], [.4, .82, 1, 1, .84],
  [.8, .98, .98, 1, .86], [.36, .56, .7, .9, 1], [.42, .74, 1, 1, .94], [.3, .42, .8, 1, .72],
  [.86, 1, .72, .62, .54], [.52, .86, .98, 1, .72], [.62, .98, 1, .78, .4], [.5, .84, .94, 1, .74],
  [.8, 1, .86, .58, .5], [.46, .52, .64, 1, .82], [.74, 1, .84, .92, .6], [.56, .86, .92, .96, .98], [.82, .93, .94, .94, .88],
];
export const LEVELS = [.07, .27, .5, .74, .945];

export function halfWidth(shape, t) {
  if (t <= LEVELS[0]) return shape[0];
  for (let i = 1; i < 5; i++) if (t <= LEVELS[i]) return lerp(shape[i - 1], shape[i], (t - LEVELS[i - 1]) / (LEVELS[i] - LEVELS[i - 1]));
  return shape[4];
}

/** Forme con il contorno speciale; le altre seguono solo le cinque larghezze. */
export const OUTLINE = { 17: 'nuvola', 18: 'cuore', 19: 'rotolini', 23: 'fantasmino' };
export function bodyPath(profile, w, h, kind, amount = 1) {
  const outline = amount > .1 && OUTLINE[kind];
  const right = LEVELS.map((t, i) => [profile[i] * w, t * h]);
  if (outline === 'nuvola' || outline === 'rotolini') {
    // Archi tondi tra un punto e l'altro: bitorzoli morbidi, mai spigoli.
    const levels = outline === 'nuvola' ? [.13, .37, .62, .85] : [.08, .36, .66, .94];
    const inset = 1 - (outline === 'nuvola' ? .1 : .13) * amount;
    const side = levels.map((t) => [halfWidth(profile, t) * w * inset, t * h]);
    const ring = [...side.map(([x, y]) => [-x, y]).reverse(), ...side]; // da in basso a sinistra, in senso orario
    const puff = lerp(1.9, outline === 'nuvola' ? .62 : .66, amount);
    const arc = (a, b, k) => `A${f(Math.hypot(b[0] - a[0], b[1] - a[1]) * k)} ${f(Math.hypot(b[0] - a[0], b[1] - a[1]) * k)} 0 0 1 ${f(b[0])} ${f(b[1])}`;
    let d = `M${f(ring[0][0])} ${f(ring[0][1])}`;
    for (let i = 1; i < ring.length; i++) d += arc(ring[i - 1], ring[i], i === 4 ? .62 : puff);
    return `${d}Q${f(ring.at(-1)[0])} ${f(h)} ${f(ring.at(-1)[0] * .7)} ${f(h)}H${f(ring[0][0] * .7)}Q${f(ring[0][0])} ${f(h)} ${f(ring[0][0])} ${f(ring[0][1])}Z`;
  }
  if (outline === 'fantasmino') {
    const hem = [[.98, .97], [.66, 1], [.34, .92], [0, 1]].map(([x, t]) => [x * w * profile[4], lerp(h, h * t, amount)]);
    const half = [...right.slice(0, 4), ...hem];
    return smooth([[0, 0], ...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])]);
  }
  let top = 0;
  if (outline === 'cuore') { top = h * .085 * amount; right.splice(0, 1, [w * .2, lerp(0, h * .012, amount)], [w * .42, lerp(h * .02, -h * .012, amount)], [w * .76, h * .09]); }
  return smooth([[0, top], ...right, [0, h], ...right.slice().reverse().map(([x, y]) => [-x, y])]);
}

// ---------- ciuffi: il punto 0,0 è la cima della testa ----------
export const stem = (h, c, bend = 0) => line(`M0 4Q${bend} ${f(-h * .5)} 0 ${f(-h)}`, c.leafDark, 5);
export const sideLeaves = (c, y = -4) => leaf(-62, 24, 9, c, true, 0, y) + leaf(62, 24, 9, c, true, 0, y);
export const FLOWERS = new Set([8, 9, 10, 11, 12, 13, 14, 21, 26, 30, 33, 36, 37, 38]);

export const TOPS = [
  (c) => leaf(-34, 46, 17, c) + leaf(34, 46, 17, c),
  (c) => leaf(14, 62, 24, c),
  (c) => leaf(-52, 38, 14, c) + leaf(52, 38, 14, c) + leaf(0, 54, 17, c),
  (c) => stem(20, c) + at(0, -20, [-90, 0, 90].map((r) => at(0, 0, heart(0, -14, 13, c.leaf), r)).join('') + circle(0, 0, 3, c.leafDark)),
  (c) => at(0, 2, heart(0, -17, 15, c.leaf), -42) + at(0, 2, heart(0, -17, 15, c.leaf), 42),
  (c) => [[-1, 34], [1, 34], [0, 50]].map(([d, h]) => line(d ? `M0 3C${d * 6} ${-h * .5} ${d * 16} ${-h} ${d * 27} ${-h + 4}C${d * 34} ${-h + 12} ${d * 24} ${-h + 20} ${d * 21} ${-h + 11}` : `M0 3C-5 -20 -4 -44 8 -47C18 -48 18 -34 9 -36`, d ? c.leaf : c.leafDark, 6.5)).join(''),
  (c) => [-48, -25, 0, 24, 47].map((r, i) => leaf(r, 32 + (i % 2) * 10 + (i === 2 ? 14 : 0), 7, c, false)).join(''),
  (c) => stem(26, c, 5) + at(0, -26, [-105, -62, -20, 22, 64, 106].map((r) => leaf(r, 36, 9, c)).join('')),
  (c) => stem(28, c, -4) + sideLeaves(c) + petals(9, 25, 7, c.accent2, -32) + circle(0, -32, 9.5, c.heart),
  (c) => stem(27, c) + sideLeaves(c) + shape('M-19 -46C-20 -18 20 -18 19 -46L9 -36L0 -51L-9 -36Z', c.accent),
  (c) => stem(26, c, 4) + sideLeaves(c) + petals(14, 28, 6, c.heart, -33) + circle(0, -33, 13, '#8a5a34') + circle(-3, -36, 4, '#a9744a'),
  (c) => stem(34, c, -5) + sideLeaves(c) + Array.from({ length: 16 }, (_, i) => at(0, -38, line('M0 0L0 -18', c.white, 1.6, 'opacity=".75"') + circle(0, -20, 3.4, c.white), i * 22.5)).join('') + circle(0, -38, 5, c.leafDark),
  (c) => line('M0 4C-2 -26 6 -44 24 -40', c.leafDark, 5) + sideLeaves(c) + at(26, -40, shape('M-4 0C-16 10 -12 22 -17 29L-8 25L0 31L8 25L17 29C12 22 16 10 4 0Z', c.accent) + circle(0, 31, 4, c.heart), -8),
  (c) => stem(20, c) + sideLeaves(c) + circle(0, -32, 18, c.accent) + line('M-9 -32A9 9 0 1 1 3 -24M-3 -32A4 4 0 1 1 3 -29', c.accent2, 3.4) + leaf(-128, 16, 7, c, false, 0, -14) + leaf(128, 16, 7, c, false, 0, -14),
  (c) => stem(26, c, 4) + sideLeaves(c) + star(0, -34, 23, c.accent) + circle(0, -34, 7, c.heart),
  (c) => at(0, 12, shape('M-46 0C-46 -48 46 -48 46 0C30 8 -30 8 -46 0Z', c.accent) + ellipse(-20, -16, 8, 6, c.white) + ellipse(10, -25, 9, 6, c.white) + ellipse(28, -9, 6, 5, c.white)),
  (c) => [[-15, 20, .55, -14], [12, 31, .75, 8]].map(([x, h, s, r]) => at(x, 6, line(`M0 0L0 ${-h}`, c.white, 9) + at(0, -h, shape('M-26 3C-24 -28 24 -28 26 3C12 8 -12 8 -26 3Z', c.accent) + circle(-8, -9, 4, c.white) + circle(8, -12, 3.4, c.white), 0, s), r)).join(''),
  (c) => shape('M-13 6L-13 -30A13 13 0 0 1 13 -30L13 6Z', c.leaf) + line('M-13 -10H-22V-22M13 -16H22V-30', c.leaf, 9) + line('M-4 -34V-2M5 -34V-2', c.leafDark, 2) + petals(6, 11, 4, c.accent, -44) + circle(0, -44, 3.4, c.heart),
  (c) => line('M0 4Q-2 -16 -14 -26M0 4Q3 -20 15 -30M0 -6V-34', c.leafDark, 4) + leaf(-74, 24, 9, c) + leaf(74, 24, 9, c) + circle(-15, -30, 9, c.accent) + circle(16, -34, 9, c.accent) + circle(0, -40, 10, c.accent) + [[-18, -33], [13, -37], [-3, -43]].map(([x, y]) => circle(x, y, 2.4, c.white)).join(''),
  (c) => at(0, 12, shape('M-40 0C-38 -34 38 -34 40 0C22 7 -22 7 -40 0Z', '#9b6b42') + line('M-28 -8L-14 -20M-14 -3L4 -24M2 -2L20 -20M18 -3L30 -12', '#7c5232', 3) + line('M0 -24Q2 -36 10 -40', '#7c5232', 6)) + leaf(58, 22, 8, c, true, 6, -20),
  (c) => shape('M0 -62L16 -38H9L24 -16H14L30 8H-30L-14 -16H-24L-9 -38H-16Z', c.leaf, `stroke="${c.leaf}" stroke-width="5" stroke-linejoin="round"`) + star(0, -62, 7, c.heart) + circle(-8, -8, 3.4, c.accent) + circle(9, -22, 3.4, c.accent2),
  (c) => leaf(-84, 34, 11, c, false) + leaf(84, 34, 11, c, false) + at(0, 2, [-58, 58].map((r) => at(0, 0, ellipse(0, -20, 9, 20, c.accent), r)).join('') + [-30, 30].map((r) => at(0, 0, ellipse(0, -23, 10, 22, c.accent2), r)).join('') + ellipse(0, -24, 10, 23, c.accent)),
  (c) => [[-18, 0, .85], [18, 0, .85], [0, 0, 1]].map(([r, , s]) => at(0, 4, line('M0 0V-34', c.leafDark, 3.5) + [0, 1, 2, 3].map((i) => leaf(-32, 15, 5, { leaf: c.heart }, false, 0, -28 - i * 8) + leaf(32, 15, 5, { leaf: c.heart }, false, 0, -28 - i * 8)).join('') + leaf(0, 16, 5, { leaf: c.heart }, false, 0, -54), r, s)).join(''),
  (c) => line('M0 6C-2 -10 8 -16 2 -34M2 -14Q-8 -20 -16 -24', '#8a5f3c', 7) + ellipse(-20, -30, 19, 12, c.leaf) + ellipse(20, -34, 18, 12, c.leafDark) + ellipse(2, -46, 24, 14, c.leaf) + circle(-6, -49, 3, c.accent) + circle(12, -43, 3, c.accent) + circle(-24, -31, 3, c.accent),
  (c) => stem(22, c, 4) + at(0, -24, [45, 135, 225, 315].map((r) => at(0, 0, heart(0, -13.4, 11.5, c.leaf), r)).join('') + circle(0, 0, 3, c.leafDark)),
  (c) => [[-24, -2, .84], [0, 0, 1.1], [24, 2, .84]].map(([r, x, s]) => at(x, 4, line('M0 0V-26', c.leafDark, 3.4) + [0, 1, 2, 3, 4].map((i) => ellipse(-4, -26 - i * 6, 5, 4, i % 2 ? '#a58bf0' : '#c9b1f2') + ellipse(4, -28 - i * 6, 5, 4, i % 2 ? '#c9b1f2' : '#a58bf0')).join('') + circle(0, -56, 3.4, '#a58bf0'), r, s)).join(''),
  (c) => stem(26, c) + at(0, -34, [0, 90, 180, 270].map((r, i) => at(0, 0, shape('M0 0V-27Q17 -25 15 -11Z', i % 2 ? c.accent2 : c.accent), r)).join('') + circle(0, 0, 5, c.heart), 14),
  (c) => line('M0 4C-2 -22 4 -38 18 -38', c.leafDark, 5) + sideLeaves(c) + at(21, -36, shape('M0 0C-20 -3 -15 20 0 31C15 20 20 -3 0 0Z', '#ff6b6b') + [[-6, 8], [5, 7], [0, 15], [-5, 19], [5, 20]].map(([x, y]) => ellipse(x, y, 1.4, 2, '#ffe3a3')).join('') + leaf(-70, 14, 5, c, false) + leaf(70, 14, 5, c, false) + leaf(180, 11, 5, c, false)),
  (c) => [-34, -12, 12, 34].map((r, i) => at(0, 4, line(`M0 0V${-34 - (i % 3) * 7}`, c.leafDark, 3) + [0, 1, 2, 3].map((j) => leaf(-52, 12, 3.6, c, false, 0, -14 - j * 8) + leaf(52, 12, 3.6, c, false, 0, -14 - j * 8)).join('') + leaf(0, 12, 4, c, false, 0, -34 - (i % 3) * 7), r)).join(''),
  (c) => stem(24, c, 3) + leaf(-54, 20, 7, c, false, 0, -14) + leaf(54, 20, 7, c, false, 0, -14) + [[-12, -30, 12], [12, -31, 12], [0, -43, 13], [0, -28, 12]].map(([x, y, r]) => circle(x, y, r, '#ffffff')).join('') + line('M-8 -30A8 8 0 0 0 2 -26M4 -40A8 8 0 0 1 10 -34', '#d9e4ea', 2.6),
  (c) => line('M0 4C-1 -20 2 -40 22 -44M0 -14C-3 -30 -12 -36 -20 -35', c.leafDark, 4) + sideLeaves(c) + [[23, -43, 1], [-21, -34, .9], [7, -36, .8]].map(([x, y, s], i) => at(x, y, shape('M0 -2C-9 -1 -9 10 -12 15L-6 13L0 17L6 13L12 15C9 10 9 -1 0 -2Z', i === 1 ? c.accent2 : c.accent) + circle(0, 17, 2.4, c.heart), 0, s)).join(''),
  (c) => at(0, -5, ellipse(-9, -14, 9, 12, '#cfeaf5') + ellipse(9, -13, 9, 11, '#ffe6c9') + shape('M-30 -12C-26 10 26 10 30 -12Q0 -2 -30 -12Z', '#a9774c') + line('M-26 -7L-10 2M-14 -5L4 4M2 -4L18 1M16 -7L25 -3M-29 -12L-36 -16M29 -12L37 -18', '#7c5232', 2.8)),
  (c) => line('M0 4V-22', '#8a5f3c', 5) + leaf(-68, 27, 12, c, true, 0, -16) + leaf(62, 22, 9, c, true, 0, -18) + [[-10, -46], [2, -48], [13, -45], [-4, -37], [8, -36], [2, -27]].map(([x, y]) => circle(x, y, 7.2, '#9a76d9') + circle(x - 2, y - 2, 2, c.white)).join(''),
  (c) => line('M0 4C-3 -20 6 -34 2 -40', c.leafDark, 4.4) + leaf(-66, 30, 8, c) + leaf(66, 30, 8, c) + at(2, -42, [-72, 72].map((r) => at(0, 0, ellipse(0, -14, 11, 14, c.accent), r)).join('') + [0, 140, 220].map((r) => at(0, 0, ellipse(0, -15, 6.5, 14, c.accent2), r)).join('') + ellipse(0, 5, 6, 8, c.heart) + circle(0, -1, 3.4, c.white)),
  (c) => [[-27, 40, -34], [-14, 48, -16], [0, 55, 0], [14, 48, 16], [27, 40, 34]].map(([x, h, r]) => at(x, 6 + Math.abs(x) * .4, shape(`M-8 0Q-7 ${-h * .7} 0 ${-h}Q7 ${-h * .7} 8 0Z`, x ? c.leaf : c.leafDark), r)).join(''),
  (c) => stem(16, c, 3) + sideLeaves(c) + [[-20, .9, 0], [18, 1, 1]].map(([r, s, i]) => at(0, -12, shape('M-6 -4C-9 -22 2 -34 13 -38C8 -26 10 -12 5 -4Q0 0 -6 -4Z', i ? '#ff6f59' : '#ffb14a') + line('M0 -4L-1 3', c.leafDark, 4) + ellipse(0, -4, 7, 4, c.leafDark), r, s)).join(''),
  (c) => stem(26, c, 5) + sideLeaves(c) + at(0, -34, circle(-11, 2, 14, '#ff6b5e') + circle(11, 2, 14, '#ff6b5e') + ellipse(0, -8, 17, 12, '#ff8573') + ellipse(0, 6, 15, 9, '#f2564b') + circle(0, 0, 5.6, '#3b2a33') + [0, 60, 120, 180, 240, 300].map((a) => at(0, 0, circle(0, -9, 1.6, '#3b2a33'), a)).join('')),
  (c) => stem(22, c, -3) + sideLeaves(c) + at(0, -32, [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => leaf(a, i % 2 ? 20 : 26, 7, { leaf: '#fffaf0' }, false)).join('') + [[0, 0], [-5, -3], [5, -3], [0, 6], [0, -7]].map(([x, y]) => circle(x, y, 3.4, c.heart)).join('')),
  (c) => stem(20, c, 3) + sideLeaves(c) + at(0, -32, petals(5, 27, 11, c.accent) + petals(5, 15, 5, c.accent2) + line('M0 0Q6 -10 14 -14', c.heart, 4) + circle(15, -15, 3, c.heart) + circle(11, -17, 2.4, c.heart)),
  (c) => [[-15, 38, -10], [1, 54, 0], [16, 32, 11]].map(([x, h, a]) => at(x, 5, line(`M0 0V${-h}`, c.leaf, 9) + line(`M-4 ${-h * .33}H4M-4 ${-h * .68}H4`, c.leafDark, 2.6) + leaf(a < 0 ? -64 : 64, 18, 5, c, false, 0, -h * .68), a)).join(''),
  (c) => shape('M-9 6L-7 -18H7L9 6Z', c.leaf) + line('M-4 -8L-15 -22M4 -8L15 -22', c.leaf, 7) + [[-19, -28, 11], [19, -28, 11], [-9, -39, 12], [9, -39, 12], [0, -28, 13], [0, -48, 10]].map(([x, y, q]) => circle(x, y, q, c.leafDark)).join('') + [[-20, -31], [-8, -43], [9, -42], [18, -31], [1, -31]].map(([x, y]) => circle(x, y, 3.2, c.leaf)).join(''),
  (c) => line('M0 4V-14', '#8a5f3c', 5) + leaf(-62, 30, 11, c, true, 0, -12) + leaf(70, 26, 10, c, true, 0, -12) + at(2, -34, shape('M0 -20C4 -17 6 -15 10 -12C20 -4 18 14 6 18Q0 24 -6 18C-18 14 -20 -4 -10 -12C-6 -15 -4 -17 0 -20Z', '#ffe066') + line('M-9 -2Q-10 6 -5 11', '#fff6c2', 3.4), 14),
  (c) => [-56, 56, 0].map((a) => at(0, 4, shape('M0 0Q-13 -5 -8 -13Q-18 -17 -10 -25Q-13 -33 0 -43Q13 -33 10 -25Q18 -17 8 -13Q13 -5 0 0Z', a ? c.leaf : c.leafDark), a)).join('') + [[-7, -7], [8, -8], [0, -17]].map(([x, y]) => circle(x, y, 6, '#ff5f6d') + circle(x - 1.8, y - 1.8, 1.6, c.white)).join(''),
  (c) => [[-16, 0], [0, 1], [16, 0]].map(([x, tall]) => line(`M${x} 6C${x - 13} ${tall ? -12 : -6} ${x + 13} ${tall ? -26 : -18} ${x} ${tall ? -40 : -30}Q${x - 7} ${tall ? -50 : -38} ${x + 2} ${tall ? -58 : -44}`, tall ? c.leaf : c.leafDark, 7)).join(''),
  (c) => [-62, -32, 0, 32, 62].map((a) => leaf(a, a ? 30 : 38, 7, c, false, 0, -30)).join('') + shape('M-17 6C-23 -10 -17 -32 0 -34C17 -32 23 -10 17 6Q0 11 -17 6Z', '#ffc14d') + line('M-15 -20L12 5M-18 -8L2 8M15 -20L-12 5M18 -8L-2 8M-5 -31L17 -8M5 -31L-17 -8', '#e59a2e', 2.2),
  (c) => line('M0 4Q-1 -10 2 -20', '#8a5f3c', 5) + at(1, -24, circle(-8, -6, 14, '#ff6b6b') + circle(8, -6, 14, '#ff6b6b') + ellipse(0, 2, 14, 9, '#ff6b6b') + line('M-13 -10Q-14 -4 -11 0', '#ffb3b3', 3.4) + line('M0 -14Q0 -24 5 -28', '#8a5f3c', 4)) + leaf(62, 24, 9, c, true, 5, -46),
];
export const bud = (c) => stem(20, c, 3) + sideLeaves(c) + shape('M0 -48C-15 -36 -13 -20 0 -17C13 -20 15 -36 0 -48Z', c.accent) + leaf(-28, 18, 7, c, false, 0, -15) + leaf(28, 18, 7, c, false, 0, -15);
export const cotyledons = (c) => stem(17, c, 2) + leaf(-58, 27, 12, c, true, 0, -15) + leaf(58, 27, 12, c, true, 0, -15);


// ---------- motivi ----------
export function patternFor(kind, w, h, size, c, rng) {
  const k = lerp(.8, 1.35, size), out = [];
  const spread = (n, fn) => {
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1; // lungo i fianchi, così il viso resta pulito
      out.push(fn(side * w * rng.range(.52, .95), h * ((i + rng.range(.1, .9)) / n), i));
    }
  };
  switch (kind) {
    case 0: break;
    case 1: out.push(ellipse(0, h * .84, w * .62, h * .33, c.light)); break;
    case 2: spread(12, (x, y) => circle(x, y, rng.range(4, 7) * k, c.light)); break;
    case 3: spread(7, (x, y) => circle(x, y, rng.range(9, 14) * k, c.dark, 'opacity=".55"')); break;
    case 4: [.68, .8, .92].forEach((t) => out.push(line(`M${f(-w)} ${f(h * t)}Q0 ${f(h * t + 14)} ${f(w)} ${f(h * t)}`, c.light, 6 * k))); break;
    case 5: [-.84, -.56, .56, .84].forEach((t) => out.push(line(`M${f(w * t)} 0V${f(h)}`, c.light, 6 * k, 'opacity=".75"'))); break;
    case 6: spread(22, (x, y) => circle(x, y, 2.4 * k, c.dark)); break;
    case 7: out.push(shape(`M${f(-w)} ${f(h * .7)}Q${f(-w * .5)} ${f(h * .62)} 0 ${f(h * .7)}T${f(w)} ${f(h * .7)}V${f(h)}H${f(-w)}Z`, c.light)); break;
    case 8: spread(9, (x, y) => star(x, y, 6 * k, c.light)); break;
    case 9: spread(8, (x, y) => heart(x, y, 5.5 * k, c.light)); break;
    case 10: spread(9, (x, y, i) => leaf(i * 47, 15 * k, 6 * k, { leaf: c.dark }, false, x, y)); break;
    case 11: [.7, .86].forEach((t) => { let d = `M${f(-w)} ${f(h * t)}`; for (let i = 1; i <= 10; i++) d += `L${f(-w + (w * 2 * i) / 10)} ${f(h * t + (i % 2 ? 8 : 0))}`; out.push(line(d, c.light, 4 * k)); }); break;
    case 12: spread(8, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(7 * k)}" fill="none" stroke="${c.light}" stroke-width="3"/>`); break;
    case 13: out.push(shape(`M0 0H${f(w)}V${f(h)}H0Q${f(-w * .2)} ${f(h * .5)} 0 0Z`, c.light, 'opacity=".6"')); break;
    case 14: out.push(ellipse(w * .42, h * .44, w * .4, h * .2, c.light)); break;
    case 15: for (let r = 0; r < 4; r++) for (let i = -4; i <= 4; i++) out.push(`<path d="M${f((i + (r % 2) / 2) * 17 - 8)} ${f(h * (.66 + r * .1))}a8 8 0 0 0 16 0" fill="none" stroke="${c.light}" stroke-width="2.6"/>`); break;
    case 16: for (let r = 0; r < 5; r++) for (let i = -4; i <= 4; i++) if ((r + i) % 2) out.push(shape(`M${f(i * 15 - 7.5)} ${f(h * .6 + r * 15)}h15v15h-15Z`, c.light, 'opacity=".8"')); break;
    case 17: for (let i = -3; i < 7; i++) out.push(line(`M${f(-w)} ${f(h * (.3 + i * .19))}L${f(w)} ${f(h * (.08 + i * .19))}`, c.light, 6 * k, 'opacity=".55"')); break;
    case 18: out.push(shape(`M${f(-w)} ${f(h * .78)}H${f(w)}V${f(h)}H${f(-w)}Z`, c.dark), line(`M${f(-w)} ${f(h * .78)}H${f(w)}`, c.light, 5 * k)); break;
    case 19: out.push(ellipse(-w * .36, h * .45, w * .42, h * .19, c.light), ellipse(w * .36, h * .45, w * .42, h * .19, c.light)); break;
    case 20: out.push(heart(0, h * .8, 15 * k, c.light)); break;
    case 21: out.push(star(0, h * .8, 15 * k, c.light)); break;
    case 22: spread(7, (x, y) => at(x, y, line('M1 0A3 3 0 1 1 -3 1A5.5 5.5 0 0 1 6 -4A8 8 0 0 1 7 5', c.dark, 2.6), 0, k * .9)); break;
    case 23: spread(10, (x, y) => at(x, y, shape('M0 -8C4 -2 5 1 5 3A5 5 0 0 1 -5 3C-5 1 -4 -2 0 -8Z', c.light), 0, k * .9)); break;
    case 24: spread(8, (x, y) => at(x, y, petals(5, 9, 3.8, c.light) + circle(0, 0, 2.6, c.heart), 0, k * .9)); break;
    case 25: [.56, .7, .84].forEach((t) => out.push(shape(`M${f(-w)} ${f(h * t)}Q0 ${f(h * t + 12)} ${f(w)} ${f(h * t)}V${f(h)}H${f(-w)}Z`, c.light, 'opacity=".42"'))); break;
    case 26: out.push(at(0, h * .8, shape('M5 -15A15 15 0 1 0 14 7A12.5 12.5 0 0 1 5 -15Z', c.light), 0, k * .95)); break;
    case 27: [[-.8, .22, .4, .13], [.86, .4, .34, .17], [-.72, .74, .42, .15], [.42, .9, .4, .12], [.3, .06, .3, .09]].forEach(([x, y, a, b]) => out.push(ellipse(w * x, h * y, w * a, h * b, c.dark, 'opacity=".7"'), ellipse(w * (x + .14), h * (y + .06), w * a * .7, h * b * .8, c.dark, 'opacity=".7"'))); break;
    case 28: spread(7, (x, y) => at(x, y, circle(-6, 1, 5, c.light) + circle(6, 1, 5, c.light) + circle(0, -3, 6.6, c.light) + ellipse(0, 3, 9, 3.6, c.light), 0, k * .9)); break;
    case 29: spread(8, (x, y) => at(x, y, shape('M2 -9L-6 1H-1L-3 9L6 -2H1Z', c.light, `stroke="${c.light}" stroke-width="1.6" stroke-linejoin="round"`), 0, k)); break;
    case 30: spread(8, (x, y) => at(x, y, ellipse(0, 3, 5, 4, c.dark) + circle(-5, -2, 2.2, c.dark) + circle(0, -4.4, 2.2, c.dark) + circle(5, -2, 2.2, c.dark), 0, k)); break;
    case 31: for (let q = 0; q < 6; q++) for (let i = -3; i <= 3; i++) out.push(ellipse((i + (q % 2) / 2) * w * .32, h * (.1 + q * .165), 1.9 * k, 3 * k, c.light)); break;
    case 32: out.push(line(`M${f(-w)} ${f(h * .74)}Q0 ${f(h * .74 + 12)} ${f(w)} ${f(h * .74)}`, c.dark, 10 * k), shape(`M-8 ${f(h * .74 - 1)}H8V${f(h * .74 + 13)}H-8Z`, c.light, `stroke="${c.light}" stroke-width="3" stroke-linejoin="round"`), circle(0, h * .74 + 6, 3, c.dark)); break;
    case 33: for (let q = 0; q < 4; q++) for (let i = -3; i <= 3; i++) if ((q + i) % 2) out.push(shape(`M${f(i * w * .36)} ${f(h * (q * .27 - .04))}L${f((i + 1) * w * .36)} ${f(h * (q * .27 + .095))}L${f(i * w * .36)} ${f(h * (q * .27 + .23))}L${f((i - 1) * w * .36)} ${f(h * (q * .27 + .095))}Z`, c.light, 'opacity=".6"')); break;
    case 34: spread(8, (x, y) => at(x, y, line('M0 -7V7M-6 -3.5L6 3.5M-6 3.5L6 -3.5', c.light, 2.4) + circle(0, 0, 2.4, c.light), 0, k)); break;
    case 35: out.push(ellipse(0, h * .5, w * .74, h * .27, c.light, 'opacity=".75"')); break;
  }
  if (c.starry) spread(16, (x, y, i) => star(x, y, 2 + (i % 3) * 1.6, i % 2 ? '#ffe08a' : '#ffffff'));
  return out.join('');
}

/** La larghezza vera del contorno: le forme speciali stanno più dentro (o più in basso) delle cinque larghezze. */
export function edge(profile, t, kind, amount = 1) {
  const outline = amount > .1 && OUTLINE[kind];
  const tuck = outline === 'nuvola' ? .1 * amount : outline === 'rotolini' ? .13 * amount : 0;
  return halfWidth(profile, t) * (1 - tuck);
}

export function feetFor(kind, w, c) {
  const x = w * .42;
  const both = (fn) => fn(-1) + fn(1);
  switch (kind) {
    case 0: return both((d) => ellipse(d * x, 0, 13, 8, c.dark));
    case 1: return both((d) => ellipse(d * x, 1, 17, 8, c.dark) + ellipse(d * (x + 3), 2, 8, 4, c.light));
    case 2: return both((d) => line(`M${f(d * x)} -6V3M${f(d * x)} 1L${f(d * (x + 10))} 5M${f(d * x)} 1L${f(d * (x - 7))} 5`, c.dark, 5));
    case 3: return both((d) => leaf(d * 100, 27, 9, c, true, d * (x - 12), -1));
    case 4: return both((d) => shape(`M${f(d * x - 9)} -9H${f(d * x + 9)}V6H${f(d * x - 9)}Z`, c.accent, `stroke="${c.accent}" stroke-width="5" stroke-linejoin="round"`) + line(`M${f(d * x - 9)} -7H${f(d * x + 9)}`, c.white, 4));
    case 5: return both((d) => ellipse(d * x, 0, 15, 8, c.body) + [-6, 0, 6].map((o) => circle(d * x + o, 3, 2.6, c.dark)).join(''));
    case 6: return [-1, -.35, .35, 1].map((d) => circle(d * w * .6, 1, 7.5, c.dark)).join('');
    case 8: return both((d) => shape(`M${f(d * x - 9)} -10H${f(d * x + 9)}V3Q${f(d * x + 9)} 8 ${f(d * x)} 8T${f(d * x - 9)} 3Z`, c.white) + line(`M${f(d * x - 8)} -5H${f(d * x + 8)}M${f(d * x - 8)} 1H${f(d * x + 8)}`, c.accent, 3));
    case 9: return both((d) => ellipse(d * x, -3, 7, 7, c.dark) + ellipse(d * x, 4, 14, 4.6, c.light));
    case 10: return both((d) => line(`M${f(d * x)} -6Q${f(d * x)} 2 ${f(d * (x + 13))} 5M${f(d * x)} -4Q${f(d * x - d * 2)} 4 ${f(d * (x + 3))} 8M${f(d * x)} -4Q${f(d * (x - 5))} 2 ${f(d * (x - 11))} 5`, '#9b7350', 4.4));
    case 11: return both((d) => ellipse(d * x, 3, 16, 7, c.accent) + ellipse(d * x, -3, 10, 7, c.dark) + shape(`M${f(d * x - 13)} 0Q${f(d * x)} -11 ${f(d * x + 13)} 0Q${f(d * x)} 6 ${f(d * x - 13)} 0Z`, c.accent2));
    case 12: return both((d) => shape(`M${f(d * x - 8)} -9H${f(d * x + 8)}L${f(d * x + 11)} 7H${f(d * x - 11)}Z`, c.dark, `stroke="${c.dark}" stroke-width="3" stroke-linejoin="round"`) + line(`M${f(d * x)} 0V8`, c.light, 2.6));
    case 13: return both((d) => line(`M${f(d * x - 7)} -8L${f(d * x + 7)} -5L${f(d * x - 7)} -1L${f(d * x + 7)} 2`, c.accent, 3.4) + ellipse(d * x, 6, 12, 4, c.dark));
    case 14: return both((d) => shape(`M${f(d * x - 9)} -10H${f(d * x + 9)}V1H${f(d * x - 9)}Z`, c.accent, `stroke="${c.accent}" stroke-width="4" stroke-linejoin="round"`) + circle(d * x - 7, 6, 3.6, c.ink) + circle(d * x + 7, 6, 3.6, c.ink));
    case 15: return both((d) => shape(`M${f(d * (x - 8))} -13H${f(d * (x + 6))}V-3Q${f(d * (x + 15))} -1 ${f(d * (x + 14))} 7H${f(d * (x - 8))}Z`, c.heart, `stroke="${c.heart}" stroke-width="3" stroke-linejoin="round"`) + line(`M${f(d * (x - 8))} -10H${f(d * (x + 6))}`, c.white, 3.4));
    case 16: return both((d) => ellipse(d * x - 5, -8, 3, 8, c.accent2) + ellipse(d * x + 5, -8, 3, 8, c.accent2) + ellipse(d * x, 1, 15, 8, c.accent2) + circle(d * x - 4, 0, 1.6, c.ink) + circle(d * x + 4, 0, 1.6, c.ink) + ellipse(d * x, 4, 2.4, 1.6, c.blush));
    case 17: return both((d) => shape(`M${f(d * x - d * 9)} -8H${f(d * x + d * 4)}Q${f(d * x + d * 8)} -2 ${f(d * x + d * 15)} 0V5H${f(d * x - d * 9)}Z`, c.accent, `stroke="${c.accent}" stroke-width="3" stroke-linejoin="round"`) + line(`M${f(d * x - d * 9)} 6H${f(d * x + d * 15)}`, c.white, 4) + line(`M${f(d * x)} -5L${f(d * x + d * 5)} -7M${f(d * x + d * 4)} -2L${f(d * x + d * 9)} -4`, c.white, 2));
    case 18: return both((d) => ellipse(d * x, 0, 15, 9, c.dark) + ellipse(d * x, 3, 5, 3.4, c.blush) + [-7, 0, 7].map((o) => circle(d * x + o, -3 - (o ? 0 : 1.4), 2.3, c.blush)).join(''));
    default: return both((d) => circle(d * x, 0, 10, c.dark));
  }
}

// ---------- orecchie, code, guance, braccia ----------
// Qualche "niente" ogni tanto: se tutti avessero tutto, si somiglierebbero.
export const EARS = [
  null,
  (c) => ellipse(0, -5, 8, 12, c.body) + ellipse(0, -4, 4, 7, c.blush, 'opacity=".55"'),
  (c) => shape('M-9 4L-3 -19Q0 -23 3 -19L10 4Z', c.body) + shape('M-4 2L-.5 -12L5 2Z', c.blush, 'opacity=".55"'),
  (c) => ellipse(0, -15, 6.5, 19, c.body) + ellipse(0, -14, 3, 13, c.light),
  (c) => leaf(0, 26, 9, c, true),
  (c) => shape('M-6 4C-7 -8 -2 -16 6 -20C5 -10 8 -3 7 4Z', c.heart),
  (c) => line('M0 3Q-1 -12 5 -20', c.dark, 3.2) + circle(6, -22, 5, c.accent),
  null,
  (c) => shape('M-8 2C-10 -14 12 -16 17 0C20 12 12 18 8 12C8 4 2 0 -8 2Z', c.dark),
  (c) => circle(0, -3, 9.5, c.body) + circle(0, -3, 5, c.light),
  (c) => shape('M-10 5L-6 -18Q-4 -21 -1 -18L10 3Z', c.dark) + shape('M-5 3L-4 -11L5 2Z', c.light) + line('M-4 -19L-8 -25M-3 -20L-2 -27', c.dark, 2.4),
  (c) => shape('M-10 6L-8 -20L0 -13L7 -18L16 -2L10 5Z', c.dark, `stroke="${c.dark}" stroke-width="3" stroke-linejoin="round"`) + shape('M-4 3L-4 -11L8 -2Z', c.blush, 'opacity=".5"'),
  (c) => at(0, 0, ellipse(0, -14, 7, 17, c.body) + ellipse(0, -13, 3.4, 11, c.white), 42),
  (c) => shape('M-6 4C-6 -8 0 -14 8 -17C8 -8 9 -2 6 4Z', c.white) + line('M-3 -4L6 -3M0 -10L7 -9', c.accent2, 2.4),
  (c) => shape('M-6 6Q-12 -14 10 -20Q8 -14 16 -11Q11 -7 16 -1Q8 1 8 7Z', c.accent) + line('M-1 2L7 -14M1 3L11 -5', c.accent2, 2.4),
  (c) => ellipse(0, -12, 9, 15, c.accent) + ellipse(0, -8, 4.5, 9, c.accent2),
  (c) => line('M0 3Q-2 -14 6 -18A6 6 0 1 1 5 -8A3 3 0 0 1 8 -13', c.dark, 3.2),
  (c) => line('M0 4Q-1 -10 6 -24M1 -8L-7 -17M3 -14L13 -17', '#9b7350', 4) + leaf(20, 10, 4, c, false, 6, -22),
  (c) => circle(1, -9, 14, c.body) + circle(1, -8, 9, c.blush, 'opacity=".45"'),
  (c) => shape('M-10 5L1 -25L13 3Z', c.body, `stroke="${c.body}" stroke-width="3" stroke-linejoin="round"`) + shape('M-3 -14L1 -25L6 -14Q1 -10 -3 -14Z', c.dark, `stroke="${c.dark}" stroke-width="3" stroke-linejoin="round"`) + shape('M-4 3L1 -9L7 2Z', c.light),
  (c) => shape('M-6 1C-8 -13 8 -17 14 -8C22 2 21 17 13 19C5 20 6 6 -6 1Z', c.dark) + line('M8 -6Q15 3 13 12', c.body, 2.6),
  (c) => at(1, -8, petals(6, 13, 5, c.accent) + circle(0, 0, 5, c.heart)),
  (c) => circle(-6, -4, 7, c.white) + circle(6, -6, 8, c.white) + circle(0, -14, 8, c.white) + circle(10, -14, 6, c.white),
  (c) => line('M0 2C2 -14 20 -16 21 -3C21 7 10 8 10 1', '#cda77b', 7) + line('M4 -9L8 -5M13 -12L13 -7M20 -7L16 -5', '#9b7350', 2.2),
  (c) => shape('M-6 4C-8 -18 16 -26 25 -10C31 4 20 18 10 13C2 10 4 6 -6 4Z', c.body) + shape('M2 0C2 -12 14 -16 19 -7C22 2 16 9 11 7C6 5 7 2 2 0Z', c.blush, 'opacity=".45"'),
];
export const TAILS = [
  null,
  (c) => line('M0 0C16 6 26 -6 18 -15C12 -21 5 -13 11 -9', c.dark, 6),
  (c) => leaf(62, 34, 11, c, true),
  (c) => line('M0 0Q10 2 14 -5', c.dark, 6) + circle(17, -9, 9.5, c.light),
  null,
  (c) => line('M0 2Q16 5 22 -12', c.dark, 6) + shape('M22 -28C14 -20 14 -12 22 -8C30 -12 30 -20 22 -28Z', c.heart),
  (c) => [30, 56, 82].map((r) => leaf(r, 25, 6.5, { leaf: c.accent }, false)).join(''),
  (c) => line('M0 2Q18 4 24 -8', c.dark, 6) + heart(25, -15, 9, c.blush),
  (c) => shape('M0 -8Q26 -4 34 -16Q34 8 0 9Z', c.body) + shape('M20 -8Q28 -9 34 -16Q34 -4 24 3Z', c.light),
  (c) => line('M0 0Q14 4 20 -4M20 -4Q24 -14 16 -20', c.leafDark, 4) + leaf(48, 17, 6.5, c, true, 16, -19),
  (c) => shape('M-2 5C18 10 34 -4 27 -22C22 -34 8 -30 10 -20C12 -14 17 -17 16 -12C14 -4 6 -4 -2 -4Z', c.body) + line('M8 1C20 0 26 -10 22 -21', c.light, 4),
  (c) => at(4, 0, ellipse(0, -16, 10, 18, c.dark) + line('M-6 -22L6 -10M-6 -13L4 -3M6 -22L-6 -10', c.body, 2.2), 62),
  (c) => line('M0 0Q10 4 18 -6', c.dark, 6) + at(22, -9, shape('M0 0L-12 -8V8ZM0 0L12 -8V8Z', c.accent, `stroke="${c.accent}" stroke-width="4" stroke-linejoin="round"`) + circle(0, 0, 4, c.accent2), -20),
  (c) => line('M0 0Q10 4 14 -4', c.dark, 5) + line('M14 -4A10 10 0 1 1 28 -10A6.5 6.5 0 1 1 19 -14A3 3 0 0 1 23 -11', c.dark, 4.4),
  (c) => [18, 42, 66, 90].map((r) => at(0, 0, ellipse(0, -20, 6.4, 14, c.leaf) + circle(0, -27, 4.6, c.accent) + circle(0, -27, 2, c.ink), r)).join(''),
  (c) => shape('M-2 4L14 0L10 -7L32 -18L22 -7L27 -2L6 9Z', c.heart, `stroke="${c.heart}" stroke-width="3" stroke-linejoin="round"`),
  (c) => line('M0 0Q14 5 21 -8', c.dark, 5) + star(24, -15, 10, c.heart),
  (c) => shape('M-2 5Q12 4 18 -4L33 -16Q27 -4 34 8L18 3Q8 10 -2 5Z', c.accent) + line('M22 -2L29 -9M22 0L30 3', c.accent2, 2.4),
  (c) => line('M0 2C18 8 28 -2 24 -14C21 -22 26 -28 32 -27', c.body, 7) + line('M27 -26Q29 -28 32 -27', c.dark, 7),
  (c) => line('M0 0Q8 4 12 -3L31 -21', c.dark, 5) + circle(12, -5, 7.4, c.accent) + circle(23, -13, 6, c.accent2) + circle(31, -21, 4.4, c.accent),
  (c) => shape('M-4 -7C12 -4 22 -2 30 -14Q34 -20 40 -18Q32 6 -2 8Z', c.dark) + line('M6 -4L9 -10M14 -4L18 -10M22 -8L26 -13', c.accent, 3.4),
  (c) => shape('M-2 -4L18 -9L38 -24Q32 -10 24 -4Q34 0 38 9Q22 9 -2 5Z', c.dark, `stroke="${c.dark}" stroke-width="2" stroke-linejoin="round"`),
  (c) => shape('M0 3C8 -12 20 -26 36 -26C38 -10 22 6 0 3Z', c.accent) + line('M0 3Q16 -6 31 -21M12 -4L13 -13M18 -9L28 -9', c.accent2, 2.4),
  (c) => line('M0 0Q12 6 19 -4', c.dark, 5) + at(22, -5, shape('M-8 9Q-8 -7 0 -7T8 9Z', c.heart) + line('M-9 9H9', c.heart, 3.4) + circle(0, 12, 2.8, c.ink), -24),
  (c) => line('M0 1Q6 6 9 0T15 -5T21 -10T27 -15T33 -20', c.accent, 4.4) + circle(35, -22, 5, c.accent2),
];
export const cheek = (kind, x, y, c, o) => {
  const op = `opacity="${f(o)}"`;
  switch (kind) {
    case 1: return circle(x, y, 5.6, c.blush, op);
    case 2: return heart(x, y - 1, 5.4, c.blush, op);
    case 3: return ellipse(x, y, 6.6, 4.2, c.blush, op) + [[-3, -1], [1, 1.4], [4, -1.2]].map(([a, b]) => circle(x + a, y + b, 1, c.dark)).join('');
    case 4: return star(x, y, 6, c.blush, op);
    case 5: return line(`M${f(x - 4)} ${f(y + 2)}L${f(x - 2)} ${f(y - 3)}M${f(x)} ${f(y + 2)}L${f(x + 2)} ${f(y - 3)}M${f(x + 4)} ${f(y + 2)}L${f(x + 6)} ${f(y - 3)}`, c.blush, 2.4);
    case 6: return line(`M${f(x + 3)} ${f(y)}A3 3 0 1 0 ${f(x)} ${f(y + 3)}A5 5 0 0 0 ${f(x + 5)} ${f(y - 2)}`, c.blush, 2.2);
    case 7: return ellipse(x, y, 9, 5.4, c.blush, op);
    case 8: return at(x, y, petals(5, 7.4, 3, c.blush) + circle(0, 0, 2, c.heart), 0);
    case 9: return `<circle cx="${f(x)}" cy="${f(y)}" r="4.6" fill="none" stroke="${c.blush}" stroke-width="2.6"/>`;
    case 10: return line(`M${f(x - 5)} ${f(y - 1.6)}H${f(x + 5)}M${f(x - 3)} ${f(y + 2.8)}H${f(x + 3)}`, c.blush, 2.6);
    case 11: return circle(x, y, 3.6, c.blush) + Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return line(`M${f(x + Math.cos(a) * 5.4)} ${f(y + Math.sin(a) * 5.4)}L${f(x + Math.cos(a) * 7.2)} ${f(y + Math.sin(a) * 7.2)}`, c.blush, 1.8); }).join('');
    case 12: return shape(`M${f(x)} ${f(y - 7)}C${f(x + 3)} ${f(y - 3)} ${f(x + 5)} ${f(y - 1)} ${f(x + 5)} ${f(y + 1.6)}A5 5 0 0 1 ${f(x - 5)} ${f(y + 1.6)}C${f(x - 5)} ${f(y - 1)} ${f(x - 3)} ${f(y - 3)} ${f(x)} ${f(y - 7)}Z`, c.blush, op);
    case 13: return circle(x - 4, y + .6, 3.6, c.blush) + circle(x + 4, y + .6, 3.6, c.blush) + circle(x, y - 1.6, 4.4, c.blush);
    case 14: return circle(x - 4, y, 3, c.blush) + circle(x + 4, y, 3, c.blush);
    case 15: return shape(`M${f(x - 4)} ${f(y - 2.6)}H${f(x + 4)}V${f(y + 2.6)}H${f(x - 4)}Z`, c.blush, `stroke="${c.blush}" stroke-width="3" stroke-linejoin="round"`);
    default: return ellipse(x, y, 6.6, 4.2, c.blush, op);
  }
};

// Braccio e mano sono un pezzo solo: 0,0 è la spalla, l'arto scende verso il basso, il pollice sta a sinistra.
const taper = (a, b, len, fill) => shape(`M${-a} 0C${f(-a)} ${f(len * .4)} ${-b} ${f(len * .5)} ${-b} ${f(len - b)}A${b} ${b} 0 0 0 ${b} ${f(len - b)}C${b} ${f(len * .5)} ${f(a)} ${f(len * .4)} ${a} 0Z`, fill);
export const LIMBS = [
  (c) => taper(5, 5.6, 25, c.dark),
  (c) => shape('M-4.2 0C-4.2 7 -4.4 11 -4.8 14C-7.4 12.4 -10 14.6 -9 17.4C-8.2 19.6 -6.8 20 -5.8 20.4C-5.2 27.6 5.4 27.6 6 20.4C6.4 15 4.2 8 4.2 0Z', c.dark) + line('M-4.2 13.6Q.4 15.6 5 13.2', c.light, 2.2, 'opacity=".7"'),
  (c) => taper(4.6, 5.4, 21, c.dark) + line('M-2.4 17L-7.4 21.6M-.8 18L-2.4 26M1.6 18L4 25.6M-4 14L-9.4 14.6', c.dark, 4.6),
  (c) => line('M0 0C2 7 -1 11 0 17', c.dark, 6.4) + line('M0 16L-6 24M0 16L1 27M0 16L7 22M-.4 9L-6.4 11.6', c.dark, 3.8),
  (c) => taper(4, 5, 28, c.dark) + shape('M-5.4 -1C-5.4 6 -7.4 10 -8 14.6Q0 18.4 8 14.6C7.4 10 5.4 6 5.4 -1Z', c.accent2) + line('M-7.6 14.2Q0 18 7.6 14.2', c.accent, 2.6),
  (c) => shape('M-4.2 0C-4.4 8 -6.4 13 -6.4 19C-6.4 28.4 6.4 28.4 6.4 19C6.4 13 4.4 8 4.2 0Z', c.dark) + line('M-3 25V22M0 25.8V22.6M3 25V22', c.light, 1.9),
  (c) => taper(4.8, 6.6, 26, c.dark) + shape('M-6.3 14Q0 17.4 6.3 14L6.6 19.4A6.6 6.6 0 0 1 -6.6 19.4Z', c.light) + line('M-2.2 25V22.2M2.2 25V22.2', c.dark, 1.8),
  (c) => shape('M-4.2 0C-4.2 2 -6.4 5 -6.4 9C-6.4 12 -4.8 14 -4.2 16.4C-6 21 -4 27.4 .2 27.4C4.6 27.4 6.2 21 4.4 16.4C5.6 14 6.6 12 6.6 9C6.6 5 4.2 2 4.2 0Z', c.dark) + line('M-3.8 16.6Q0 18.4 4 16.6', c.light, 2, 'opacity=".7"'),
  (c) => shape('M-7 0C-7 8 -4.4 18 -2.6 25A2.8 2.8 0 0 0 2.8 25C4.6 18 7 8 7 0Z', c.dark) + [[0, 7, 2], [-.6, 13, 1.7], [.4, 18.4, 1.4]].map(([x, y, r]) => circle(x, y, r, c.light)).join(''),
  (c) => shape('M-4.8 0C-7.6 7 -8.8 15 -7.4 21C-6 28 3 28 5 21C6.8 14 6.4 6 4.8 0Z', c.dark) + line('M-6.4 17Q-6.6 23 -1.6 24.4', c.light, 2.4, 'opacity=".7"'),
  (c) => shape('M-3.8 0C-3.8 5 -4 7 -5.4 10C-12 13 -11 24 -4.4 28C-5.6 23 -4 20 -.4 18.6C2 21 3 24 1.4 28C9.6 25 11.6 13 5.2 10C4 7 3.8 5 3.8 0Z', c.dark),
  (c) => shape('M-4.6 -1C-6 6 -6.4 13 -6 20A3.8 3.8 0 0 0 1 23A3.8 3.8 0 0 0 7 18A3.8 3.8 0 0 0 10 12C10 6 7 1 4.6 -1Z', c.dark) + line('M-1.4 7V15M3.4 5.4L4.6 12', c.light, 2.2, 'opacity=".8"'),
  (c) => line('M0 0C-2 8 -5 17 0 22.6C5.6 28 14.4 22.6 12 16C10 10.6 3 12 4 17.4', c.dark, 5) + line('M-1.6 8C-3 14 -3 18.6 .8 21.6C4.6 24.4 10.6 22 10.4 17.4', c.light, 1.6, 'opacity=".7"'),
  (c) => [[0, 1, 5], [.2, 8, 5.6], [0, 15, 5.8], [-.2, 22, 5]].map(([x, y, r]) => circle(x, y, r, c.dark)).join('') + line('M-4 4.8H4M-4.4 11.6H4.4M-4.2 18.6H4.2', c.light, 1.8, 'opacity=".6"'),
  (c) => taper(4.2, 4.6, 18, c.dark) + shape('M-4.6 13C-8.8 12 -10.4 16.6 -6.6 19.2C-6.4 28 6.8 28 6.8 19.4C6.8 15.6 5 13 4.6 13Z', c.heart) + line('M-4.4 13H4.4', c.white, 3.2),
  (c) => taper(5, 5.6, 26, c.dark) + line('M-5.6 14.4Q0 17 5.6 14.4', c.white, 2.4) + [-4, 0, 4].map((x) => circle(x, 16.4 - Math.abs(x) * .3, 2.4, c.accent)).join(''),
  (c) => taper(4.2, 4.4, 20, c.dark) + line('M-1.6 17L-7 23M0 18V25.4M1.6 17L7 23', c.dark, 3) + [[-7.6, 23.6], [0, 26.6], [7.6, 23.6]].map(([x, y]) => circle(x, y, 3, c.dark)).join('') + [[-7.6, 23.6], [0, 26.6], [7.6, 23.6]].map(([x, y]) => circle(x, y, 1.6, c.light)).join(''),
  (c) => shape('M-3 0C-3.4 8 -6.4 15 -6.2 20.6A6.2 6.2 0 0 0 6.2 20.6C6.4 15 3.4 8 3 0Z', c.dark) + line('M-3.2 20Q-2.8 23.2 0 23.8', c.light, 2, 'opacity=".7"'),
  (c) => shape('M-4 0C-4.4 7 -6.4 11 -6.4 17C-6.4 23.4 6.4 23.4 6.4 17C6.4 11 4.4 7 4 0Z', c.dark) + line('M-3.8 20.6V23.4M0 21.6V24.8M3.8 20.6V23.4', c.white, 2.8),
  (c) => taper(5, 6, 27, c.dark) + line('M-4.8 7.4Q0 9.6 4.8 7.4M-5 13.4Q0 15.8 5 13.4M-5.4 19.4Q0 22 5.4 19.4', c.accent2, 3),
];
/** side: -1 sinistra, 1 destra; holds: il braccio si alza per tenere qualcosa. */
export const limb = (kind, x, y, side, c, s, holds) =>
  `<g transform="translate(${f(x)} ${f(y)}) scale(${f(side * s * 100) / 100} ${f(s * 100) / 100}) rotate(${holds ? -76 : -36}) scale(1 ${holds ? .95 : 1.16})">${LIMBS[kind](c)}</g>`;

