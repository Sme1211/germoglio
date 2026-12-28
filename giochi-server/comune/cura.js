// La cura completa: quattro bisogni, l'orto, le tisane, il mercatino. Regole pure, uguali su server, telefono e PC.
// Trascurare non fa male a nessuno: cambia l'umore, mai la crescita, e sotto un certo punto non si scende.
import { Rng } from './rng.js';
import { GardenError } from './errori.js';

const ORA = 3600_000;
export const BISOGNI = ['linfa', 'freschezza', 'riposo', 'allegria'];
export const NOMI_BISOGNI = { linfa: 'Linfa', freschezza: 'Freschezza', riposo: 'Riposo', allegria: 'Allegria' };
/** Quanto cala ogni ora, da 100. La notte dormono da soli, quindi il riposo risale. */
const CALO = { linfa: 3.6, freschezza: 2.4, riposo: 4, allegria: 3 };
const NOTTE = 11, NIDO = 18, MINIMO = 10, INIZIO = 75;
/** Sotto questo si vede in faccia. */
export const POCO = 28;
export const POSTI_ORTO = 6;

/** ore: per crescere. frutti: quanti ne dà una pianta. Il resto è quello che fa a chi lo mangia. */
export const CIBI = {
  ravanello: { nome: 'Ravanello', tanti: 'ravanelli', uno: 'un ravanello', ore: 0.5, costo: 2, frutti: 2, linfa: 14 },
  lattuga: { nome: 'Lattuga', tanti: 'cespi di lattuga', uno: 'la lattuga', ore: 1, costo: 3, frutti: 2, linfa: 16, freschezza: 4 },
  carota: { nome: 'Carota', tanti: 'carote', uno: 'una carota', ore: 2, costo: 4, frutti: 3, linfa: 18 },
  piselli: { nome: 'Piselli', tanti: 'baccelli di piselli', uno: 'i piselli', ore: 3, costo: 5, frutti: 4, linfa: 15 },
  fragola: { nome: 'Fragola', tanti: 'fragole', uno: 'una fragola', ore: 4, costo: 6, frutti: 5, linfa: 12, allegria: 6 },
  pomodoro: { nome: 'Pomodoro', tanti: 'pomodori', uno: 'un pomodoro', ore: 5, costo: 7, frutti: 4, linfa: 20 },
  mirtilli: { nome: 'Mirtilli', tanti: 'manciate di mirtilli', uno: 'i mirtilli', ore: 7, costo: 9, frutti: 6, linfa: 12, allegria: 6 },
  mais: { nome: 'Pannocchia', tanti: 'pannocchie', uno: 'una pannocchia', ore: 9, costo: 10, frutti: 4, linfa: 28 },
  zucca: { nome: 'Zucca', tanti: 'zucche', uno: 'la zucca', ore: 12, costo: 12, frutti: 3, linfa: 42 },
  anguria: { nome: 'Anguria', tanti: 'fette di anguria', uno: 'l\'anguria', ore: 16, costo: 15, frutti: 5, linfa: 24, freschezza: 12, allegria: 6 },
};
export const TISANE = {
  menta: { nome: 'Tisana di menta', testo: 'Scalda le radici e toglie la stanchezza', costo: 14, riposo: 45 },
  fiori: { nome: 'Nettare di fiori', testo: 'Dolce, frizzante, mette il buonumore', costo: 14, allegria: 45 },
  rose: { nome: 'Acqua di rose', testo: 'Un bagno in un bicchiere', costo: 10, freschezza: 45 },
  dorata: { nome: 'Linfa dorata', testo: 'Un po\' di tutto, per le giornate storte', costo: 28, linfa: 35, freschezza: 35, riposo: 35, allegria: 35 },
};
/** x e y: dove sta nel prato, da 0 a 1, finché non lo si sposta. Sotto zero: in cielo. */
export const ARREDI = {
  funghi: { nome: 'Funghetti', costo: 20, x: 0.07, y: 0.62, largo: 0.8 },
  lanterna: { nome: 'Lanterna', costo: 30, x: 0.9, y: 0.4, largo: 0.6 },
  panchina: { nome: 'Panchina', costo: 45, x: 0.24, y: 0.12, largo: 1.3 },
  girandola: { nome: 'Girandola', costo: 35, x: 0.42, y: 0.05, largo: 0.6 },
  cassetta: { nome: 'Cassetta della posta', costo: 40, x: 0.62, y: 0.1, largo: 0.6 },
  spaventapasseri: { nome: 'Spaventapasseri gentile', costo: 60, x: 0.12, y: 0.02, largo: 1 },
  annaffiatoio: { nome: 'Annaffiatoio gigante', costo: 50, x: 0.78, y: 0.86, largo: 1 },
  fontana: { nome: 'Fontanella', costo: 90, x: 0.52, y: 0.3, largo: 1.2 },
  altalena: { nome: 'Altalena', costo: 110, x: 0.33, y: 0.34, largo: 1.4 },
  arco: { nome: 'Arco di rose', costo: 130, x: 0.74, y: 0.22, largo: 1.4 },
  mulino: { nome: 'Mulino a vento', costo: 160, x: 0.02, y: 0, largo: 1.5 },
  mongolfiera: { nome: 'Mongolfiera', costo: 220, x: 0.5, y: -1.05, largo: 1.4 },
};

