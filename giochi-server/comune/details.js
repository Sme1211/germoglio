// L'elenco delle parti di un Germoglio, per i "Dettagli" dell'Erbario: nome, inquadratura e quando si scopre.
import { expressed, stylesOf } from './genome.js';
import { natureOf } from './nature.js';
import { AXES } from './growth.js';
import { NAMES, STYLES, WEARS, colorName } from './names.js';
import { FLOWERS } from './parts.js';
import { colorsFor, extrasFor } from './draw.js';
import { semeFesta } from './feste-semi.js';

const TITLES = {
  color: 'Colori', body: 'Corpo', pattern: 'Motivo', eyes: 'Occhi', mouth: 'Bocca', cheeks: 'Guance', top: 'Ciuffo',
  ears: 'Orecchie', arms: 'Braccia e mani', tail: 'Coda', feet: 'Piedi', detail: 'Segno particolare', mutation: 'Mutazione',
};
const EMPTY = { ears: 'Senza orecchie', tail: 'Senza coda' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * [{ id, key, title, name, since, known, worn, colors? }]
 * id: la voce nella Collezione (null se non è una parte); since: fase in cui si scopre; known: si è già scoperta; worn: oggi si vede addosso (il tetto agli extra può nasconderla).
 */
export function detailsOf(genome, { stage, axes = [], wear = null }) {
  const x = expressed(genome), style = stylesOf(genome);
  const shown = extrasFor(genome, { stage, axes, wear });
  const part = (key, since, name, worn = true, more = {}) => ({ key, title: TITLES[key], name, since, known: stage >= since, worn, ...more });
  const gene = (key, since, worn) => part(key, since, NAMES[key][x[key]] ?? EMPTY[key], worn, { id: NAMES[key][x[key]] ? `${key}:${x[key]}` : null });
  const c = colorsFor(x, 'normale'), festa = semeFesta(x.mutation), rara = festa?.nome ?? (x.mutation && cap(x.mutation));
  const body = [
    part('color', 0, x.mutation ? rara : colorName(x.palette), true, { id: x.mutation ? null : `color:${x.palette}`, colors: [c.body, c.light, c.dark, c.accent, c.accent2, c.leaf] }),
    part('mutation', 0, x.mutation ? rara : 'Nessuna', true, { id: x.mutation ? `${festa ? 'festa' : 'mutation'}:${x.mutation}` : null }),
    gene('body', 1), gene('pattern', 1), gene('eyes', 1), gene('mouth', 1), gene('cheeks', 1), gene('feet', 1),
    part('detail', 1, cap(x.detail), Boolean(shown.detail), { id: `detail:${x.detail}` }),
    gene('ears', 1, shown.ears || !NAMES.ears[x.ears]),
    gene('top', FLOWERS.has(x.top) ? 3 : 2), gene('arms', 2), gene('tail', 2, shown.tail || !NAMES.tail[x.tail]),
  ].filter((p) => !festa || !['pattern', 'top', 'detail'].includes(p.key)); // un seme di festa ha buccia e ciuffo suoi
  const memories = axes.length === AXES.length ? ['armonia'] : axes;
  return {
    body,
    memories: stage === 3 ? memories.map((key) => ({ id: `${key}:${style[key]}`, key, title: 'Ricordo della crescita', name: STYLES[key][style[key]], known: true, worn: shown.memories.includes(key) })) : [],
    wardrobe: WEARS.map((key) => ({ id: `${key}:${style[key]}`, key, title: { ombrello: 'Per la pioggia', cappello: 'Per il freddo', occhiali: 'Per il sole', sciarpa: 'Per il vento', ventaglio: 'Per il caldo' }[key], name: STYLES[key][style[key]], known: true, worn: wear === key })),
  };
}

// [misura, fase in cui si vede, parola bassa, parola alta, raro basso, raro alto]
const SHAPE = [
  ['height', 1, 'Piccolin@', 'Alt@', 'Minuscol@', 'Altissim@'],
  ['width', 1, 'Snell@', 'Paffut@', 'Sottile come uno stelo', 'Rotondissim@'],
  ['eyeSize', 1, 'Occhi piccoli', 'Occhi grandi', 'Occhi piccolissimi', 'Occhi enormi'],
  ['eyeGap', 1, 'Occhi vicini', 'Occhi distanti', 'Occhi vicinissimi', 'Occhi lontanissimi'],
  ['patternSize', 1, 'Motivo minuto', 'Motivo largo', 'Motivo finissimo', 'Motivo gigante'],
  ['topSize', 2, 'Ciuffo corto', 'Ciuffo folto', 'Ciuffo minuscolo', 'Ciuffo enorme'],
];
const TEMPER = [
  ['patience', 0, 'Impaziente', 'Paziente', 'Impazientissim@', 'Pazienza infinita'],
  ['cheer', 0, 'Seri@', 'Allegr@', 'Serissim@', 'Allegria contagiosa'],
  ['talk', 0, 'Di poche parole', 'Chiacchieron@', 'Quasi mut@', 'Non sta mai zitt@'],
];
/** Una misura è rara quando cade nel 2 per cento più basso o più alto: una su 50 per parte. */
const isRare = (v) => v < 0.02 || v > 0.98;

/** La corporatura, il temperamento e le misure rare, a parole; "@" diventa o oppure a. */
export function traitsOf(genome, stage) {
  const x = expressed(genome), n = natureOf(genome);
  const word = (t) => t.replace('Chiacchieron@', x.sex === 'femmina' ? 'Chiacchierona' : 'Chiacchierone').replaceAll('@', x.sex === 'femmina' ? 'a' : 'o');
  const read = (table, from) => table.filter(([k, since]) => stage >= since && (from[k] < 0.33 || from[k] > 0.66) && !isRare(from[k])).map(([k, , low, high]) => word(from[k] < 0.5 ? low : high));
  const rare = (table, from) => table.filter(([k, since]) => stage >= since && isRare(from[k])).map((r) => word(from[r[0]] < 0.5 ? r[4] : r[5]));
  return { build: read(SHAPE, x), temper: read(TEMPER, n), rare: [...rare(SHAPE, x), ...rare(TEMPER, n)] };
}
