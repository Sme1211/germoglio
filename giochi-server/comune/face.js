// Il viso: occhi e bocche del DNA, più le espressioni dell'umore che ci passano sopra.
import { f, lerp, smooth, circle, ellipse, line, shape, at, leaf, petals, star, heart } from './brush.js';

// ---------- occhi e bocche ----------
export function eyesFor(kind, gap, r, c, closed) {
  if (closed) return [-1, 1].map((d) => line(`M${f(d * gap - r)} 0Q${f(d * gap)} ${f(r * 1.1)} ${f(d * gap + r)} 0`, c.ink, 3.4)).join('');
  const one = (d) => {
    const ball = (rx, ry) => ellipse(0, 0, rx, ry, c.ink);
    const shine = (s = 1) => circle(-r * .32, -r * .38, r * .34 * s, c.white);
    const white = ellipse(0, 0, r * 1.12, r * 1.2, c.white);
    switch (kind) {
      case 0: return ball(r * .8, r * .8) + shine(.8);
      case 1: return ball(r * .72, r) + shine(.8);
      case 2: return ball(r, r) + shine();
      case 3: return ball(r * 1.1, r * 1.15) + shine(1.15) + circle(r * .4, r * .42, r * .2, c.white);
      case 4: return ball(r * 1.12, r * 1.12) + ellipse(0, r * .35, r * .72, r * .55, c.accent) + shine(1.1);
      case 5: return white + circle(0, r * .1, r * .72, c.ink) + circle(-r * .2, -r * .15, r * .22, c.white);
      case 6: return shape(`M${f(-r * 1.05)} ${f(-r * .12 + d * 1.2)}Q0 ${f(-r * .5)} ${f(r * 1.05)} ${f(-r * .12 - d * 1.2)}C${f(r * 1.1)} ${f(r * 1.3)} ${f(-r * 1.1)} ${f(r * 1.3)} ${f(-r * 1.05)} ${f(-r * .12 + d * 1.2)}Z`, c.ink) + circle(-r * .3, r * .2, r * .26, c.white);
      case 7: return line(`M${f(-r)} ${f(r * .45)}Q0 ${f(-r * 1.2)} ${f(r)} ${f(r * .45)}`, c.ink, 4);
      case 8: return ball(r, r) + shine() + line(`M${f(d * r * .7)} ${f(-r * .8)}L${f(d * r * 1.35)} ${f(-r * 1.25)}M${f(d * r)} ${f(-r * .3)}L${f(d * r * 1.6)} ${f(-r * .55)}`, c.ink, 2.6);
      case 9: return ball(r * .82, r * 1.25) + shine();
      case 10: return ball(r * .9, r * .95) + shine() + line(`M${f(-r * .8)} ${f(-r * 1.75 - d * 1.5)}Q0 ${f(-r * 2.2)} ${f(r * .8)} ${f(-r * 1.75 + d * 1.5)}`, c.dark, 3.4);
      case 11: return d < 0 ? ball(r * 1.18, r * 1.18) + shine(1.1) : ball(r * .82, r * .82) + shine(.8);
      case 12: return white + circle(r * .32, 0, r * .68, c.ink) + circle(r * .12, -r * .24, r * .2, c.white);
      case 13: return ball(r, r * .92) + shine() + ellipse(0, r * .95, r * 1.1, r * .4, c.body);
      case 14: return at(0, 0, ellipse(0, 0, r * .74, r * 1.16, c.ink), d * 28) + shine(.8);
      case 15: return ball(r * 1.2, r * 1.2) + shine(1.2) + circle(r * .42, r * .3, r * .24, c.white) + circle(-r * .2, r * .6, r * .16, c.white);
      case 16: return shape(`M${f(-r * 1.1)} ${f(-r * .3)}H${f(r * 1.1)}A${f(r * 1.1)} ${f(r * 1.1)} 0 0 1 ${f(-r * 1.1)} ${f(-r * .3)}Z`, c.ink) + circle(-r * .36, r * .08, r * .24, c.white);
      case 17: return white + circle(0, r * .06, r * .84, c.leafDark) + circle(0, r * .06, r * .5, c.ink) + circle(-r * .3, -r * .3, r * .26, c.white);
      case 18: return ball(r * 1.08, r * 1.08) + circle(0, 0, r * .86, c.heart) + ellipse(0, 0, r * .28, r * .8, c.ink) + circle(-r * .36, -r * .38, r * .22, c.white);
      case 19: return ball(r * 1.08, r * 1.08) + shape(`M${f(-r * .1)} ${f(-r * .72)}A${f(r * .72)} ${f(r * .72)} 0 1 0 ${f(r * .66)} ${f(r * .3)}A${f(r * .6)} ${f(r * .6)} 0 0 1 ${f(-r * .1)} ${f(-r * .72)}Z`, c.accent2);
      case 20: return ball(r * 1.1, r * 1.1) + shine(1.2) + line(`M${f(-r * .7)} ${f(r * .52)}Q0 ${f(r * 1.05)} ${f(r * .7)} ${f(r * .52)}`, c.white, 2) + line(`M${f(-d * r * .7)} ${f(-r * 1.95)}L${f(d * r * .9)} ${f(-r * 1.5)}`, c.dark, 3);
      case 21: return ellipse(0, 0, r * 1.12, r * 1.16, c.white) + circle(r * .06 * -d, r * .28, r * .68, c.ink) + circle(-r * .2, r * .06, r * .22, c.white)
        + shape(`M${f(-r * 1.2)} ${f(-r * .1)}A${f(r * 1.2)} ${f(r * 1.24)} 0 0 1 ${f(r * 1.2)} ${f(-r * .1)}Q0 ${f(-r * .5)} ${f(-r * 1.2)} ${f(-r * .1)}Z`, c.accent);
      case 22: return d < 0 ? ball(r * 1.1, r * 1.14) + shine(1.1) + circle(r * .36, r * .4, r * .18, c.white) : line(`M${f(-r)} ${f(r * .1)}Q0 ${f(r * 1)} ${f(r)} ${f(r * .1)}`, c.ink, 3.6);
      case 23: return shape(`M0 ${f(-r * 1.5)}C${f(r * .5)} ${f(-r * .7)} ${f(r)} ${f(-r * .2)} ${f(r)} ${f(r * .3)}A${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r * .3)}C${f(-r)} ${f(-r * .2)} ${f(-r * .5)} ${f(-r * .7)} 0 ${f(-r * 1.5)}Z`, c.ink) + circle(-r * .32, r * .06, r * .32, c.white) + circle(r * .34, r * .62, r * .16, c.white);
      case 24: return ball(r * 1.04, r * 1.04) + circle(-r * .3, r * .26, r * .28, c.white) + shape(`M${f(-r * 1.2)} ${f(-r * .06)}A${f(r * 1.2)} ${f(r * 1.2)} 0 0 1 ${f(r * 1.2)} ${f(-r * .06)}Z`, c.body) + line(`M${f(-r * 1.14)} ${f(-r * .04)}H${f(r * 1.14)}`, c.ink, 3);
      case 25: return ball(r * 1.12, r * 1.12) + circle(0, r * .08, r * .8, d < 0 ? c.accent : c.heart) + circle(0, r * .08, r * .44, c.ink) + shine(1);
      case 26: return shape(`M${f(-r * 1.1)} ${f(r * .7)}C${f(-r * 1.2)} ${f(-r * 1.5)} ${f(r * 1.2)} ${f(-r * 1.5)} ${f(r * 1.1)} ${f(r * .7)}Q0 ${f(r * .2)} ${f(-r * 1.1)} ${f(r * .7)}Z`, c.ink) + circle(-r * .34, -r * .3, r * .3, c.white);
      case 27: return circle(0, 0, r * 1.5, c.light) + ball(r * .96, r * .96) + shine();
      case 28: return line(`M${f(-r)} ${f(-r * .2)}Q0 ${f(r * 1.2)} ${f(r)} ${f(-r * .2)}`, c.ink, 4) + line(`M${f(d * r)} ${f(-r * .2)}l${f(d * 4)} -3`, c.ink, 2.6);
      default: return ellipse(0, 0, r * 1.22, r * .96, c.ink) + circle(-r * .5, -r * .2, r * .28, c.white) + circle(r * .5, r * .22, r * .16, c.white);
    }
  };
  return [-1, 1].map((d) => at(d * gap, 0, `<g class="occhio">${one(d)}</g>`)).join('');
}