// ---------- rugiada ----------
/** Il punteggio di una partita normale: serve a pagare allo stesso modo giochi con punti molto diversi. */
const NORMALE = {
  merenda: 113, rami: 166, carriola: 352, ninfee: 152, rigori: 15, torre: 42, frutti: 288, bolle: 376, coppie: 53, vasi: 23, tris: 23, fioritura: 427,
  bruco: 25, palleggi: 31, talpe: 84, lucciole: 68, pozzanghere: 523, aquilone: 54, soffione: 16, annaffia: 33, memoria: 57, bruchi: 69, lumache: 214,
  pesca: 100, minigolf: 52, nascondino: 52,
  fiume: 5, zen: 5, suoni: 5, cerchi: 12, sassi: 6, mandala: 30, respiro: 12, 'ninna-nanna': 40, rugiada: 40, apine: 40, corda: 40,
};
export const normale = (gioco) => NORMALE[gioco] ?? 50;
/** Gocce per una partita: 12 se è andata come al solito, al massimo 30, almeno 3. */
export const gocce = (gioco, punti) => (punti > 0 ? Math.min(30, 3 + Math.round((9 * punti) / normale(gioco))) : 0);

/** Merenda sfama davvero: un punto di linfa ogni tre bocconi, più quattro. Una partita normale vale un pranzo, mai due. */
export const pasto = (gioco, punti) => (gioco === 'merenda' && punti > 0 ? Math.min(45, 4 + Math.round(punti / 3)) : 0);

// ---------- il giardino ----------
const intero = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const conta = (raw, catalogo) => Object.fromEntries(Object.keys(catalogo).map((k) => [k, intero(raw?.[k], 9999)]).filter(([, n]) => n));
/** Un posto valido per quell'oggetto, o null. Quello che vola resta in cielo, il resto sul prato. */
function spazio(k, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const [su, giu] = ARREDI[k].y < -0.5 ? [-1.5, -0.9] : [0, 1], tre = (v) => Math.round(v * 1000) / 1000;
  return [tre(Math.min(1, Math.max(0, x))), tre(Math.min(giu, Math.max(su, y)))];
}
/** Dove sta un oggetto: dove l'hai messo, o al suo posto di partenza. */
export const dovArredo = (cura, k) => cura.posti?.[k] ?? [ARREDI[k].x, ARREDI[k].y];
/** Lo stato della cura com'è salvato, ripulito: può arrivare da un file toccato a mano. */
export function apriCura(raw) {
  if (!raw || typeof raw !== 'object') return { rugiada: 15, semi: { ravanello: 3, carota: 3, fragola: 2 }, dispensa: { carota: 2, fragola: 1 }, orto: Array(POSTI_ORTO).fill(null), arredi: {} };
  const posto = (p) => (p && Object.hasOwn(CIBI, p.seme) && Number.isFinite(p.at) ? { seme: p.seme, at: p.at, ...(p.acqua && { acqua: true }) } : null);
  const posti = Object.fromEntries(Object.keys(ARREDI).map((k) => [k, spazio(k, raw.posti?.[k]?.[0], raw.posti?.[k]?.[1])]).filter(([, p]) => p));
  return {
    rugiada: intero(raw.rugiada, 1e7), semi: conta(raw.semi, CIBI), dispensa: conta(raw.dispensa, CIBI),
    orto: Array.from({ length: POSTI_ORTO }, (_, i) => posto(raw.orto?.[i])),
    arredi: Object.fromEntries(Object.keys(ARREDI).filter((k) => typeof raw.arredi?.[k] === 'boolean').map((k) => [k, raw.arredi[k]])),
    ...(Object.keys(posti).length && { posti }),
  };
}
/** Annaffiata, una pianta fa prima di un quarto. */
export const pronta = (p) => p.at + CIBI[p.seme].ore * ORA * (p.acqua ? 0.75 : 1);

