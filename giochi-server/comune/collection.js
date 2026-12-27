// La Collezione dell'Erbario: ogni parte che esiste, con un esempio a colori e la sua sagoma da scoprire.
// Una parte si sblocca quando un tuo Germoglio la mostra, e resta sbloccata per sempre.
import { newGenome, expressed, sexOf, stylesOf, GENES, DETAILS, MUTATIONS } from './genome.js';
import { AXES, FORMS, LOOKS, formFor } from './growth.js';
import { NAMES, STYLES, WEARS, colorName } from './names.js';
import { MOODS } from './mood.js';
import { detailsOf } from './details.js';
import { drawGermoglio, colorsFor } from './draw.js';
import { bodyPath, BODIES, patternFor, cheek } from './parts.js';
import { eyesFor, MOUTHS } from './face.js';
import { Rng } from './rng.js';
import { SEMI_FESTA } from './feste-semi.js';
import { FESTE } from './feste.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const genes = (key, title) => ({ key, title, items: NAMES[key].map((name, i) => name && { id: `${key}:${i}`, name }).filter(Boolean) });
const styles = (keys) => keys.flatMap((k) => STYLES[k].map((name, i) => ({ id: `${k}:${i}`, name })));
const words = (key, list) => list.map((k) => ({ id: `${key}:${k}`, name: cap(k) }));
const named = (key, names) => Object.entries(names).filter(([k]) => k !== 'normale').map(([k, name]) => ({ id: `${key}:${k}`, name }));

/** [{ key, title, items: [{ id, name }] }]: l'ordine è quello della pagina. */
export const COLLECTION = [
  genes('body', 'Corpi'), { key: 'color', title: 'Colori', items: Array.from({ length: GENES.palette }, (_, i) => ({ id: `color:${i}`, name: colorName(i) })) },
  genes('pattern', 'Macchie e motivi'), genes('eyes', 'Occhi'), genes('mouth', 'Bocche'), genes('cheeks', 'Guance'), genes('top', 'Ciuffi'),
  genes('ears', 'Orecchie'), genes('arms', 'Braccia e mani'), genes('tail', 'Code'), genes('feet', 'Piedi'),
  { key: 'femmina', title: 'Segni delle femmine', items: words('detail', DETAILS.femmina) }, { key: 'maschio', title: 'Segni dei maschi', items: words('detail', DETAILS.maschio) },
  { key: 'wear', title: 'Accessori per il meteo', items: styles(WEARS) }, { key: 'memory', title: 'Ricordi della crescita', items: styles([...AXES, 'armonia']) },
  { key: 'form', title: 'Forme adulte', items: FORMS.map((name) => ({ id: `form:${name}`, name })) },
  { key: 'mood', title: 'Umori', items: named('mood', MOODS) }, { key: 'look', title: 'Aspetti buffi', items: named('look', LOOKS) },
  { key: 'mutation', title: 'Mutazioni rare', items: words('mutation', MUTATIONS) },
  ...Object.entries(SEMI_FESTA).map(([k, list]) => ({ key: `festa-${k}`, title: `Semi rarissimi: ${FESTE[k]?.nome ?? 'Compleanno'}`, items: list.map((s, i) => ({ id: `festa:${k}:${i + 1}`, name: s.nome })) })),
];
const IDS = new Set(COLLECTION.flatMap((g) => g.items.map((i) => i.id)));
export const COLLECTION_SIZE = IDS.size;

/** Le parti che un Germoglio mostra adesso. "Senza orecchie" e simili non sono parti. */
export function partsSeen(genome, { stage, axes = [], wear = null, look = 'normale', mood = null, form = null }) {
  const d = detailsOf(genome, { stage, axes, wear });
  return [...d.body, ...d.memories].filter((p) => p.known).map((p) => p.id)
    .concat(d.wardrobe.filter((p) => p.worn).map((p) => p.id), `look:${look}`, `mood:${mood}`, `form:${form}`).filter((id) => IDS.has(id));
}

