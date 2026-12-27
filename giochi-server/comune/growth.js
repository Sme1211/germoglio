// Le regole della crescita. Principi decisi con il proprietario del gioco:
// non si muore, non si torna indietro, un giorno di riposo rallenta e basta,
// e i passi si confrontano con la TUA media, non con un numero uguale per tutti.

export const STAGES = ['seme', 'germoglio', 'arbusto', 'adulto'];
/** Punti totali per entrare in ogni stadio: circa 3, 14 e 45 giorni di vita normale. */
export const STAGE_POINTS = [0, 200, 930, 3000];

export const AXES = ['energia', 'altitudine', 'luna', 'calma', 'compagnia', 'casa'];

const PURE = {
  energia: 'Viandante', altitudine: 'Scalatore', luna: 'Notturno',
  calma: 'Sereno', compagnia: 'Festoso', casa: 'Custode',
};
const MIXED = {
  'energia+altitudine': 'Esploratore', 'energia+luna': 'Lunatico', 'energia+calma': 'Pellegrino',
  'energia+compagnia': 'Giramondo', 'energia+casa': 'Messaggero', 'altitudine+luna': 'Astronomo',
  'altitudine+calma': 'Eremita', 'altitudine+compagnia': 'Capocordata', 'altitudine+casa': 'Vedetta',
  'luna+calma': 'Sognatore', 'luna+compagnia': 'Cantastorie', 'luna+casa': 'Lanterna',
  'calma+compagnia': 'Giardiniere', 'calma+casa': 'Pantofolaio', 'compagnia+casa': 'Padrone di casa',
};
/** 6 forme pure + 15 miste + 1 in equilibrio = 22. */
export const FORMS = [...Object.values(PURE), ...Object.values(MIXED), 'Armonioso'];

const HINTS = {
  energia: 'Guarda sempre la porta di casa',
  altitudine: 'Sembra attratto dalle cose alte',
  luna: 'Di sera si sveglia di colpo',
  calma: 'Respira piano e sorride',
  compagnia: 'Cerca sempre qualcuno con cui stare',
  casa: 'Conosce ogni angolo della casa',
};

export const DEFAULT_STEPS = 5000;
export const CARE_LIMIT = { acqua: 2, carezza: 3 };
export const GAME_LIMIT = 3;

export const emptyDay = () => ({
  steps: 0, floors: 0, nightSteps: 0, walkMinutes: 0, acqua: 0, carezza: 0,
  games: 0, calmGames: 0, gardenHours: 0, friendHours: 0,
});

/** Media dei passi negli ultimi 14 giorni con dati, escluso oggi. */
export function usualSteps(days, today) {
  const past = Object.keys(days).filter((d) => d < today && days[d].steps > 0).sort().slice(-14);
  if (past.length < 3) return DEFAULT_STEPS;
  return Math.max(2000, past.reduce((sum, d) => sum + days[d].steps, 0) / past.length);
}

/** Punti di un giorno: da 20 (solo insieme) a 100. */
export function dayPoints(day, usual) {
  const steps = 30 * Math.min(1.5, day.steps / usual);
  const floors = 15 * Math.min(1, day.floors / 8);
  const care = 3 * Math.min(CARE_LIMIT.acqua, day.acqua) + 3 * Math.min(CARE_LIMIT.carezza, day.carezza);
  const games = 5 * Math.min(GAME_LIMIT, day.games);
  return Math.round(Math.min(100, 20 + steps + floors + care + games));
}

/** Quanto ogni giornata spinge verso le sei tendenze. */
export function dayAxes(day, usual) {
  return {
    energia: 10 * Math.min(2, day.steps / usual),
    altitudine: 10 * Math.min(2, day.floors / 6),
    luna: 14 * Math.min(1, day.nightSteps / 1500),
    calma: 2 * Math.min(5, day.acqua + day.carezza) + 5 * Math.min(2, day.calmGames),
    compagnia: Math.min(12, day.friendHours * 0.75),
    casa: Math.min(12, day.gardenHours * 0.5),
  };
}

export function totals(days) {
  const axes = Object.fromEntries(AXES.map((a) => [a, 0]));
  const sum = emptyDay();
  let points = 0;
  for (const date of Object.keys(days).sort()) {
    const day = days[date];
    const usual = day.usual ?? DEFAULT_STEPS;
    points += dayPoints(day, usual);
    const add = dayAxes(day, usual);
    for (const a of AXES) axes[a] += add[a];
    for (const k of Object.keys(sum)) sum[k] += day[k] ?? 0;
  }
  return { points, axes, sum };
}

export function stageFor(points) {
  let stage = 0;
  while (stage + 1 < STAGE_POINTS.length && points >= STAGE_POINTS[stage + 1]) stage++;
  return stage;
}

/** Avanzamento verso lo stadio successivo, da 0 a 1. */
export function stageProgress(points, stage) {
  if (stage >= STAGES.length - 1) return 1;
  const from = STAGE_POINTS[stage];
  return Math.min(1, Math.max(0, (points - from) / (STAGE_POINTS[stage + 1] - from)));
}

/** La forma adulta che nasce dalle tendenze: { name, axes: [una o due] o tutte }. */
export function formFor(axes) {
  const sorted = [...AXES].sort((a, b) => axes[b] - axes[a] || AXES.indexOf(a) - AXES.indexOf(b));
  const [first, second] = sorted;
  const last = sorted.at(-1);
  if (axes[first] <= 0) return { name: PURE.casa, axes: ['casa'] };
  if (axes[last] > 0 && axes[first] / axes[last] < 1.4) return { name: 'Armonioso', axes: [...AXES] };
  if (axes[first] >= axes[second] * 1.8) return { name: PURE[first], axes: [first] };
  const pair = AXES.filter((a) => a === first || a === second);
  return { name: MIXED[pair.join('+')], axes: pair };
}

/** Indizio per incuriosire senza svelare la forma. */
export function hintFor(axes) {
  const best = [...AXES].sort((a, b) => axes[b] - axes[a])[0];
  return axes[best] > 0 ? HINTS[best] : 'Aspetta di conoscerti';
}

export const LOOKS = {
  normale: 'In forma',
  morbidone: 'Morbidone',
  bonsai: 'Bonsai',
  fogliasecca: 'Fogliasecca',
  dormiglione: 'Dormiglione',
  spettinato: 'Spettinato',
};

/**
 * L'aspetto del momento, dagli ultimi 7 giorni finiti. Non è una punizione: cambia
 * da solo con le abitudini, e ogni aspetto visto resta nell'Erbario.
 */
export function lookFor(days, today) {
  const last = Object.keys(days).filter((d) => d < today).sort().slice(-7).map((d) => days[d]);
  if (last.length < 4) return 'normale';
  const avg = (f) => last.reduce((s, d) => s + f(d), 0) / last.length;
  const ratio = avg((d) => d.steps / (d.usual ?? DEFAULT_STEPS));
  const care = avg((d) => d.acqua + d.carezza);
  const water = avg((d) => d.acqua);
  const played = avg((d) => d.games);
  if (ratio > 1.4) return 'spettinato';
  if (ratio < 0.5 && care >= 2) return 'morbidone';
  if (ratio < 0.5 && care < 0.5 && played < 0.5) return 'bonsai';
  if (water < 0.3 && ratio >= 0.5) return 'fogliasecca';
  if (ratio < 0.7 && played < 0.5) return 'dormiglione';
  return 'normale';
}
