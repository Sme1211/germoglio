// I viaggi: un adulto parte per un posto fuori dal giardino e dopo qualche ora torna con lo zaino pieno e una storia da raccontare.
// Nessuno si perde e nessuno torna triste. Quello che troverà è deciso da "sorte", un numero preso alla partenza: telefono e
// server, anche lontani, trovano le stesse cose, e riaprire il gioco non le cambia.
import { gustiCibo } from './cura.js';
import { GardenError } from './errori.js';
import { abitoDi } from './guardaroba.js';
import { characterOf } from './genome.js';
import { natureOf } from './nature.js';
import { Rng } from './rng.js';
import { racconta } from './viaggi-storie.js';

const ORA = 3600_000;
/** Il posto di chi è in viaggio: non è il giardino e non è un dispositivo. */
export const VIAGGIO = 'viaggio';
/** Quanti possono essere via insieme: il giardino non resta mai vuoto per colpa dei viaggi. */
export const MAX_VIA = 2;
const PAGINE = 40;

/** ore: quanto sta via. dopo: quanti viaggi servono per conoscere la strada. trova: quante cose riporta, di base. seme: quanto è facile trovare un seme di Germoglio. */
export const METE = {
  prato: { nome: 'Prato lungo', a: 'al Prato lungo', ore: 1, dopo: 0, trova: 2, seme: 0.03, piace: 'Piace a chi ama il sole e il vento', cibi: ['ravanello', 'carota', 'fragola'] },
  bosco: { nome: 'Bosco fitto', a: 'al Bosco fitto', ore: 3, dopo: 0, trova: 3, seme: 0.06, piace: 'Piace a chi ama la pioggia, la sera e il silenzio', cibi: ['mirtilli', 'fragola', 'zucca'] },
  lago: { nome: 'Lago basso', a: 'al Lago basso', ore: 5, dopo: 3, trova: 3, seme: 0.08, piace: 'Piace a chi beve volentieri e ama la compagnia', cibi: ['lattuga', 'piselli', 'pomodoro'] },
  vetta: { nome: 'Vetta', a: 'alla Vetta', ore: 8, dopo: 8, trova: 4, seme: 0.14, piace: 'Piace a chi ama la neve e non si stanca mai', cibi: ['mais', 'mirtilli', 'anguria'] },
};
/** Quello che resta sulla mensola. uno: come si dice in una frase. rarita: 0 comune, 1 insolito, 2 raro. */
const R = (meta, rarita, uno, nome, testo) => ({ meta, rarita, uno, nome, testo });
export const RICORDI = {
  piuma: R('prato', 0, 'una piuma', 'Piuma', 'Leggera: se la lasci, torna su'), soffione: R('prato', 0, 'un soffione', 'Soffione', 'Ancora intero, un record'), bottone: R('prato', 0, 'un bottone', 'Bottone', 'Qualcuno lo sta cercando'),
  nastro: R('prato', 1, 'un nastro', 'Nastro', 'Era impigliato in un cespuglio'), aquilone: R('prato', 1, 'un aquilone', 'Aquilone', 'Ha perso il filo, non il coraggio'), quadrifoglio: R('prato', 2, 'un quadrifoglio', 'Quadrifoglio', 'Contate le foglie: sono quattro'),
  ghianda: R('bosco', 0, 'una ghianda', 'Ghianda', 'Con il cappello, come si deve'), pigna: R('bosco', 0, 'una pigna', 'Pigna', 'Se si chiude, piove'), foglia: R('bosco', 0, 'una foglia rossa', 'Foglia rossa', 'La più bella del mucchio'),
  fungo: R('bosco', 1, 'un fungo', 'Fungo', 'Da guardare, non da mangiare'), chiave: R('bosco', 1, 'una chiave', 'Chiave', 'Apre qualcosa. Chissà cosa'), ghiandadoro: R('bosco', 2, 'una ghianda d\'oro', 'Ghianda d\'oro', 'Lo scoiattolo ha detto che si può'),
  sasso: R('lago', 0, 'un sasso liscio', 'Sasso liscio', 'Rimbalza sette volte'), conchiglia: R('lago', 0, 'una conchiglia', 'Conchiglia', 'Dentro si sente il lago'), legnetto: R('lago', 0, 'un legnetto', 'Legnetto', 'Levigato dall\'acqua'),
  ninfea: R('lago', 1, 'una ninfea', 'Ninfea', 'Si apre ancora ogni mattina'), barchetta: R('lago', 1, 'una barchetta', 'Barchetta', 'Di carta, ma ha viaggiato più di noi'), bottiglia: R('lago', 2, 'un messaggio in bottiglia', 'Messaggio in bottiglia', 'Dice soltanto: ciao'),
  lana: R('vetta', 0, 'un ciuffo di lana', 'Ciuffo di lana', 'Una pecora ne aveva in più'), bandierina: R('vetta', 0, 'una bandierina', 'Bandierina', 'Prova che ci è arrivato davvero'), stellalpina: R('vetta', 0, 'una stella alpina', 'Stella alpina', 'Cresce dove nessuno la disturba'),
  campanaccio: R('vetta', 1, 'un campanaccio', 'Campanaccio', 'Si sente da lontanissimo'), cristallo: R('vetta', 1, 'un cristallo', 'Cristallo', 'Tiene dentro un po\' di cielo'), scheggia: R('vetta', 2, 'una scheggia di stella', 'Scheggia di stella', 'Di notte è tiepida'),
};
/** Un doppione lo prende la lumaca del Mercatino, e lo paga. */
const DOPPIONE = [4, 9, 25], PESO = [10, 4, 1];