// ---------- esempi ----------
const find = (ok) => { for (let i = 0; ; i++) { const g = newGenome(`base${i}`); if (ok(g)) return g; } };
export const baseFor = (sex, detail) => find((g) => { const s = sexOf(g); return s.sex === sex && (!detail || s.detail === detail); });
/** Un Germoglio semplice, su cui provare un pezzo alla volta. */
export function plain(from, parts = {}, more = {}) {
  const g = structuredClone(from);
  Object.assign(g, { mutation: null }, more);
  Object.assign(g.genes, { body: [0, 0], pattern: [0, 0], palette: [8, 8], eyes: [2, 2], mouth: [0, 0], top: [0, 0], feet: [0, 0] });
  Object.assign(g.nature.genes, { ears: [0, 0], tail: [0, 0], cheeks: [0, 0], arms: [0, 0] });
  Object.assign(g.traits, { height: .5, width: .6, topSize: .5, topTilt: .5, eyeGap: .45, eyeSize: .7, faceY: .3, patternSize: .5, hue: .5, blush: .7 });
  for (const [k, v] of Object.entries(parts)) (k in g.genes ? g.genes : g.nature.genes)[k] = [v, v];
  return g;
}
/** Le abitudini che portano a ogni forma adulta. */
export const FORM_AXES = Object.fromEntries([...AXES.map((a) => [a]), ...AXES.flatMap((a, i) => AXES.slice(i + 1).map((b) => [a, b])), AXES].map((mix) => {
  const r = formFor(Object.fromEntries(AXES.map((a) => [a, mix.includes(a) ? 10 : 1])));
  return [r.name, r.axes];
}));
const her = baseFor('femmina'), him = baseFor('maschio');

/** Il disegno di una parte sbloccata, oppure { colors } per una tavolozza. */
export function sampleOf(id, n = 0) {
  const [key, value] = id.split(':');
  const i = Number(value);
  const draw = (g, o) => ({ svg: drawGermoglio(g, { stage: 3, ...o }) });
  if (key === 'color') {
    const c = colorsFor(expressed(plain(her, { palette: i })), 'normale');
    return { colors: [c.body, c.light, c.dark, c.accent, c.accent2, c.leaf] };
  }
  const palette = (n * 5 + 3) % 16;
  if (key in NAMES) return draw(plain(her, { pattern: 1, palette, [key]: i }), { focus: key });
  if (key === 'detail') return draw(plain(baseFor(DETAILS.femmina.includes(value) ? 'femmina' : 'maschio', value), { palette, pattern: 1 }), { focus: 'detail' });
  if (key in STYLES) return draw(plain(find((g) => stylesOf(g)[key] === i), { palette, pattern: 1 }), { focus: key });
  if (key === 'form') return draw(plain(him, { palette, pattern: 1 }), { axes: FORM_AXES[value] });
  if (key === 'festa') return draw(plain(n % 2 ? him : her, {}, { mutation: id.slice(6) }), {});
  if (key === 'mutation') return draw(plain(her, { pattern: 1, top: 8 }, { mutation: value }), {});
  return draw(plain(n % 2 ? him : her, { palette, pattern: 1 }), { [key]: value }); // umore o aspetto
}

/** La sagoma di una parte da scoprire. Quelle dentro al corpo si disegnano da sole, o sparirebbero nel nero. */
export function shadowOf(id) {
  const [key, value] = id.split(':');
  const i = Number(value);
  const black = Object.fromEntries(['body', 'light', 'dark', 'ink', 'leaf', 'leafDark', 'accent', 'accent2', 'blush', 'white', 'heart'].map((k) => [k, '#000000']));
  const svg = (box, inner) => `<svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"${key === 'pattern' ? '' : ' class="nera"'}>${inner}</svg>`;
  if (key === 'color') return null;
  if (key === 'eyes') return svg('-30 -30 60 60', eyesFor(i, 14, 8, black, false));
  if (key === 'mouth') return svg('-20 -16 40 40', MOUTHS[i](black));
  if (key === 'cheeks') return svg('-26 -26 52 52', cheek(i, -13, 0, black, 1) + cheek(i, 13, 0, black, 1));
  if (key === 'pattern') {
    const w = 47, h = 106, d = bodyPath(BODIES[0], w, h, 0, 1), clip = `ombra${i}`;
    return svg('-60 -7 120 120', `<defs><clipPath id="${clip}"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#4a7560"/><g clip-path="url(#${clip})">${patternFor(i, w, h, .5, black, new Rng('ombra'))}</g>`);
  }
  return sampleOf(id).svg;
}
