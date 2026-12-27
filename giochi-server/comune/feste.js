// Il calendario delle feste: quando cominciano, quando finiscono, chi porta un seme. Regole pure, uguali su server, telefono e PC.
const giorno = (y, m, d) => new Date(y, m - 1, d);
const piu = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** La domenica di Pasqua (calcolo gregoriano di Meeus, Jones e Butcher). */
export function pasqua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return giorno(y, Math.floor(n / 31), (n % 31) + 1);
}
/** La seconda domenica di maggio. */
export const mamma = (y) => giorno(y, 5, 8 + ((7 - giorno(y, 5, 1).getDay()) % 7));

/** quando(anno): primo e ultimo giorno, compresi. L'anno è quello in cui la festa comincia. seme: porta un seme in regalo. */
export const FESTE = {
  capodanno: { nome: 'Capodanno', seme: true, quando: (y) => [giorno(y, 12, 31), giorno(y + 1, 1, 2)] },
  epifania: { nome: 'Epifania', seme: true, quando: (y) => [giorno(y, 1, 4), giorno(y, 1, 6)] },
  natale: { nome: 'Natale', seme: true, quando: (y) => [giorno(y, 12, 20), giorno(y + 1, 1, 6)] },
  valentino: { nome: 'San Valentino', seme: true, quando: (y) => [giorno(y, 2, 12), giorno(y, 2, 15)] },
  carnevale: { nome: 'Carnevale', seme: true, quando: (y) => [piu(pasqua(y), -52), piu(pasqua(y), -47)] },
  papa: { nome: 'Festa del papà', seme: true, quando: (y) => [giorno(y, 3, 17), giorno(y, 3, 20)] },
  pasqua: { nome: 'Pasqua', seme: true, quando: (y) => [piu(pasqua(y), -7), piu(pasqua(y), 2)] },
  liberazione: { nome: '25 aprile', quando: (y) => [giorno(y, 4, 25), giorno(y, 4, 25)] },
  lavoro: { nome: 'Primo maggio', quando: (y) => [giorno(y, 5, 1), giorno(y, 5, 1)] },
  mamma: { nome: 'Festa della mamma', seme: true, quando: (y) => [piu(mamma(y), -2), piu(mamma(y), 1)] },
  repubblica: { nome: '2 giugno', quando: (y) => [giorno(y, 6, 2), giorno(y, 6, 2)] },
  ferragosto: { nome: 'Ferragosto', seme: true, quando: (y) => [giorno(y, 8, 10), giorno(y, 8, 17)] },
  // Il primo novembre cadono tutte e due: gli addobbi sono di Ognissanti, il seme di Halloween arriva lo stesso.
  ognissanti: { nome: 'Ognissanti', quando: (y) => [giorno(y, 11, 1), giorno(y, 11, 1)] },
  halloween: { nome: 'Halloween', seme: true, quando: (y) => [giorno(y, 10, 28), giorno(y, 11, 1)] },
  immacolata: { nome: 'Immacolata', seme: true, quando: (y) => [giorno(y, 12, 6), giorno(y, 12, 9)] },
};
/** Il compleanno va da due giorni prima a due dopo. Chi è nato il 29 febbraio, negli altri anni festeggia il 28. */
const compleanno = (y, { g, m }) => { const d = giorno(y, m, Math.min(g, new Date(y, m, 0).getDate())); return [piu(d, -2), piu(d, 2)]; };

/**
 * Le feste di adesso, la più importante per prima: [{ festa, nome, anno, seme }]. Il compleanno passa davanti a tutte.
 * nato: { g, m } di chi guarda, se l'ha detto.
 */
export function festeDi(at, nato = null) {
  const d = new Date(at), oggi = giorno(d.getFullYear(), d.getMonth() + 1, d.getDate()).getTime(), out = [];
  const prova = (festa, nome, seme, quando) => { for (const y of [d.getFullYear() - 1, d.getFullYear(), d.getFullYear() + 1]) { const [da, a] = quando(y); if (oggi >= da.getTime() && oggi <= a.getTime()) out.push({ festa, nome, anno: y, seme: Boolean(seme) }); } };
  if (nato) prova('compleanno', 'Compleanno', true, (y) => compleanno(y, nato));
  for (const [k, f] of Object.entries(FESTE)) prova(k, f.nome, f.seme, f.quando);
  return out;
}
