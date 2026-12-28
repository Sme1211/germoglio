// Il vivaio: i vicini chiedono un cucciolo con certe parti, e chi gioca lo fa nascere incrociando i suoi adulti.
// Il cucciolo si mostra soltanto: resta nel giardino. Una richiesta non scade, non costa niente e si può lasciar perdere.
// Ogni richiesta nasce dai geni che il giardino ha già, anche nascosti: una strada per accontentarla c'è sempre.
import { partsSeen } from './collection.js';
import { GardenError } from './errori.js';
import { crossGenomes, GENES, MUTATIONS, newGenome, sexOf } from './genome.js';
import { NAMES, colorName } from './names.js';
import { NATURE_GENES } from './nature.js';
import { POSTI_SERRA, nome10, occupati, posa } from './serra.js';
import { Rng } from './rng.js';

export const RICHIESTE = 3, SEMI_VASSOIO = 6, COSTO_VASSOIO = 12;
/** Ogni quante richieste arriva un seme raro in regalo. */
export const OGNI_RARO = 5;
const ORA = 3600_000, PAUSA = 8 * ORA, ALBUM = 60;
/** Le gocce per una, due o tre parti insieme. */
export const PAGA = [0, 40, 80, 140];
/** Quante richieste servono prima che i vicini comincino a chiedere due e tre cose insieme. */
const DUE = 2, TRE = 8;
/** Le parti che si possono chiedere, con il nome da dire. Il carattere no: non si vede. */
const PARTI = { body: 'corpo', color: 'colore', pattern: 'motivo', eyes: 'occhi', mouth: 'bocca', top: 'ciuffo', feet: 'piedi', ears: 'orecchie', tail: 'coda', cheeks: 'guance', arms: 'braccia' };
const VICINI = ['Ortensia', 'Gelsomino', 'Betulla', 'Rovo', 'Malva', 'Timo', 'Camomilla', 'Ginepro', 'Verbena', 'Cardo', 'Peonia', 'Larice', 'Dalia', 'Finocchio', 'Mimosa', 'Corniolo', 'Azalea', 'Papiro', 'Salvia', 'Nocciolo', 'Iris', 'Tiglio', 'Pervinca', 'Muschio'];
const DICE = ['Ne cerco uno così da quando ho finito i biscotti.', 'Mia zia dice che non esiste. Io dico di sì.', 'L\'ho sognato. Aveva anche un cappello, ma quello è facoltativo.', 'Non ho fretta. Ho portato una sedia.', 'Lo guardo soltanto, promesso. Al massimo gli dico ciao.', 'Me l\'ha descritto una lumaca. Lentamente.',
  'Se nasce, porto la torta. Se non nasce, la mangio io.', 'Ho scommesso con il mio innaffiatoio che ce la fai.', 'Nel mio giardino sono tutti a pois. Vorrei cambiare aria.', 'Ho pulito gli occhiali apposta.'];
const GRAZIE = ['Eccolo. Proprio lui. Adesso devo sedermi.', 'È uguale al sogno, cappello escluso.', 'Bello. Più bello. Il più bello di oggi.', 'Lo racconterò a mia zia, a voce alta.', 'Ha guardato me. L\'avete visto tutti.', 'Torno domani a rivederlo. E dopodomani.'];

const copie = (g, k) => (k === 'color' ? g.genes.palette.map((v) => v % GENES.palette) : g.genes[k] ? g.genes[k].map((v) => v % GENES[k]) : g.nature.genes[k].map((v) => v % NATURE_GENES[k]));
const nomeDi = (k, v) => (k === 'color' ? colorName(v) : NAMES[k][v]);
/** "color:8" in parole: { parte: 'colore', nome: 'Acqua pastello' }. */
export function voglia(id) { const [k, v] = id.split(':'); return { id, parte: PARTI[k], nome: nomeDi(k, Number(v)) }; }
const eVoglia = (id) => { const m = /^([a-z]+):(\d{1,2})$/.exec(id); return Boolean(m && Object.hasOwn(PARTI, m[1]) && nomeDi(m[1], Number(m[2])) && !nomeDi(m[1], Number(m[2])).includes('undefined')); };