const voce = (catalogo, k, che) => { if (!Object.hasOwn(catalogo, k ?? '')) throw new GardenError(`${che} non c'è`); return catalogo[k]; };
function togli(sacco, k, errore) { if (!sacco[k]) throw new GardenError(errore, 409); if (!--sacco[k]) delete sacco[k]; }
function paga(cura, costo) { if (cura.rugiada < costo) throw new GardenError(`Servono ${costo} gocce di rugiada, ne hai ${cura.rugiada}. Si vincono ai giochi`, 409); cura.rugiada -= costo; }
/** Prende dalla dispensa la merenda di chi parte. */
export function prendi(cura, cibo) { voce(CIBI, cibo, 'Questo cibo'); togli(cura.dispensa, cibo, `In dispensa non c'è: ${CIBI[cibo].nome.toLowerCase()}`); }
const posto = (n) => { if (!Number.isInteger(n) || n < 0 || n >= POSTI_ORTO) throw new GardenError('Quel posto nell\'orto non c\'è'); return n; };

/** Tutte le azioni di cura, come viaggiano dagli schermi al giardino. */
export const CURE = ['semina', 'irriga', 'raccogli', 'compra', 'arredo', 'sposta', 'cibo', 'bagno', 'nanna', 'tisana'];
/** Le cose del giardino intero. Restituisce null se l'azione non è una di queste. */
export function cose(cura, a, now) {
  if (a.k === 'semina') { const i = posto(a.posto), c = voce(CIBI, a.seme, 'Questo seme'); if (cura.orto[i]) throw new GardenError('Lì c\'è già una pianta', 409); togli(cura.semi, a.seme, `Non hai semi di ${c.nome.toLowerCase()}: li vende la lumaca`); cura.orto[i] = { seme: a.seme, at: now }; return {}; }
  if (a.k === 'irriga') { const p = cura.orto[posto(a.posto)]; if (!p) throw new GardenError('Lì non c\'è niente da annaffiare', 409); if (p.acqua) throw new GardenError('Questa pianta ha già bevuto', 409); if (now < pronta(p)) p.acqua = true; return {}; }
  if (a.k === 'raccogli') { const i = posto(a.posto), p = cura.orto[i]; if (!p) throw new GardenError('Lì non c\'è niente da raccogliere', 409); if (now < pronta(p)) throw new GardenError('Non è ancora matura', 409); const { frutti } = CIBI[p.seme]; cura.dispensa[p.seme] = (cura.dispensa[p.seme] ?? 0) + frutti; cura.orto[i] = null; return { cibo: p.seme, frutti }; }
  if (a.k === 'compra' && Object.hasOwn(CIBI, a.cosa)) { const n = Number.isInteger(a.quanti) && a.quanti > 0 && a.quanti <= 20 ? a.quanti : 1; paga(cura, CIBI[a.cosa].costo * n); cura.semi[a.cosa] = (cura.semi[a.cosa] ?? 0) + n; return {}; }
  if (a.k === 'compra') { const x = voce(ARREDI, a.cosa, 'Questo'); if (cura.arredi[a.cosa] !== undefined) throw new GardenError(`${x.nome}: è già tuo`, 409); paga(cura, x.costo); cura.arredi[a.cosa] = true; return {}; }
  if (a.k === 'arredo') { voce(ARREDI, a.cosa, 'Questo'); if (cura.arredi[a.cosa] === undefined) throw new GardenError('Non è ancora tuo', 409); cura.arredi[a.cosa] = Boolean(a.si); return {}; }
  // Senza un posto: torna dov'era all'inizio.
  if (a.k === 'sposta') { voce(ARREDI, a.cosa, 'Questo'); if (cura.arredi[a.cosa] === undefined) throw new GardenError('Non è ancora tuo', 409); const p = spazio(a.cosa, a.x, a.y), { [a.cosa]: via, ...altri } = cura.posti ?? {}; if (p) altri[a.cosa] = p; if (Object.keys(altri).length) cura.posti = altri; else delete cura.posti; return {}; }
  return null;
}

