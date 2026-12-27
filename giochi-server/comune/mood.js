// L'umore del momento: nasce dall'incontro tra l'indole e quello che succede.
// Regola fissa: l'umore cambia faccia e frasi, mai la crescita. Il broncio è buffo, non una punizione.
import { Rng } from './rng.js';
import { natureOf } from './nature.js';
import { characterOf } from './genome.js';
import { POCO } from './cura.js';

export const MOODS = {
  sereno: 'Tranquillo', felice: 'Felice', scatenato: 'Scatenato', innamorato: 'Pieno di coccole', orgoglioso: 'Orgoglioso',
  beato: 'Beato', curioso: 'Curioso', annoiato: 'Annoiato', stanco: 'Stanco', assonnato: 'Assonnato', accaldato: 'Accaldato',
  infreddolito: 'Infreddolito', triste: 'Un po\' triste', imbronciato: 'Imbronciato', arrabbiato: 'Arrabbiato', spaventato: 'Spaventato',
};

/** Reazione a un tocco: vale qualche minuto. */
export const TOUCH_TIME = 4 * 60_000;

const BASE = {
  timido: 'curioso', curioso: 'curioso', pigro: 'beato', spavaldo: 'orgoglioso', dolce: 'felice',
  burlone: 'scatenato', sognatore: 'beato', brontolone: 'imbronciato',
  goloso: 'felice', vanitoso: 'orgoglioso', saggio: 'beato', pasticcione: 'curioso',
};
const CONDITION_TASTE = { pioggia: 'rain', temporale: 'storm', neve: 'snow', vento: 'wind', sole: 'sun' };

/**
 * Le reazioni ai passi, in ordine: servono anche all'orologio per cambiare umore fuori casa.
 * [{ steps, mood, reason }]
 */
export function walkMoods(n, usual) {
  const limit = n.stamina * usual;
  const out = [{ steps: limit, mood: 'stanco', reason: 'stanchezza' }, { steps: limit * 1.25, mood: 'accaldato', reason: 'sudore' }];
  if (n.patience < 0.5) out.push({ steps: limit * 1.6, mood: 'imbronciato', reason: 'troppi-passi' });
  if (limit > usual * 0.95) out.unshift({ steps: usual * 0.8, mood: 'orgoglioso', reason: 'bella-camminata' });
  return out.map((x) => ({ ...x, steps: Math.round(x.steps / 50) * 50 }));
}

/**
 * @param c { genome, stage }
 * @param now { date, hour, minutesAgo: {acqua, carezza}, touches, waters, steps, usual, cared, weather: {condition, temp}, sleepHours, friends }
 * @returns { mood, reason }: il motivo sceglie le frasi e svela i gusti nell'Erbario
 */