const intero = (v, max = 1e7) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const giorno = (x) => (/^\d{4}-\d\d-\d\d$/.test(x ?? '') ? x : null);
/** Lo stato com'è salvato, ripulito: può arrivare da un file toccato a mano. */
export function apriVivaio(raw, sale) {
  const s = raw && typeof raw === 'object' ? raw : {}, voglie = (l) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string' && eVoglia(x)).slice(0, 3) : []);
  const v = s.vassoio, buono = v && [v.madre, v.padre].every((x) => /^[0-9a-f]{10}$/.test(x)) && Array.isArray(v.semi) && v.semi.length === SEMI_VASSOIO && v.semi.every((g) => g?.genes && g.nature?.genes);
  return {
    sale: typeof s.sale === 'string' && /^[0-9a-f]{12}$/.test(s.sale) ? s.sale : sale, n: intero(s.n), fatte: intero(s.fatte), rari: intero(s.rari), prossima: intero(s.prossima, 1e14), passata: giorno(s.passata), provato: giorno(s.provato),
    richieste: (Array.isArray(s.richieste) ? s.richieste : []).filter((r) => r && Number.isInteger(r.n) && Number.isFinite(r.at) && voglie(r.voglie).length).slice(0, RICHIESTE).map((r) => ({ n: r.n, at: r.at, voglie: voglie(r.voglie) })),
    album: (Array.isArray(s.album) ? s.album : []).filter((a) => a && Number.isInteger(a.n) && Number.isFinite(a.at)).slice(0, ALBUM).map((a) => ({ n: a.n, at: a.at, id: String(a.id), nome: String(a.nome), voglie: voglie(a.voglie) })),
    vassoio: buono ? { madre: v.madre, padre: v.padre, semi: v.semi } : null,
  };
}

/** Chi chiede: sempre lo stesso per lo stesso numero. */
export function vicino(s, n) {
  const r = new Rng(`vicino:${s.sale}:${n}`), giro = Math.floor((n - 1) / VICINI.length), ordine = VICINI.map((x) => [new Rng(`giro:${s.sale}:${giro}:${x}`).float(), x]).sort((a, b) => a[0] - b[0]);
  return { nome: ordine[(n - 1) % VICINI.length][1], genome: newGenome(`vicino:${s.sale}:${n}`), dice: r.pick(DICE), grazie: r.pick(GRAZIE) };
}

const coppie = (adulti) => { const di = (x) => adulti.filter((c) => sexOf(c.genome).sex === x); return [di('femmina'), di('maschio')]; };
/** Una richiesta nuova: si sceglie una coppia del giardino e si chiede quello che un loro figlio può avere. */
function nasce(s, adulti, now) {
  const [mamme, papa] = coppie(adulti); if (!mamme.length || !papa.length) return null;
  const n = ++s.n, r = new Rng(`richiesta:${s.sale}:${n}`), m = r.pick(mamme).genome, p = r.pick(papa).genome;
  // Se ce n'è già una facile aperta si può chiedere di più: almeno una resta sempre alla portata.
  const facile = s.richieste.some((x) => x.voglie.length === 1), tante = !facile ? 1 : s.fatte >= TRE && r.chance(0.4) ? 3 : s.fatte >= DUE ? 2 : 1;
  const aperte = new Set(s.richieste.flatMap((x) => x.voglie)), usate = new Set(), voglie = [];
  for (let giri = 0; giri < 200 && voglie.length < tante; giri++) {
    const k = r.pick(Object.keys(PARTI)), v = r.pick([...copie(m, k), ...copie(p, k)]), id = `${k}:${v}`;
    if (usate.has(k) || !nomeDi(k, v) || aperte.has(id) || (k === 'pattern' && v === 0)) continue;
    usate.add(k); voglie.push(id);
  }
  const q = { n, at: now, voglie }; if (voglie.length) s.richieste.push(q); return q;
}
/** Il tempo che passa: i vicini arrivano uno alla volta, e i semi rari vinti entrano in serra appena c'è posto. */
export function bussano(s, serra, adulti, now) {
  if (adulti.length) while (s.richieste.length < RICHIESTE && s.prossima <= now) {
    if (!nasce(s, adulti, now)) break;
    // I primi tre arrivano subito, tutti insieme: c'è appena stato un annuncio in bacheca.
    s.prossima = s.n < RICHIESTE ? now : now + PAUSA;
  }
  while (s.rari > 0 && occupati(serra) < POSTI_SERRA) {
    const n = Math.floor(s.fatte / OGNI_RARO) - s.rari + 1, id = nome10(`raro:${s.sale}:${n}`), r = new Rng(`raro:${s.sale}:${n}`);
    s.rari--; if (!serra.semi.some((x) => x.id === id)) posa(serra, { id, chiave: `raro-${id}`, at: now, parents: [], genome: { ...newGenome(`raro-${s.sale}-${n}`), mutation: r.pick(MUTATIONS) } });
  }
}