/** Cosa cerca ognuno, a seconda del carattere: più è alto il numero, più spesso succede. */
const BASE = { ricordo: 4, semi: 2, cibo: 2, rugiada: 2 };
const FIUTO = {
  timido: { ricordo: 5 }, curioso: { ricordo: 7 }, pigro: { cibo: 4 }, spavaldo: { rugiada: 4 }, dolce: { cibo: 3, ricordo: 5 }, burlone: { rugiada: 3, ricordo: 5 },
  sognatore: { ricordo: 6 }, brontolone: { semi: 4 }, goloso: { cibo: 7 }, vanitoso: { ricordo: 6, rugiada: 3 }, saggio: { semi: 5 }, pasticcione: { rugiada: 3, semi: 3 },
};

// ---------- lo stato ----------
const intero = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const testo = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const sorte = (v) => typeof v === 'string' && /^[0-9a-f]{12}$/.test(v);
const giro = (v) => v && Object.hasOwn(METE, v.meta) && sorte(v.sorte);
/** Lo stato dei viaggi com'è salvato, ripulito: può arrivare da un file toccato a mano. */
export function apriViaggi(raw) {
  const v = raw && typeof raw === 'object' ? raw : {}, merenda = (x) => ([1, 2].includes(x.merenda) ? { merenda: x.merenda } : {});
  return {
    fatti: Object.fromEntries(Object.keys(METE).map((k) => [k, intero(v.fatti?.[k], 1e6)]).filter(([, n]) => n)),
    via: Object.fromEntries(Object.entries(v.via ?? {}).filter(([, x]) => giro(x) && Number.isFinite(x.da) && Number.isFinite(x.a)).map(([id, x]) => [id, { meta: x.meta, da: x.da, a: x.a, sorte: x.sorte, ...merenda(x) }])),
    zaini: (Array.isArray(v.zaini) ? v.zaini : []).filter((x) => giro(x) && Number.isFinite(x.at) && typeof x.id === 'string').map((x) => ({ id: x.id, meta: x.meta, at: x.at, sorte: x.sorte, ...merenda(x), ...(x.presto && { presto: true }) })),
    ricordi: Object.fromEntries(Object.entries(v.ricordi ?? {}).filter(([k, x]) => Object.hasOwn(RICORDI, k) && Number.isFinite(x?.at)).map(([k, x]) => [k, { at: x.at, da: testo(x.da, 40), n: Math.max(1, intero(x.n, 9999)) }])),
    diario: (Array.isArray(v.diario) ? v.diario : []).filter((x) => x && Object.hasOwn(METE, x.meta) && Number.isFinite(x.at)).slice(0, PAGINE).map((x) => ({ at: x.at, id: testo(x.id, 20), nome: testo(x.nome, 40), meta: x.meta, storia: testo(x.storia, 600), ricordi: (Array.isArray(x.ricordi) ? x.ricordi : []).filter((k) => Object.hasOwn(RICORDI, k)).slice(0, 8) })),
  };
}
export const quanti = (v) => Object.values(v.fatti).reduce((s, n) => s + n, 0);
/** Quanti viaggi mancano per conoscere la strada; 0: si può andare. */
export const mancano = (v, meta) => Math.max(0, METE[meta].dopo - quanti(v));

// ---------- chi parte ----------
/** Quanto gli piace quel posto: vero, se ci va proprio volentieri. */
export function gradito(genome, meta) {
  const n = natureOf(genome), si = (x) => (x ? 1 : 0), sera = si(n.rhythm === 'serale' || n.rhythm === 'nottambulo');
  return { prato: n.sun + n.wind + 1 - sera, bosco: n.rain + sera + si(n.social < 0.4) * 2, lago: si(n.thirst > 0.55) * 2 + si(n.social > 0.55) + n.rain / 2, vetta: n.snow + si(n.sporty) * 2 - si(n.lazy) + n.wind / 2 }[meta] >= 2;
}
/** Quanto sta via, in millisecondi: chi ha fiato fa prima, chi è pigro si ferma a guardare. */
export function durata(genome, meta) { const n = natureOf(genome); return Math.round(METE[meta].ore * ORA * (n.sporty ? 0.85 : n.lazy ? 1.2 : 1)); }
/** La merenda per la strada: 2 se è il suo piatto preferito, altrimenti 1. */
export const merendaDi = (genome, cibo) => (gustiCibo(genome).piace === cibo ? 2 : 1);

