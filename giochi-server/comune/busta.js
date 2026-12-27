// La busta: un Germoglio con tutta la sua storia, pronto per vivere in un altro giardino.
// Chi la apre non si fida: ogni valore si controlla, perché può arrivare da un telefono qualsiasi.
import { GardenError, cleanName } from './errori.js';
import { GENES, MUTATIONS, TRAITS, GENOME_VERSION } from './genome.js';
import { LIKES, NATURE_GENES, NATURE_TRAITS } from './nature.js';
import * as G from './growth.js';
import { eSegnoFesta, FESTE_SEMI } from './feste-nomi.js';

/** Di chi è: di chi l'ha ricevuto, altrimenti di chi l'ha creato. */
export const ownerOf = (c) => c.owner ?? c.by;

const DAY = ['usual', ...Object.keys(G.emptyDay())];
/**
 * L'impronta di quello che questa versione sa leggere: cambia da sola quando si aggiungono geni, mutazioni o misure.
 * Due telefoni con impronte diverse lo scoprono prima di scambiare, non dopo che uno ha già dato il suo.
 */
export const IMPRONTA = [...JSON.stringify([GENOME_VERSION, DAY, Object.keys(GENES), MUTATIONS, TRAITS, Object.keys(NATURE_GENES), NATURE_TRAITS, LIKES, Object.keys(G.LOOKS), FESTE_SEMI])]
  .reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261).toString(16);
const MAX_DAYS = 4000;
const bad = () => { throw new GardenError('Questo Germoglio non si può leggere: aggiornate tutti e due i giochi'); };
const number = (v, min, max) => (Number.isFinite(v) && v >= min && v <= max ? v : bad());
const round = (v) => Math.round((v ?? 0) * 100) / 100;

/** @param house il giardino di partenza */
export function makeEnvelope(house, id) {
  const c = house.get(id);
  return {
    v: 1, id: c.id, name: c.name, genome: c.genome, plantedAt: c.plantedAt, stage: c.stage, parents: c.parents,
    byName: house.state.players[c.by]?.nick ?? c.byName ?? null,
    parentNames: c.parents.map((p, i) => house.known(p)?.name ?? c.parentNames?.[i] ?? null),
    // Un giorno è una riga di numeri: anche dopo un anno insieme la busta resta leggera.
    days: Object.fromEntries(Object.entries(c.days).map(([d, day]) => [d, DAY.map((k) => round(day[k]))])),
    phases: c.phases.map((p) => ({ stage: p.stage, at: p.at, look: p.look, points: p.points, sum: numbers(p.sum), axes: numbers(p.axes) })),
    look: c.look, looks: c.looks, known: c.known ?? {},
  };
}
const numbers = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v)]));

/** Un DNA pulito, oppure un GardenError. */
export function genomeOf(g) {
  if (g?.version !== GENOME_VERSION || typeof g.seed !== 'string' || !/^[\p{L}\p{N} _.:'-]{1,40}$/u.test(g.seed)) bad();
  const genes = (from, names) => Object.fromEntries(Object.keys(names).map((k) => {
    const pair = from?.[k];
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((n) => Number.isInteger(n) && n >= 0 && n < 1000)) bad();
    return [k, [...pair]];
  }));
  const traits = (from, names) => Object.fromEntries(names.map((k) => [k, number(from?.[k], 0, 1)]));
  if (g.mutation !== null && !MUTATIONS.includes(g.mutation) && !eSegnoFesta(g.mutation)) bad();
  return { version: GENOME_VERSION, seed: g.seed, genes: genes(g.genes, GENES), traits: traits(g.traits, TRAITS), mutation: g.mutation, nature: { genes: genes(g.nature?.genes, NATURE_GENES), traits: traits(g.nature?.traits, NATURE_TRAITS) } };
}

/** Un Germoglio pulito, oppure un GardenError. Fase e forma si ricalcolano dai giorni: non si inventano. */
export function openEnvelope(e, now = Date.now()) {
  if (typeof e !== 'object' || e === null || e.v !== 1 || !/^[0-9a-f]{10}$/.test(e.id)) bad();
  // Un orologio avanti di là o indietro di qua non deve far perdere un Germoglio: una data futura diventa adesso.
  const when = (t) => Math.floor(Math.min(number(t, 1.6e12, 1e13), now));
  const entries = Object.entries(e.days ?? bad());
  if (entries.length > MAX_DAYS) bad();
  const days = Object.fromEntries(entries.map(([d, row]) => {
    if (!/^20\d\d-[01]\d-[0-3]\d$/.test(d) || !Array.isArray(row) || row.length !== DAY.length) bad();
    return [d, Object.fromEntries(DAY.map((k, i) => [k, number(row[i], 0, 200_000)]))];
  }));
  for (const d of Object.values(days)) d.usual ||= G.DEFAULT_STEPS;
  const t = G.totals(days), stage = Math.min(number(e.stage, 0, 3), G.stageFor(t.points));
  const look = (l) => (Object.hasOwn(G.LOOKS, l) ? l : 'normale');
  const pickNumbers = (from, model) => Object.fromEntries(Object.keys(model).map((k) => [k, number(from?.[k] ?? 0, 0, 1e9)]));
  const plantedAt = when(e.plantedAt), told = Array.isArray(e.phases) ? e.phases : [];
  const phases = Array.from({ length: Math.floor(stage) + 1 }, (_, s) => {
    const p = told.find((x) => x?.stage === s) ?? { at: plantedAt, look: 'normale', points: G.STAGE_POINTS[s], sum: t.sum, axes: t.axes };
    return { stage: s, at: when(p.at), points: number(p.points, 0, 1e7), look: look(p.look), sum: pickNumbers(p.sum, G.emptyDay()), axes: pickNumbers(p.axes, t.axes) };
  });
  const parents = Array.isArray(e.parents) && e.parents.length === 2 && e.parents.every((p) => /^[0-9a-f]{10}$/.test(p)) ? [...e.parents] : [];
  return {
    id: e.id, name: cleanName(e.name, 'Senza nome'), genome: genomeOf(e.genome), plantedAt, days, phases, parents,
    ...(e.byName && { byName: cleanName(e.byName, null) }),
    ...(parents.length && { parentNames: parents.map((_, i) => (e.parentNames?.[i] ? cleanName(e.parentNames[i], null) : null)) }),
    stage: phases.length - 1, form: phases.length === 4 ? G.formFor(phases[3].axes) : null, look: look(e.look),
    looks: (Array.isArray(e.looks) ? e.looks : []).filter((l) => l && l.look !== 'normale' && Object.hasOwn(G.LOOKS, l.look)).slice(0, 10).map((l) => ({ look: l.look, at: when(l.at) })),
    known: Object.fromEntries(LIKES.filter((k) => e.known?.[k]).map((k) => [k, when(e.known[k])])),
  };
}