export const MOUTHS = [
  (c) => line('M-7 0Q0 8 7 0', c.ink, 3.2),
  (c) => line('M-4 0Q0 4.5 4 0', c.ink, 3.2),
  (c) => shape('M-8 -1H8C7 10 -7 10 -8 -1Z', c.ink) + ellipse(0, 6, 4, 2.4, c.blush),
  (c) => line('M-8 0Q-4 6 0 0Q4 6 8 0', c.ink, 3.2),
  (c) => ellipse(0, 3, 3.6, 4.2, c.ink),
  (c) => line('M-6 2Q2 6 7 -2', c.ink, 3.2),
  (c) => line('M-7 0Q0 7 7 0', c.ink, 3.2) + shape('M0 3.6H6V7A3 3 0 0 1 0 7Z', c.blush),
  (c) => shape('M-11 -2H11C10 13 -10 13 -11 -2Z', c.ink) + shape('M-9 -2H9L8 2H-8Z', c.white),
  (c) => line('M-4 0L0 3.4L4 0', c.ink, 3.2),
  (c) => line('M-8 0Q0 7 8 0', c.ink, 3.2) + shape('M-3.6 3.4H-.4V7.6H-3.6ZM.4 3.4H3.6V7.6H.4Z', c.white),
  (c) => line('M-8 0Q-4 6 0 0Q4 6 8 0', c.ink, 3.2) + shape('M-3 3.4Q0 1 3 3.4V7A3 3 0 0 1 -3 7Z', c.blush),
  (c) => heart(0, 3.4, 4.8, c.ink),
  (c) => line('M-6 1Q2 7 8 -2M6 -4Q10 -3 10 0', c.ink, 3),
  (c) => line('M-9 1Q-6 -3 -3 1T3 1T9 1', c.ink, 3),
  (c) => circle(3, 2, 3.2, c.ink) + line('M8 -1L11 -3M9 2.6H12', c.ink, 2),
  (c) => shape('M-10 -2Q0 1 10 -2Q9 9 0 9T-10 -2Z', c.white, `stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"`) + line('M-4 0V8M0 0V9M4 0V8', c.ink, 1.4),
  (c) => line('M-9 0Q0 6 9 0', c.ink, 3.2) + shape('M-6.6 1.8L-2.8 3L-4.4 8ZM6.6 1.8L2.8 3L4.4 8Z', c.white),
  (c) => line('M-8 -1Q0 7 8 -1', c.ink, 3.2) + line('M-3 7.4Q0 9.4 3 7.4', c.ink, 2.2),
  (c) => line('M-2 -2Q4 -2 1 1.6Q5 5 -2 5.4', c.ink, 3),
  (c) => shape('M-8 1Q0 -6 8 1Q0 4 -8 1Z', c.heart, `stroke="${c.heart}" stroke-width="2" stroke-linejoin="round"`) + shape('M-6 3.4Q0 6 6 3.4Q3 9 0 9T-6 3.4Z', '#f29a3f'),
  (c) => line('M-12 -2Q0 10 12 -2', c.ink, 3.2),
  (c) => line('M-5 2H5', c.ink, 3.2),
  (c) => ellipse(0, 3.4, 5.4, 6, c.ink) + ellipse(0, 6.4, 3.4, 2.4, c.blush),
];