// ---------- lo zaino ----------
/**
 * Cosa c'è nello zaino di x: { meta, sorte, merenda, presto }. avuti: i ricordi che il giardino ha già; miei: gli accessori.
 * Restituisce { cose: [{ tipo, cosa, n, nuovo }], storia }. Chi è stato richiamato a metà strada porta solo rugiada.
 */
export function zaino(x, genome, nome, avuti, miei = {}) {
  const m = METE[x.meta], rng = new Rng(`viaggio:${x.sorte}`), carattere = characterOf(genome), felice = gradito(genome, x.meta), cose = [], presi = new Set();
  const pesca = (voci) => { let r = rng.float() * voci.reduce((s, [, p]) => s + p, 0); for (const [k, p] of voci) if ((r -= p) < 0) return k; return voci.at(-1)[0]; };
  const aggiungi = (tipo, cosa, n) => { const c = cose.find((y) => y.tipo === tipo && y.cosa === cosa); if (c) c.n += n; else cose.push({ tipo, ...(cosa && { cosa }), n }); };
  const ricordo = () => {
    // Quello che manca ha più probabilità: completare la mensola non deve durare un'eternità.
    const k = pesca(Object.entries(RICORDI).filter(([y, r]) => r.meta === x.meta && !presi.has(y)).map(([y, r]) => [y, PESO[r.rarita] * (avuti[y] ? 1 : 2)])), nuovo = !avuti[k];
    presi.add(k); cose.push({ tipo: 'ricordo', cosa: k, n: nuovo ? 0 : DOPPIONE[RICORDI[k].rarita], nuovo });
  };
  if (x.presto) aggiungi('rugiada', '', 2 + rng.int(3));
  else {
    const volte = m.trova + (felice ? 1 : 0) + (x.merenda ?? 0), voglia = Object.entries({ ...BASE, ...FIUTO[carattere] });
    ricordo();
    for (let i = 1; i < volte; i++) {
      const tipo = pesca(voglia);
      if (tipo === 'ricordo' && presi.size < 3) ricordo();
      else if (tipo === 'semi') aggiungi('semi', rng.pick(m.cibi), 1 + rng.int(2));
      else if (tipo === 'cibo') aggiungi('cibo', rng.pick(m.cibi), 1 + rng.int(3));
      else aggiungi('rugiada', '', 3 + rng.int(4) + m.trova);
    }
    if (rng.chance(m.seme * (carattere === 'saggio' ? 2 : 1))) cose.push({ tipo: 'germoglio', n: 1 });
    // L'accessorio di quel posto si trova una volta sola. Ha dadi suoi: quello che c'era nello zaino prima non cambia.
    const abito = abitoDi(x.meta); if (abito && !Object.hasOwn(miei, abito) && new Rng(`abito:${x.sorte}`).chance(0.3)) cose.push({ tipo: 'abito', cosa: abito, n: 1, nuovo: true });
  }
  const bello = cose.filter((y) => y.tipo === 'ricordo').sort((a, b) => RICORDI[b.cosa].rarita - RICORDI[a.cosa].rarita)[0];
  return { cose, storia: racconta({ rng, genome, nome, carattere, meta: x.meta, felice, presto: Boolean(x.presto), merenda: x.merenda, trovato: bello && RICORDI[bello.cosa] }) };
}

/** Se può partire adesso; altrimenti dice perché. qui: è nel giardino o con chi lo manda. */
export function controlla(v, c, meta, { qui, dorme, bisogni, poco }) {
  if (!Object.hasOwn(METE, meta ?? '')) throw new GardenError('Questo posto non c\'è sulla mappa');
  if (v.via[c.id]) throw new GardenError(`${c.name} è già in viaggio`, 409);
  if (c.stage < 3) throw new GardenError(`${c.name} è ancora piccolo per viaggiare`, 409);
  if (!qui) throw new GardenError(`${c.name} è in giro: prima deve tornare nel giardino`, 409);
  const n = mancano(v, meta); if (n) throw new GardenError(`Per ${METE[meta].nome} ${n === 1 ? 'serve ancora un viaggio' : `servono ancora ${n} viaggi`}`, 409);
  if (v.zaini.some((x) => x.id === c.id)) throw new GardenError(`Prima apri lo zaino di ${c.name}`, 409);
  if (Object.keys(v.via).length >= MAX_VIA) throw new GardenError('Sono già via in due: aspetta che uno torni', 409);
  if (dorme) throw new GardenError(`${c.name} sta dormendo: lascialo finire`, 409);
  if (bisogni.linfa < poco) throw new GardenError(`${c.name} ha fame: prima qualcosa da mangiare`, 409);
  if (bisogni.riposo < poco) throw new GardenError(`${c.name} ha sonno: prima un riposino`, 409);
}
/** Una pagina nuova nel diario, le più vecchie se ne vanno. */
export function scrivi(v, pagina) { v.diario.unshift(pagina); v.diario.length = Math.min(v.diario.length, PAGINE); }

