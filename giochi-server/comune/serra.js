// La serra dei semi: dieci posti dove tenere i semi prima di piantarli, il seme che ogni due mesi arriva da due genitori,
// e i regali delle feste. Tutto nasce da "sale", un numero del giardino: telefono e server, anche lontani, trovano lo stesso seme.
import { GardenError } from './errori.js';
import { crossGenomes, newGenome, sexOf } from './genome.js';
import { festeDi } from './feste.js';
import { SEMI_FESTA } from './feste-semi.js';
import { Rng } from './rng.js';

export const POSTI_SERRA = 10;
const MESI = 2;

/** Dieci cifre esadecimali sempre uguali per lo stesso testo: il nome di un seme che nasce in due posti. */
export function nome10(testo) { const r = new Rng(`nome:${testo}`); return Array.from({ length: 10 }, () => r.int(16).toString(16)).join(''); }
const fraMesi = (at, n) => { const d = new Date(at), m = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate(); return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), m), d.getHours(), d.getMinutes()).getTime(); };

export function apriSerra(raw, sale) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return { sale: typeof s.sale === 'string' ? s.sale : sale, semi: Array.isArray(s.semi) ? s.semi : [], presi: s.presi ?? {}, nati: Number.isInteger(s.nati) ? s.nati : 0, prossimo: Number.isFinite(s.prossimo) ? s.prossimo : null };
}
/** I regali aspettano fuori dai vasi: non occupano posto e non si perdono mai. */
export const occupati = (s) => s.semi.filter((x) => !x.festa).length;
export function posa(s, seme) {
  if (s.semi.some((x) => x.id === seme.id)) throw new GardenError('Questo seme è già nella serra', 409);
  if (!seme.festa && occupati(s) >= POSTI_SERRA) throw new GardenError(`La serra è piena: ci stanno ${POSTI_SERRA} semi. Piantane uno`, 409);
  s.semi.push(seme); return seme;
}

/** Il seme di una festa: una variante che il giardino non ha ancora avuto, finché ce ne sono. */
function regalo(s, { festa, anno }, chiave, avute, now) {
  const tutte = SEMI_FESTA[festa].map((_, i) => i + 1), mai = tutte.filter((n) => !avute.has(`${festa}:${n}`)), n = new Rng(`${s.sale}:${chiave}`).pick(mai.length ? mai : tutte);
  s.presi[chiave] = n;
  return posa(s, { id: nome10(`${s.sale}:${chiave}`), chiave, festa, anno, at: now, parents: [], genome: { ...newGenome(`${s.sale}-${chiave}`), mutation: `${festa}:${n}` } });
}

/**
 * Fa nascere i semi di oggi. adulti: i Germogli adulti del giardino. avute: le varianti delle feste già viste.
 * nati: i compleanni di chi gioca, [{ id, g, m }]: ognuno ha il suo seme. Restituisce quelli nuovi.
 */
export function germoglia(s, now, adulti, avute, nati = []) {
  const nuovi = [], compleanni = nati.flatMap((p) => festeDi(now, p).filter((f) => f.festa === 'compleanno').map((f) => ({ ...f, di: nome10(p.id).slice(0, 6) })));
  for (const f of [...compleanni, ...festeDi(now)]) {
    const chiave = `${f.festa}-${f.anno}${f.di ?? ''}`; if (!f.seme || !SEMI_FESTA[f.festa] || Object.hasOwn(s.presi, chiave)) continue;
    for (const [k, n] of Object.entries(s.presi)) if (k.startsWith(`${f.festa}-`)) avute.add(`${f.festa}:${n}`);
    nuovi.push(regalo(s, f, chiave, avute, now));
  }
  // Il primo nasce appena ci sono una femmina e un maschio adulti, poi uno ogni due mesi. Se la serra è piena, quel giro si salta.
  const di = (sesso) => adulti.filter((c) => sexOf(c.genome).sex === sesso).sort((a, b) => (a.id < b.id ? -1 : 1)), mamme = di('femmina'), papa = di('maschio');
  if (!mamme.length || !papa.length) return nuovi;
  s.prossimo ??= now;
  for (; s.prossimo <= now; s.prossimo = fraMesi(s.prossimo, MESI)) {
    const n = ++s.nati, chiave = `nido-${n}`, r = new Rng(`${s.sale}:${chiave}`), m = r.pick(mamme), p = r.pick(papa);
    if (occupati(s) < POSTI_SERRA) nuovi.push(posa(s, { id: nome10(`${s.sale}:${chiave}`), chiave, at: s.prossimo, parents: [m.id, p.id], genome: crossGenomes(m.genome, p.genome, `${s.sale}-${chiave}`) }));
  }
  return nuovi;
}