/** Le voglie che questo DNA mostra, o mostrerà da adulto. */
const parti = (genome, stage = 3, axes = []) => new Set(partsSeen(genome, { stage, axes }));
/** Chi nel giardino ha quella parte: { id, nome, nascosta }. */
export function portatori(creature, id) {
  const [k, v] = id.split(':'), n = Number(v);
  return creature.filter((c) => copie(c.genome, k).includes(n)).map((c) => ({ id: c.id, nome: c.name, adulto: c.stage === 3, nascosta: copie(c.genome, k)[0] !== n || Boolean(c.genome.mutation && k === 'color') }));
}
/** Come sta questo Germoglio con questa richiesta: ok, presto (deve crescere ancora) o no. */
export function risponde(r, c) {
  if (c.parents.length !== 2 || c.origin || c.plantedAt < r.at) return 'no';
  // Un seme sta ancora sottoterra: non c'è niente da mostrare.
  const ora = c.stage ? parti(c.genome, c.stage, c.form?.axes) : new Set(), poi = parti(c.genome);
  return r.voglie.every((x) => ora.has(x)) ? 'ok' : r.voglie.every((x) => poi.has(x)) ? 'presto' : 'no';
}
const cerca = (s, n) => s.richieste.find((r) => r.n === n) ?? (() => { throw new GardenError('Questa richiesta non c\'è più', 409); })();
/** Il cucciolo giusto si mostra al vicino. Restituisce le gocce, le parole del vicino e se arriva un seme raro. */
export function mostra(s, c, n, now) {
  const r = cerca(s, n), come = risponde(r, c);
  if (come === 'presto') throw new GardenError(`${c.name} è ancora piccol${sexOf(c.genome).sex === 'femmina' ? 'a' : 'o'}: quella parte si vede più avanti`, 409);
  if (come !== 'ok') throw new GardenError(`${c.name} non è quello che cerca`, 409);
  s.richieste.splice(s.richieste.indexOf(r), 1); s.fatte++; s.prossima = Math.max(s.prossima, now + PAUSA);
  s.album.unshift({ n, at: now, id: c.id, nome: c.name, voglie: r.voglie }); s.album.length = Math.min(ALBUM, s.album.length);
  const raro = s.fatte % OGNI_RARO === 0; if (raro) s.rari++;
  return { dai: PAGA[r.voglie.length], raro, grazie: vicino(s, n).grazie };
}
const possibile = (r, creature) => r.voglie.every((x) => portatori(creature, x).length);
/** Il vicino saluta e ne arriva subito un altro. Una volta al giorno, o sempre se nessuno nel giardino ha più quella parte. */
export function passa(s, n, oggi, creature, now) {
  const r = cerca(s, n), libera = !possibile(r, creature);
  if (!libera && s.passata === oggi) throw new GardenError('Oggi hai già salutato un vicino: domani puoi salutarne un altro', 409);
  s.richieste.splice(s.richieste.indexOf(r), 1); if (!libera) s.passata = oggi; s.prossima = Math.min(s.prossima, now);
}

/** Sei semi della stessa coppia, da guardare controluce. Il primo vassoio del giorno è gratis. Restituisce quanto costa. */
export const costo = (s, oggi) => (s.provato === oggi ? COSTO_VASSOIO : 0);
export function prova(s, m, p, seme, oggi) {
  s.provato = oggi;
  s.vassoio = { madre: m.id, padre: p.id, semi: Array.from({ length: SEMI_VASSOIO }, (_, i) => crossGenomes(m.genome, p.genome, `${seme}-${i}`)) };
}
/** Uno solo va in serra; gli altri li prendono i vicini. */
export function scegli(s, serra, i, now, by) {
  const v = s.vassoio, genome = v?.semi[i]; if (!genome) throw new GardenError('Questo seme non c\'è più', 409);
  const id = nome10(`vassoio:${genome.seed}`), messo = posa(serra, { id, chiave: `vivaio-${id}`, at: now, by, parents: [v.madre, v.padre], genome });
  s.vassoio = null; return messo;
}

/** Quello che vedono gli schermi. I semi del vassoio dicono solo le parti richieste: il resto è una sorpresa. */
export function vista(s, creature, oggi, now) {
  const chiede = (genome) => { const p = parti(genome); return s.richieste.map((r) => ({ n: r.n, ha: r.voglie.filter((x) => p.has(x)), tutte: r.voglie.every((x) => p.has(x)) })).filter((x) => x.ha.length); };
  return {
    fatte: s.fatte, rari: s.rari, alRaro: OGNI_RARO - (s.fatte % OGNI_RARO), costo: costo(s, oggi), passata: s.passata === oggi, prossima: s.richieste.length < RICHIESTE ? Math.max(s.prossima, now) : null,
    richieste: s.richieste.map((r) => ({ n: r.n, at: r.at, ...vicino(s, r.n), voglie: r.voglie.map((x) => ({ ...voglia(x), chi: portatori(creature, x) })), dai: PAGA[r.voglie.length], possibile: possibile(r, creature),
      pronti: creature.filter((c) => risponde(r, c) === 'ok').map((c) => c.id), crescono: creature.filter((c) => risponde(r, c) === 'presto').map((c) => c.id) })),
    vassoio: s.vassoio && { madre: s.vassoio.madre, padre: s.vassoio.padre, semi: s.vassoio.semi.map((g) => ({ sesso: sexOf(g).sex, raro: Boolean(g.mutation), chiede: chiede(g) })) },
    album: s.album.map((a) => ({ ...a, voglie: a.voglie.map(voglia), vicino: vicino(s, a.n).nome })),
  };
}