export function moodFor(c, now) {
  const n = natureOf(c.genome);
  // Lo stesso Germoglio non reagisce sempre allo stesso modo: ogni tre ore cambia quanto pesa ogni cosa.
  const swing = new Rng(`umore:${c.genome.seed}:${now.date}:${Math.floor(now.hour / 3)}`);
  const all = [];
  const add = (mood, weight, reason) => all.push({ mood, reason, weight: weight * swing.range(0.6, 1.4) });

  add(BASE[characterOf(c.genome)], 2.4, 'carattere');
  add(n.cheer > 0.6 ? 'felice' : n.cheer < 0.2 ? 'annoiato' : 'sereno', 2.2, 'carattere');
  add('curioso', 1.6, 'preferito');

  const w = now.weather;
  const key = w && CONDITION_TASTE[w.condition];
  if (key) {
    const like = n[key];
    if (key === 'storm' && like < 0) add('spaventato', 7, key);
    else if (like === 2) add('scatenato', 5.5, key);
    else if (like === 1) add('felice', 3.6, key);
    else if (like === -1) add('triste', 3.4, key);
    else if (like === -2) add(n.patience < 0.45 ? 'imbronciato' : 'triste', 5.5, key);
  }
  if (w?.condition === 'nebbia') add('curioso', 3.4, 'nebbia');
  if (w?.wonder) add(n.cheer > 0.35 ? 'scatenato' : 'curioso', 5, w.wonder);
  if (w && Number.isFinite(w.temp)) {
    const off = w.temp - n.comfort;
    if (off > n.tolerance) add('accaldato', Math.min(6.5, 3 + (off - n.tolerance) / 3), 'caldo');
    else if (off < -n.tolerance) add('infreddolito', Math.min(6.5, 3 + (-off - n.tolerance) / 3), 'freddo');
    else if (Math.abs(off) <= 3) add('beato', 3, 'temperatura');
  }

  const walked = walkMoods(n, now.usual).filter((x) => now.steps >= x.steps).at(-1);
  if (walked) add(walked.mood, 6, walked.reason);
  else if (n.sporty && now.hour >= 17 && now.steps < now.usual * 0.3) add('annoiato', 4.5, 'pochi-passi');

  if (now.sleepHours && now.hour < 13) {
    if (now.sleepHours > n.sleep + 1.5) add(n.patience < 0.4 ? 'arrabbiato' : 'annoiato', 6, 'dormito-troppo');
    else if (now.sleepHours < n.sleep - 2) add('assonnato', 5, 'dormito-poco');
    else if (now.sleepHours >= n.sleep - 0.75) add('felice', 3, 'dormito-bene');
  }
  if (!now.cared && now.hour >= 17 && n.cuddly > 0.45) add('triste', 3.4, 'ti-aspettavo');
  if (n.social > 0.66) add(now.friends ? 'felice' : 'triste', now.friends ? 3 : 2.2, now.friends ? 'compagnia' : 'solo');
  if (n.social < 0.33) add(now.friends > 1 ? 'imbronciato' : 'beato', 2.6, now.friends > 1 ? 'folla' : 'pace');

  // I bisogni: si vedono in faccia quando manca qualcosa, e anche quando non manca niente.
  const b = now.bisogni;
  if (b) {
    if (b.linfa < POCO) add('triste', 5, 'fame');
    if (b.freschezza < POCO) add(n.patience < 0.5 ? 'imbronciato' : 'annoiato', 4.4, 'sporco');
    if (b.riposo < POCO) add('assonnato', 5.4, 'sonno');
    if (b.allegria < POCO) add('annoiato', 4.8, 'noia');
    if (Math.min(b.linfa, b.freschezza, b.riposo, b.allegria) > 80) add(n.cheer > 0.4 ? 'felice' : 'beato', 3.6, 'tutto-bene');
  }

  const part = now.hour < 11 ? 'mattiniero' : now.hour < 17 ? 'diurno' : now.hour < 21 ? 'serale' : 'nottambulo';
  if (n.rhythm === part) add('scatenato', 3, 'ritmo');
  else if ((n.rhythm === 'nottambulo' && part === 'mattiniero') || (n.rhythm === 'mattiniero' && now.hour >= 20)) add('assonnato', 3.6, 'ritmo');

  // Un tocco recente vince su tutto, tranne che sulla paura.
  const pet = now.minutesAgo?.carezza ?? Infinity, water = now.minutesAgo?.acqua ?? Infinity;
  const game = now.minutesAgo?.gioco ?? Infinity;
  if (game * 60_000 < TOUCH_TIME && game <= Math.min(pet, water)) add(n.cheer > 0.5 ? 'scatenato' : 'felice', 12, 'gioco');
  else if (Math.min(pet, water) * 60_000 < TOUCH_TIME) {
    if (pet <= water) add(now.touches > n.petsLimit ? (n.patience < 0.3 ? 'arrabbiato' : 'imbronciato') : n.cuddly > 0.4 ? 'innamorato' : 'felice', 12, now.touches > n.petsLimit ? 'troppe-coccole' : 'coccole');
    else add(now.waters > n.waterLimit ? 'imbronciato' : 'felice', 12, now.waters > n.waterLimit ? 'troppa-acqua' : 'acqua');
  }
  const { mood, reason } = all.reduce((a, b) => (b.weight > a.weight ? b : a));
  return { mood, reason };
}

/** Quale gusto si scopre con questo motivo (vedi LIKES in nature.js). */
export const REVEALS = {
  rain: 'rain', sun: 'sun', wind: 'wind', snow: 'snow', storm: 'storm', caldo: 'temperature', freddo: 'temperature', temperatura: 'temperature',
  stanchezza: 'pace', sudore: 'pace', 'troppi-passi': 'pace', 'bella-camminata': 'pace', 'pochi-passi': 'pace',
  coccole: 'pets', 'troppe-coccole': 'pets', 'ti-aspettavo': 'pets', acqua: 'water', 'troppa-acqua': 'water',
  compagnia: 'social', solo: 'social', folla: 'social', pace: 'social',
  'dormito-troppo': 'sleep', 'dormito-poco': 'sleep', 'dormito-bene': 'sleep', ritmo: 'rhythm',
};
