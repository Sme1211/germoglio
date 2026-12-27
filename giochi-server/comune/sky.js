// Il cielo del giardino: quello vero del posto scelto, con qualche sorpresa breve adatta alla stagione.
import { Rng } from './rng.js';
import { momento } from './sole.js';

export const SKIES = {
  sole: 'Sole', sereno: 'Sereno', nuvole: 'Nuvoloso', pioggia: 'Pioggia', temporale: 'Temporale',
  neve: 'Neve', vento: 'Vento', nebbia: 'Nebbia',
};
/** Piccole meraviglie sopra il tempo che fa. */
export const WONDERS = { arcobaleno: 'Arcobaleno', foglie: 'Foglie che cadono', petali: 'Petali nell\'aria', lucciole: 'Lucciole', stelle: 'Stelle cadenti' };

export const HOT = 30;
/** Temperature indicative per mese (Italia, gennaio per primo): valgono solo senza il meteo di casa. */
const USUAL = [7, 9, 12, 15, 20, 25, 28, 28, 23, 17, 12, 8];
const SLOT = 20; // minuti

const season = (month) => ['inverno', 'primavera', 'estate', 'autunno'][Math.floor((month % 12) / 3)];

/** Cosa può succedere adesso senza stonare: [nome, peso]. La temperatura vera comanda sul calendario. */
export function possible({ month, hour, temp, condition, night = hour >= 21 || hour < 6 }) {
  const s = season(month), out = [];
  const settled = ['sole', 'sereno', 'nuvole'].includes(condition);
  if (settled) {
    out.push(['vento', 2]);
    if (temp <= 2 && s !== 'estate') out.push(['neve', 3]);
    if (temp > 4) out.push(['pioggia', s === 'estate' ? 1 : 2]);
    if (temp >= 18 && s !== 'inverno') out.push(['temporale', 1.5]);
    if (temp < 14 && s !== 'estate' && (hour < 10 || hour >= 18)) out.push(['nebbia', 2.5]);
    if (condition !== 'nuvole') out.push(['nuvole', 1.5]);
  }
  if (!night && temp > 4 && condition !== 'nebbia' && condition !== 'neve') out.push(['arcobaleno', condition === 'pioggia' ? 4 : 1]);
  if (s === 'autunno') out.push(['foglie', 3]);
  if (s === 'primavera' && settled) out.push(['petali', 3]);
  if (s === 'estate' && night && settled) out.push(['lucciole', 4]);
  if (night && (condition === 'sereno' || condition === 'sole')) out.push(['stelle', month === 8 ? 5 : 1.5]);
  return out;
}
const draw = (rng, list) => {
  let r = rng.float() * list.reduce((n, [, w]) => n + w, 0);
  return (list.find(([, w]) => (r -= w) < 0) ?? list.at(-1))[0];
};

/**
 * @param home { condition, temp } del posto scelto da chi gioca, oppure null
 * @param at Date
 * @returns { condition, temp, wonder, hot, home, surprise, name }
 */
export function skyFor(home, at) {
  const month = at.getMonth() + 1, hour = at.getHours();
  const day = `${at.getFullYear()}-${month}-${at.getDate()}`;
  const night = momento(at) === 'notte'; // buio per davvero: d'inverno comincia prima di cena
  let condition = home?.condition, temp = home?.temp ?? null;
  const feel = temp ?? USUAL[month - 1] + (hour >= 11 && hour < 18 ? 3 : night ? -6 : 0);
  if (!condition) {
    // Senza un posto scelto il giardino ha un tempo suo, di stagione, che cambia ogni tre ore.
    const rng = new Rng(`cielo:${day}:${Math.floor(hour / 3)}`);
    const calm = night ? 'sereno' : 'sole';
    condition = rng.chance(0.45) ? calm : draw(rng, possible({ month, hour, temp: feel, condition: calm, night }).filter(([k]) => SKIES[k]));
  }
  // Una sorpresa ogni tanto: in media venti minuti ogni due ore.
  const slot = Math.floor((hour * 60 + at.getMinutes()) / SLOT);
  const rng = new Rng(`sorpresa:${day}:${slot}`);
  let wonder = null, surprise = false;
  if (rng.chance(1 / 6)) {
    const list = possible({ month, hour, temp: feel, condition, night });
    if (list.length) {
      const what = draw(rng, list);
      surprise = true;
      if (WONDERS[what]) wonder = what; else condition = what;
    }
  }
  if (condition === 'sole' && night) condition = 'sereno';
  const hot = feel >= HOT && condition !== 'pioggia' && condition !== 'temporale';
  return { condition, temp, wonder, hot, surprise, home: Boolean(home), name: WONDERS[wonder] ?? (hot ? 'Caldo afoso' : SKIES[condition]) };
}

/**
 * Accessorio per il tempo che fa. Sono a disposizione di tutti ma nessuno è obbligato: decide
 * l'indole, con un po' di capriccio che cambia ogni tre ore. Di notte niente occhiali.
 * @param who { nature: natureOf(genome), seed }
 */
export function wearFor(sky, at, { nature: n, seed }) {
  if (!sky) return null;
  const hour = at.getHours();
  const whim = new Rng(`vestirsi:${seed}:${at.getFullYear()}-${at.getMonth()}-${at.getDate()}:${Math.floor(hour / 3)}`).float();
  if (sky.condition === 'pioggia' || sky.condition === 'temporale') {
    const like = sky.condition === 'pioggia' ? n.rain : Math.min(n.rain, n.storm);
    return whim < { '-2': 1, '-1': 0.92, 0: 0.7, 1: 0.3, 2: 0 }[like] ? 'ombrello' : null;
  }
  const cold = sky.temp !== null && n.comfort - sky.temp > n.tolerance;
  if (cold) return whim < 0.5 ? 'cappello' : whim < 0.92 ? 'sciarpa' : null;
  if (sky.condition === 'neve') return whim < (n.snow > 0 ? 0.35 : 0.85) ? 'cappello' : null;
  if (sky.condition === 'vento' && (sky.temp === null || sky.temp < 20)) return whim < (n.wind < 0 ? 0.8 : 0.25) ? 'sciarpa' : null;
  if (sky.temp !== null && sky.temp - n.comfort > n.tolerance && whim >= 0.55) return whim < 0.95 ? 'ventaglio' : null;
  if ((sky.condition === 'sole' || sky.hot) && hour >= 9 && hour < 19) return whim < (n.sun < 0 ? 0.9 : 0.4) ? 'occhiali' : null;
  return null;
}
