// Il DNA di un Germoglio. Ogni gene ha due copie (una per genitore): se ne vede
// una sola, l'altra resta nascosta e può ricomparire nei figli.
import { Rng } from './rng.js';
import { natureOf, rollNature, crossNature, NATURE_GENES } from './nature.js';
import { STYLES } from './names.js';

export const GENOME_VERSION = 2;

/** Quante varianti esistono per ogni parte. Aggiungerne in fondo non cambia chi esiste già. */
export const GENES = {
  body: 25, pattern: 36, palette: 64, eyes: 30, mouth: 23, top: 46, feet: 19, character: 12,
};

/** Valori continui, da 0 a 1: sono loro a rendere quasi impossibili i gemelli. */
export const TRAITS = ['height', 'width', 'topSize', 'topTilt', 'eyeGap', 'eyeSize', 'faceY', 'patternSize', 'hue', 'blush'];

export const MUTATIONS = ['cristallo', 'oro', 'stelle', 'lucciola', 'arcobaleno', 'neve', 'aurora', 'caramella', 'opale', 'lava', 'tramonto', 'laguna', 'smeraldo', 'zucchero'];
export const MUTATION_CHANCE = 1 / 500;

export const SEXES = ['maschio', 'femmina'];
/** Dettagli che distinguono i due sessi: quattordici a testa, disegnati in wear.js. */
export const DETAILS = {
  femmina: ['fiocco', 'fiore', 'ciglia', 'orecchini', 'collana', 'nastro', 'farfalla', 'coroncina', 'ciliegie', 'ciondolo', 'cerchietto', 'treccine', 'spilla', 'gorgiera'],
  maschio: ['papillon', 'baffetti', 'sopracciglia', 'cravatta', 'bretelle', 'toppa', 'cappellino', 'monocolo', 'medaglia', 'piuma', 'bombetta', 'pizzetto', 'bandana', 'stella da sceriffo'],
};

export const CHARACTERS = ['timido', 'curioso', 'pigro', 'spavaldo', 'dolce', 'burlone', 'sognatore', 'brontolone',
  'goloso', 'vanitoso', 'saggio', 'pasticcione'];

export function newGenome(seed) {
  const rng = new Rng(`germoglio:${seed}`);
  const genes = {};
  for (const [name, n] of Object.entries(GENES)) genes[name] = [rng.int(n), rng.int(n)];
  const traits = {};
  for (const name of TRAITS) traits[name] = round(rng.float());
  const mutation = rng.chance(MUTATION_CHANCE) ? rng.pick(MUTATIONS) : null;
  return { version: GENOME_VERSION, seed: String(seed), genes, traits, mutation, nature: rollNature(seed) };
}

/** Incrocio: una copia di ogni gene da ciascun genitore, più piccole variazioni. */
export function crossGenomes(a, b, seed) {
  if (!canCross(a, b)) throw new Error('Servono un maschio e una femmina');
  const rng = new Rng(`incrocio:${seed}`);
  const genes = {};
  for (const [name, n] of Object.entries(GENES)) {
    const pair = [rng.pick(a.genes[name]), rng.pick(b.genes[name])];
    if (rng.chance(0.5)) pair.reverse(); // la prima copia è quella che si vede
    if (rng.chance(0.03)) pair[0] = rng.int(n);
    genes[name] = pair;
  }
  const traits = {};
  for (const name of TRAITS) {
    const mix = rng.float();
    traits[name] = round(clamp(a.traits[name] * mix + b.traits[name] * (1 - mix) + rng.range(-0.12, 0.12)));
  }
  // Una mutazione si eredita una volta su quattro; altrimenti vale la rarità normale.
  // I semi delle feste invece sono unici: "natale:2" non passa ai figli.
  const inherited = [a.mutation, b.mutation].filter((m) => m && !m.includes(':'));
  const mutation = inherited.length && rng.chance(0.25) ? rng.pick(inherited)
    : rng.chance(MUTATION_CHANCE) ? rng.pick(MUTATIONS) : null;
  return { version: GENOME_VERSION, seed: String(seed), genes, traits, mutation, nature: crossNature(a, b, seed) };
}

/**
 * Da chi arriva ogni parte che si vede in un figlio: { body: { from, hidden }, ... }.
 * from: 'madre', 'padre', 'entrambi' o 'nuova' (variazione tutta sua); hidden: nel genitore non si vedeva.
 */
export function heritage(child, mother, father) {
  const genesOf = (g) => ({ ...g.genes, ...Object.fromEntries(['ears', 'tail', 'cheeks', 'arms'].map((k) => [k, g.nature.genes[k]])) });
  const [c, m, f] = [child, mother, father].map(genesOf);
  return Object.fromEntries(Object.keys(c).map((k) => {
    const v = c[k][0], inM = m[k].includes(v), inF = f[k].includes(v);
    const givers = [inM && m[k], inF && f[k]].filter(Boolean);
    return [k, { from: inM && inF ? 'entrambi' : inM ? 'madre' : inF ? 'padre' : 'nuova', hidden: givers.length > 0 && givers.every((pair) => pair[0] !== v) }];
  }));
}

/** Sesso e dettaglio nascono dal seme, in una sequenza a parte. */
export function sexOf(genome) {
  const rng = new Rng(`sesso:${genome.seed}`);
  const sex = SEXES[rng.int(2)];
  return { sex, detail: DETAILS[sex][rng.int(DETAILS[sex].length)] };
}

/** Lo stile dei suoi accessori, deciso una volta per tutte dal seme. */
export function stylesOf(genome) {
  const rng = new Rng(`stile:${genome.seed}`);
  return Object.fromEntries(Object.entries(STYLES).map(([k, list]) => [k, rng.int(list.length)]));
}

/** Per far nascere un seme servono un maschio e una femmina. */
export const canCross = (a, b) => sexOf(a).sex !== sexOf(b).sex;

/** Le parti che si vedono davvero. */
export function expressed(genome) {
  const out = {};
  for (const name of Object.keys(GENES)) out[name] = genome.genes[name][0] % GENES[name];
  const { ears, tail, cheeks, arms } = natureOf(genome);
  return { ...out, ...genome.traits, ...sexOf(genome), ears, tail, cheeks, arms, mutation: genome.mutation };
}

export const characterOf = (genome) => CHARACTERS[expressed(genome).character];

/** Combinazioni visibili senza contare misure, mutazioni, forme adulte e accessori. */
export const visibleCombinations = () =>
  Object.entries(GENES).filter(([k]) => k !== 'character').reduce((n, [, v]) => n * v, (DETAILS.femmina.length + DETAILS.maschio.length) * NATURE_GENES.ears * NATURE_GENES.tail * NATURE_GENES.cheeks * NATURE_GENES.arms);

const clamp = (v) => Math.min(1, Math.max(0, v));
const round = (v) => Math.round(v * 1000) / 1000;
