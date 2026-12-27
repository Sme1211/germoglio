// L'indole di un Germoglio: gusti, temperamento e qualche parte del corpo in più.
import { Rng } from './rng.js';

/** Gusti da -2 (detesta) a +2 (adora). */
export const TASTES = ['rain', 'sun', 'wind', 'snow', 'storm'];
export const NATURE_GENES = {
  ears: 25, tail: 25, cheeks: 16, arms: 20,
  rain: 5, sun: 5, wind: 5, snow: 5, storm: 5,
  rhythm: 4, favorite: 36, quirk: 28, saying: 36,
};
/** Da 0 a 1: temperatura ideale, tolleranza, fiato, voglia di coccole, sete, compagnia, sonno, pazienza, allegria, parlantina. */
export const NATURE_TRAITS = ['comfort', 'tolerance', 'stamina', 'cuddly', 'thirst', 'social', 'sleepy', 'patience', 'cheer', 'talk'];
export const RHYTHMS = ['mattiniero', 'diurno', 'serale', 'nottambulo'];

export const FAVORITES = [
  'i sassi lisci', 'le nuvole a forma di pane', 'le lumache', 'il rumore della moka', 'i calzini spaiati', 'le lucine',
  'le bolle di sapone', 'gli ombrelli gialli', 'i semi di girasole', 'le scatole vuote', 'il profumo di bucato', 'le mele cotte',
  'i treni lontani', 'le ombre lunghe', 'i bottoni', 'le coccinelle', 'le pozzanghere', 'il pane tostato',
  'le comete', 'i ponti', 'le stampanti che ronzano', 'le tazze sbeccate', 'i grilli', 'le foglie croccanti',
  'le tende che si muovono', 'i gomitoli', 'le barchette di carta', 'i biscotti rotti', 'le chiavi vecchie', 'il vapore del tè', 'le mongolfiere', 'i cuscini',
  'le impronte', 'i sassi nel fiume', 'le cartoline', 'gli echi',
];
export const QUIRKS = [
  'parla con le formiche', 'conta tutto fino a sette', 'saluta la luna', 'cammina all\'indietro', 'colleziona briciole', 'starnutisce al sole',
  'si nasconde sempre nello stesso posto', 'canticchia stonato', 'dà un nome ai sassi', 'fa finta di dormire', 'annusa le ombre', 'si perde nei pensieri',
  'ride alle proprie battute', 'cerca la fine dell\'arcobaleno', 'fa la guardia al cancello', 'inventa parole',
  'dorme con un occhio aperto', 'mette in fila le foglie', 'fa l\'inchino a tutti', 'balla quando piove', 'ascolta i muri', 'assaggia il vento',
  'gira sempre a sinistra', 'tiene il conto degli starnuti', 'racconta storie ai vasi', 'cammina solo sulle ombre', 'saluta due volte', 'fa la faccia seria per gioco',
];
export const SAYINGS = [
  'Perbacchina', 'Santa zucchina', 'Per mille radici', 'Ohibò', 'Foglie e fulmini', 'Corbezzoli', 'Accipicchia', 'Per tutte le ghiande',
  'Mannaggia al vaso', 'Poffarbacco', 'Per un petalo', 'Capperi', 'Che linfa', 'Pala e paletta', 'Sacra cipolla', 'Urca',
  'Per la mia fogliolina', 'Zappa e rastrello', 'Mamma radice', 'Bombo e ape', 'Trallallà', 'Oh rapanelli', 'Cicoria', 'Misericordia dei cavoli',
  'Per il mio ciuffo', 'Santo cielo di basilico', 'Lumache e lampi', 'Porca paletta', 'Sorbole', 'Per cento bacche', 'Zucche e zucchette', 'Evviva la terra', 'Per una ghianda', 'Caspiterina', 'Oh prezzemolo', 'Tuoni e tulipani',
];

const round = (v) => Math.round(v * 1000) / 1000;
const clamp = (v) => Math.min(1, Math.max(0, v));

export function rollNature(seed) {
  const rng = new Rng(`indole:${seed}`);
  const genes = {}, traits = {};
  for (const [k, n] of Object.entries(NATURE_GENES)) genes[k] = [rng.int(n), rng.int(n)];
  for (const k of NATURE_TRAITS) traits[k] = round(rng.float());
  return { genes, traits };
}