// ---------- ogni Germoglio ----------
export const pieni = (now) => ({ at: now, ...Object.fromEntries(BISOGNI.map((k) => [k, INIZIO])) });
const notte = (ms) => { const h = new Date(ms).getHours(); return h >= 22 || h < 7; };
/** Letti da un file toccato a mano possono non avere senso: allora si riparte da capo. */
export const sani = (b) => Boolean(b) && Number.isFinite(b.at) && BISOGNI.every((k) => Number.isFinite(b[k]) && b[k] >= 0 && b[k] <= 100);
/** I bisogni di adesso: { linfa, freschezza, riposo, allegria, dorme }. Non cambia niente: chi agisce salva. */
export function adesso(c, now) {
  const b = c.bisogni ?? pieni(now), out = Object.fromEntries(BISOGNI.map((k) => [k, b[k]])), ore = Math.max(0, (now - b.at) / ORA);
  for (const k of BISOGNI) if (k !== 'riposo') out[k] = Math.max(Math.min(MINIMO, b[k]), b[k] - ore * CALO[k]);
  let dorme = Boolean(c.nido);
  // Il riposo sale e scende: si va avanti a mezz'ore, e oltre tre giorni non cambia più niente.
  for (let t = Math.max(b.at, now - 72 * ORA); t < now; t += ORA / 2) {
    const dt = Math.min(0.5, (now - t) / ORA), buio = notte(t);
    out.riposo = Math.min(100, Math.max(MINIMO, out.riposo + dt * (dorme ? NIDO : buio ? NOTTE : -CALO.riposo)));
    if (dorme && out.riposo >= 100 && !buio) dorme = false; // riposato: si alza da solo, ma non in piena notte
  }
  return { ...out, dorme };
}
/** Cosa gli piace mangiare: un piatto adorato e uno proprio no, sempre gli stessi. */
export function gustiCibo(genome) { const rng = new Rng(`cibo:${genome.seed}`), tutti = Object.keys(CIBI), piace = rng.pick(tutti); return { piace, no: rng.pick(tutti.filter((k) => k !== piace)) }; }

/** Le cose che si fanno a un Germoglio. Aggiorna c e cura; restituisce null se l'azione non è una di queste. */
export function gesto(cura, c, a, now) {
  if (!['cibo', 'bagno', 'nanna', 'tisana'].includes(a.k)) return null;
  const b = adesso(c, now);
  // Quello che arriva in ritardo da un altro schermo vale lo stesso, senza riportare indietro l'orologio.
  const salva = (più = {}) => { for (const [k, n] of Object.entries(più)) b[k] = Math.min(100, Math.max(MINIMO, b[k] + n)); const { dorme, ...resto } = b; c.bisogni = { at: Math.max(now, c.bisogni?.at ?? 0), ...resto }; if (!dorme) delete c.nido; };
  const effetti = (x, per = 1) => Object.fromEntries(BISOGNI.filter((k) => x[k]).map((k) => [k, x[k] * per]));
  if (a.k === 'nanna') {
    if (a.si) { if (b.riposo > 96) throw new GardenError(`${c.name} non ha sonno`, 409); c.nido = now; b.dorme = true; } else b.dorme = false;
    salva(); return { dorme: b.dorme };
  }
  if (b.dorme) throw new GardenError(`${c.name} sta dormendo: prima riaccendi le lucciole`, 409);
  if (a.k === 'cibo') {
    const x = voce(CIBI, a.cibo, 'Questo cibo'), { piace, no } = gustiCibo(c.genome);
    if (b.linfa > 96) throw new GardenError(`${c.name} è già a posto così`, 409);
    togli(cura.dispensa, a.cibo, `In dispensa non c'è: ${x.nome.toLowerCase()}`);
    const gusto = a.cibo === piace ? 1 : a.cibo === no ? -1 : 0;
    (c.assaggi ??= {})[a.cibo] = gusto; salva({ ...effetti(x, gusto > 0 ? 1.4 : gusto < 0 ? 0.7 : 1), allegria: (x.allegria ?? 0) + gusto * 8 });
    return { gusto };
  }
  if (a.k === 'bagno') { salva({ freschezza: 100, allegria: 4 }); return {}; }
  const t = voce(TISANE, a.tisana, 'Questa tisana'); paga(cura, t.costo); salva(effetti(t)); return {};
}
/** Giochi, acqua e carezze di sempre contano anche qui. */
export function anche(c, tipo, now, cibo = 0) {
  if (!c.bisogni) c.bisogni = pieni(now);
  const b = adesso(c, now), più = { acqua: { linfa: 8, freschezza: 6 }, carezza: { allegria: 8 }, gioco: { allegria: 20, riposo: -5, freschezza: -4 } }[tipo];
  for (const [k, n] of Object.entries({ ...più, ...(cibo && { linfa: cibo }) })) b[k] = Math.min(100, Math.max(MINIMO, b[k] + n));
  const { dorme, ...resto } = b; c.bisogni = { at: Math.max(now, c.bisogni?.at ?? 0), ...resto }; if (!dorme || tipo === 'gioco') delete c.nido;
}
/** Un assaggio salvato si tiene solo se ha senso. */
export const assaggi = (c) => Object.fromEntries(Object.entries(c.assaggi ?? {}).filter(([k, v]) => Object.hasOwn(CIBI, k) && [-1, 0, 1].includes(v)));