// ---------- espressioni ----------
/**
 * Ogni umore tocca solo quello che serve: gli occhi restano i suoi, cambiano palpebre,
 * sopracciglia, bocca e quello che gli gira intorno.
 */
export const FACES = {
  felice: { mouth: 'riso', cheeks: 1.25 },
  scatenato: { eyes: 'archi', mouth: 'riso', cheeks: 1.3, around: 'note' },
  innamorato: { eyes: 'archi', mouth: 'gatto', cheeks: 1.5, around: 'cuori' },
  orgoglioso: { eyes: 'chiusi', mouth: 'sorriso', around: 'scintille' },
  beato: { eyes: 'chiusi', mouth: 'sorriso', cheeks: 1.2 },
  curioso: { mouth: 'oh', brow: 'uno', around: 'domanda' },
  annoiato: { lid: .5, mouth: 'dritta' },
  stanco: { lid: .45, brow: 'triste', mouth: 'anf', around: 'goccia' },
  assonnato: { lid: .62, mouth: 'sbadiglio', around: 'zeta' },
  accaldato: { brow: 'triste', mouth: 'lingua', cheeks: 1.6, around: 'sudore' },
  infreddolito: { mouth: 'trema', brow: 'triste', cold: true, around: 'brividi' },
  triste: { brow: 'triste', mouth: 'giu', around: 'lacrima' },
  imbronciato: { lid: .28, brow: 'broncio', mouth: 'muso', cheeks: 1.5 },
  arrabbiato: { lid: .2, brow: 'broncio', mouth: 'grr', cheeks: 1.7, around: 'fumo' },
  spaventato: { eyes: 'sgranati', brow: 'triste', mouth: 'trema', around: 'allarme' },
};
export const MOOD_MOUTHS = {
  riso: (c) => shape('M-10 -2Q0 1 10 -2C10 12 -10 12 -10 -2Z', c.ink) + ellipse(0, 6.4, 5, 2.8, c.blush),
  gatto: (c) => line('M-8 0Q-4 6 0 0Q4 6 8 0', c.ink, 3.2),
  sorriso: (c) => line('M-8 -1Q0 8 8 -1', c.ink, 3.2),
  oh: (c) => ellipse(0, 3, 4, 4.8, c.ink),
  dritta: (c) => line('M-6 2H6', c.ink, 3.2),
  anf: (c) => shape('M-7 5Q0 -5 7 5Q0 8 -7 5Z', c.ink),
  sbadiglio: (c) => ellipse(0, 4.5, 6, 7.5, c.ink) + ellipse(0, 9, 3.6, 2.4, c.blush),
  lingua: (c) => shape('M-8 -1H8C8 8 -8 8 -8 -1Z', c.ink) + shape('M-3 3H4V10A3.5 3.5 0 0 1 -3 10Z', c.blush),
  trema: (c) => line('M-9 3L-6 0L-3 4L0 0L3 4L6 0L9 3', c.ink, 2.8),
  giu: (c) => line('M-7 6Q0 -2 7 6', c.ink, 3.2),
  muso: (c) => line('M-5 5Q0 0 5 5', c.ink, 3.4) + line('M-2.4 9H2.4', c.dark, 2.4),
  grr: (c) => shape('M-10 0H10V8H-10Z', c.ink) + shape('M-8 2H-4V6H-8ZM-2 2H2V6H-2ZM4 2H8V6H4Z', c.white),
};
export const sweat = (x, y, s = 1) => at(x, y, shape('M0 -8C4 -2 6 1 6 4A6 6 0 0 1 -6 4C-6 1 -4 -2 0 -8Z', '#8fd3f5') + circle(-2, 4, 1.6, '#ffffff'), 0, s);
export const AROUND = {
  note: (w, h, c) => [[-w - 10, h * .2, c.accent], [w + 10, h * .06, c.heart]].map(([x, y, k], i) => at(x, y, line('M4 8V-10Q12 -9 12 -2', k, 3) + ellipse(0, 9, 5, 4, k), i ? 8 : -12)).join(''),
  cuori: (w, h, c) => heart(-w - 7, h * .16, 9, '#ff8fa3') + heart(w + 9, h * .02, 12, '#ff8fa3') + heart(w + 20, h * .32, 6.5, '#ffb3c1'),
  scintille: (w, h, c) => [[-w - 9, h * .1, 8], [w + 11, -2, 10], [w + 15, h * .36, 6]].map(([x, y, r]) => shape(`M${f(x)} ${f(y - r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x - r)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - r)}Z`, c.heart)).join(''),
  domanda: (w, h, c) => at(w + 12, h * .04, line('M-6 -8Q-6 -16 2 -16Q10 -16 9 -8Q8 -3 1 0V4', c.light, 4) + circle(1, 11, 2.8, c.light), 10),
  goccia: (w, h) => sweat(w * .82, h * .06, .95),
  zeta: (w, h, c) => at(w + 8, -2, line('M0 0H10L0 12H10', c.light, 3.4) + at(17, -18, line('M0 0H8L0 10H8', c.light, 3))),
  sudore: (w, h) => sweat(-w * .86, h * .1, .9) + sweat(w * .9, h * .04, 1.1) + sweat(w + 9, h * .34, .8),
  brividi: (w, h) => [-1, 1].map((d) => line(`M${f(d * (w + 8))} ${f(h * .3)}q${d * 6} 6 0 12t0 12M${f(d * (w + 18))} ${f(h * .36)}q${d * 5} 5 0 10t0 10`, '#a9dcf7', 3)).join(''),
  lacrima: () => '',
  fumo: (w, h) => [-1, 1].map((d) => circle(d * (w + 7), h * .16, 6, '#e8eee9', 'opacity=".9"') + circle(d * (w + 16), h * .1, 4.6, '#e8eee9', 'opacity=".75"') + circle(d * (w + 23), h * .03, 3, '#e8eee9', 'opacity=".6"')).join(''),
  allarme: (w, h, c) => at(w + 13, h * .02, line('M0 -14V0', c.heart, 5) + circle(0, 9, 3, c.heart), 12) + sweat(-w * .86, h * .08, .85),
};
export function brows(kind, gap, r, c) {
  if (kind === 'uno') return line(`M${f(gap - r)} ${f(-r * 1.75)}Q${f(gap)} ${f(-r * 2.4)} ${f(gap + r)} ${f(-r * 1.75)}`, c.ink, 3);
  const [inner, outer] = kind === 'triste' ? [-r * 2.05, -r * 1.35] : [-r * 1.2, -r * 1.95];
  return [-1, 1].map((d) => line(`M${f(d * (gap - r * .85))} ${f(inner)}L${f(d * (gap + r * .85))} ${f(outer)}`, c.ink, 3.2)).join('');
}
/** Occhi secondo l'umore; le palpebre coprono gli occhi suoi, senza sostituirli. */
export function moodEyes(face, kind, gap, r, c) {
  if (face.eyes === 'chiusi') return eyesFor(kind, gap, r, c, true);
  if (face.eyes === 'archi') return [-1, 1].map((d) => line(`M${f(d * gap - r)} ${f(r * .45)}Q${f(d * gap)} ${f(-r * 1.2)} ${f(d * gap + r)} ${f(r * .45)}`, c.ink, 4)).join('');
  if (face.eyes === 'sgranati') return [-1, 1].map((d) => at(d * gap, 0, `<g class="occhio">${circle(0, 0, r * 1.3, c.white) + circle(0, 0, r * .5, c.ink)}</g>`)).join('');
  const own = eyesFor(kind, gap, r, c, false);
  // Gli occhi ad arco non hanno palpebre: per loro bastano sopracciglia e bocca.
  if (!face.lid || kind === 7) return own;
  const R = r * 1.34, y = -R + 2 * R * face.lid;
  const half = Math.sqrt(R * R - y * y);
  return own + [-1, 1].map((d) => at(d * gap, 0, shape(`M${f(-half)} ${f(y)}A${f(R)} ${f(R)} 0 ${y > 0 ? 1 : 0} 1 ${f(half)} ${f(y)}Z`, c.body) + line(`M${f(-half * .92)} ${f(y)}H${f(half * .92)}`, c.ink, 3))).join('');
}
export const around = (face, w, h, c) => (face.around ? `<g class="umore">${AROUND[face.around](w, h, c)}</g>` : '');

