// Quando compie gli anni chi gioca: serve a festeggiarlo, con gli auguri e un seme. Bastano giorno e mese.
import { GardenError } from './errori.js';

const quanti = (a, m) => new Date(a, m, 0).getDate();
/** Oggi è proprio il giorno? Chi è nato il 29 febbraio, negli altri anni festeggia il 28. */
export const compie = (nascita, at) => { const d = new Date(at); return Boolean(nascita) && d.getMonth() + 1 === nascita.m && d.getDate() === Math.min(nascita.g, quanti(d.getFullYear(), nascita.m)); };
/** Un compleanno controllato: { g, m }. */
export function compleannoDa(x) {
  const [g, m] = [Number(x?.g), Number(x?.m)];
  if (![g, m].every(Number.isInteger) || m < 1 || m > 12 || g < 1 || g > quanti(2024, m)) throw new GardenError('Scegli giorno e mese del compleanno');
  return { g, m };
}