/** Come per le altre parti: una copia per gene da ciascun genitore, gusti compresi. */
export function crossNature(a, b, seed) {
  const [x, y] = [a.nature, b.nature];
  const rng = new Rng(`indole-figli:${seed}`);
  const genes = {}, traits = {};
  for (const [k, n] of Object.entries(NATURE_GENES)) {
    const pair = [rng.pick(x.genes[k]), rng.pick(y.genes[k])];
    if (rng.chance(0.5)) pair.reverse();
    if (rng.chance(0.03)) pair[0] = rng.int(n);
    genes[k] = pair;
  }
  for (const k of NATURE_TRAITS) {
    const mix = rng.float();
    traits[k] = round(clamp(x.traits[k] * mix + y.traits[k] * (1 - mix) + rng.range(-0.12, 0.12)));
  }
  return { genes, traits };
}

/** L'indole che si vede: gusti da -2 a 2, temperatura ideale in gradi, limite di passi rispetto ai tuoi soliti. */
export function natureOf(genome) {
  const g = genome.nature;
  const gene = (k) => g.genes[k][0] % NATURE_GENES[k];
  const t = g.traits;
  return {
    ears: gene('ears'), tail: gene('tail'), cheeks: gene('cheeks'), arms: gene('arms'),
    ...Object.fromEntries(TASTES.map((k) => [k, gene(k) - 2])),
    rhythm: RHYTHMS[gene('rhythm')], favorite: FAVORITES[gene('favorite')], quirk: QUIRKS[gene('quirk')], saying: SAYINGS[gene('saying')],
    comfort: Math.round(10 + t.comfort * 18), tolerance: Math.round(5 + t.tolerance * 9),
    stamina: 0.6 + t.stamina * 1.3, lazy: t.stamina < 0.3, sporty: t.stamina > 0.65,
    cuddly: t.cuddly, petsLimit: 2 + Math.round(t.cuddly * 8), thirst: t.thirst, waterLimit: 2 + Math.round(t.thirst * 3),
    social: t.social, sleep: 6.5 + t.sleepy * 2.5, patience: t.patience, cheer: t.cheer, talk: t.talk,
  };
}

const TASTE_WORDS = {
  rain: 'la pioggia', sun: 'il sole', wind: 'il vento', snow: 'la neve', storm: 'i temporali',
};
const TO = { rain: 'alla pioggia', sun: 'al sole', wind: 'al vento', snow: 'alla neve', storm: 'ai temporali' };
const LEVELS = { '-2': 'Detesta', '-1': 'Non ama', 1: 'Gradisce', 2: 'Adora' };

/** Gusti da scoprire nell'Erbario: ognuno si svela la prima volta che si fa sentire. */
export function likesOf(n, sex) {
  const o = sex === 'femmina' ? 'a' : 'o';
  const pets = n.cuddly > 0.66 ? 'Non ha mai abbastanza coccole' : n.cuddly < 0.33 ? `Riservat${o}: poche coccole, ma sentite` : `Le coccole ${sex === 'femmina' ? 'le' : 'gli'} piacciono il giusto`;
  const pace = n.lazy ? 'Si stanca presto quando cammini tanto' : n.sporty ? 'Camminerebbe tutto il giorno' : 'Tiene bene il tuo passo';
  return {
    ...Object.fromEntries(TASTES.map((k) => [k, n[k] === 0 ? `Non fa caso ${TO[k]}` : `${LEVELS[n[k]]} ${TASTE_WORDS[k]}`])),
    temperature: `Sta bene intorno ai ${n.comfort} gradi${n.tolerance < 8 ? ', ma soffre gli sbalzi' : ''}`,
    pace, pets,
    water: n.thirst > 0.66 ? 'Berrebbe di continuo' : n.thirst < 0.33 ? 'Beve a piccoli sorsi' : 'Beve quando serve',
    social: n.social > 0.66 ? 'Vuole sempre compagnia' : n.social < 0.33 ? 'Ama starsene per conto suo' : 'Sta bene sia in compagnia sia no',
    sleep: `Vorrebbe che tu dormissi circa ${String(Math.round(n.sleep * 2) / 2).replace('.', ',')} ore`,
    rhythm: { mattiniero: 'Dà il meglio la mattina', diurno: 'Preferisce il pieno giorno', serale: 'Si accende verso sera', nottambulo: 'È nottambul' + o }[n.rhythm],
  };
}
export const LIKES = [...TASTES, 'temperature', 'pace', 'pets', 'water', 'social', 'sleep', 'rhythm'];
