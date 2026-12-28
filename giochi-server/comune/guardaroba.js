// Il guardaroba: accessori che si comprano al Mercatino, si trovano nei viaggi o li regala un ospite diventato amico.
// Di ognuno ce n'è uno solo: metterlo a un Germoglio lo toglie a chi lo aveva. Se ne porta uno alla volta, come quelli per il
// meteo, quindi il tetto di cose addosso non cambia. Chi è lasciato libero si veste per il tempo che fa, e ogni tanto pesca qui.
import { GardenError } from './errori.js';
import { Rng } from './rng.js';

const A = (nome, posto, testo, da) => ({ nome, posto, testo, ...da });
/** posto: dove sta. costo: si compra. meta: si trova lì. ospite: lo regala lui alla terza visita. */
export const ABITI = {
  paglia: A('Cappello di paglia', 'testa', 'Ombra portatile', { costo: 60 }),
  marinaio: A('Berretto da marinaio', 'testa', 'Per capitani di pozzanghera', { costo: 90 }),
  mago: A('Cappello da mago', 'testa', 'Fa sparire i biscotti', { costo: 160 }),
  tondi: A('Occhiali tondi', 'viso', 'Si vede meglio e si sembra saggi', { costo: 70 }),
  baffi: A('Baffi finti', 'viso', 'Nessuno sospetterà niente', { costo: 40 }),
  quadretti: A('Fazzoletto a quadri', 'collo', 'Pronto per il picnic', { costo: 50 }),
  palloncino: A('Palloncino', 'mano', 'Tenerlo stretto', { costo: 45 }),
  mantello: A('Mantello', 'schiena', 'Svolazza anche senza vento', { costo: 220 }),
  fiori: A('Corona di fiori', 'testa', 'Intrecciata al Prato lungo', { meta: 'prato' }),
  funghetto: A('Cappello a fungo', 'testa', 'Nel Bosco fitto lo portano tutti', { meta: 'bosco' }),
  conchiglie: A('Collana di conchiglie', 'collo', 'Suona come il Lago basso', { meta: 'lago' }),
  aviatore: A('Cuffia da aviatore', 'testa', 'Lassù in Vetta tira vento', { meta: 'vetta' }),
  campanella: A('Campanella', 'collo', 'Così il coniglio ti sente arrivare', { ospite: 'coniglio' }),
  nido: A('Nido da passeggio', 'testa', 'Le uova sono di zucchero, dice il pettirosso', { ospite: 'pettirosso' }),
  ali: A('Ali di farfalla', 'schiena', 'Per volare con la fantasia', { ospite: 'farfalla' }),
  ninfea: A('Cappello di ninfea', 'testa', 'La rana lo porta la domenica', { ospite: 'rana' }),
  foglie: A('Collana di foglie', 'collo', 'Il riccio le ha scelte una per una', { ospite: 'riccio' }),
  lanternina: A('Lanternina', 'mano', 'Il gufo non ne ha bisogno', { ospite: 'gufo' }),
  elmetto: A('Elmetto con la lampada', 'testa', 'Collaudato in galleria dalla talpa', { ospite: 'talpa' }),
  mascherina: A('Mascherina', 'viso', 'La volpe ne ha altre dodici', { ospite: 'volpe' }),
  ghianda: A('Cappello di ghianda', 'testa', 'Taglia unica, dice lo scoiattolo', { ospite: 'scoiattolo' }),
  guscio: A('Guscio di scorta', 'schiena', 'La tartaruga ne tiene sempre uno in più', { ospite: 'tartaruga' }),
  aquilone: A('Aquilone', 'mano', 'La rondine gli ha insegnato a volare', { ospite: 'rondine' }),
  corna: A('Cerchietto con le corna', 'testa', 'Rametti veri, prestati dal cerbiatto', { ospite: 'cerbiatto' }),
};
export const POSTI = { testa: 'In testa', viso: 'Sul viso', collo: 'Al collo', mano: 'In mano', schiena: 'Sulla schiena' };
export const eAbito = (k) => typeof k === 'string' && Object.hasOwn(ABITI, k);
export const postoDi = (k) => (eAbito(k) ? ABITI[k].posto : null);
const conChiave = (campo, v) => Object.keys(ABITI).find((k) => ABITI[k][campo] === v) ?? null;
export const regaloDi = (ospite) => conChiave('ospite', ospite);
export const abitoDi = (meta) => conChiave('meta', meta);

/** Lo stato com'è salvato, ripulito. addosso: id del Germoglio -> accessorio, o '' per chi non vuole niente. Chi non c'è sceglie da sé. */
export function apriGuardaroba(raw, creature = {}) {
  const g = raw && typeof raw === 'object' ? raw : {}, presi = new Set();
  const miei = Object.fromEntries(Object.entries(g.miei ?? {}).filter(([k, at]) => eAbito(k) && Number.isFinite(at)));
  const addosso = Object.fromEntries(Object.entries(g.addosso ?? {}).filter(([id, k]) => {
    if (!Object.hasOwn(creature, id) || (k !== '' && (!eAbito(k) || !Object.hasOwn(miei, k) || presi.has(k)))) return false;
    presi.add(k || id); return true;
  }));
  return { miei, addosso };
}
/** Un accessorio nuovo nell'armadio. Falso se c'era già. */
export function riponi(g, k, at) { if (!eAbito(k) || Object.hasOwn(g.miei, k)) return false; g.miei[k] = at; return true; }
export function compra(g, cura, k, at) {
  const x = eAbito(k) ? ABITI[k] : null;
  if (!x) throw new GardenError('Questo accessorio non c\'è');
  if (!x.costo) throw new GardenError(`${x.nome}: la lumaca non lo vende`, 409);
  if (Object.hasOwn(g.miei, k)) throw new GardenError(`${x.nome}: è già tuo`, 409);
  if (cura.rugiada < x.costo) throw new GardenError(`Servono ${x.costo} gocce di rugiada, ne hai ${cura.rugiada}. Si vincono ai giochi`, 409);
  cura.rugiada -= x.costo; g.miei[k] = at;
}
/** cosa: un accessorio, '' per niente, 'libero' per lasciarlo scegliere. */
export function vesti(g, id, cosa) {
  if (cosa === 'libero') { delete g.addosso[id]; return; }
  if (cosa !== '' && (!eAbito(cosa) || !Object.hasOwn(g.miei, cosa))) throw new GardenError('Questo accessorio non è ancora tuo', 409);
  if (cosa) for (const [x, k] of Object.entries(g.addosso)) if (k === cosa) delete g.addosso[x];
  g.addosso[id] = cosa;
}
/** Chi oggi pesca da solo dall'armadio: ogni accessorio libero ha una probabilità su tre di trovare qualcuno. Cambia ogni giorno. */
export function spontanei(g, giorno, ids) {
  const liberi = ids.filter((id) => g.addosso[id] === undefined).sort(), usati = new Set(Object.values(g.addosso)), oggi = {};
  if (liberi.length) for (const k of Object.keys(g.miei).sort()) {
    if (usati.has(k)) continue;
    const rng = new Rng(`armadio:${k}:${giorno}`); if (!rng.chance(0.34)) continue;
    const id = liberi[rng.int(liberi.length)]; oggi[id] ??= k;
  }
  return oggi;
}
/** Cosa ha addosso: quello scelto per lui, altrimenti quello per il tempo che fa, altrimenti quello che ha pescato oggi. */
export const addossoA = (g, id, tempo, oggi) => (g.addosso[id] !== undefined ? g.addosso[id] || null : tempo ?? oggi[id] ?? null);
