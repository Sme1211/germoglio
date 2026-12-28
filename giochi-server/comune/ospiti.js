// Gli ospiti: animali che passano dal giardino e si fermano se trovano quello che gli piace. Conta cosa c'è nel prato, la stagione,
// l'ora e il tempo che fa. Ce n'è uno alla volta, resta fino alla fine del suo turno di due ore, e nessuno si offende se non lo si saluta.
// Chi passa è deciso dal giorno e dal "sale" del giardino: chiudere e riaprire il gioco non cambia l'ospite.
import { CIBI } from './cura.js';
import { GardenError } from './errori.js';
import { regaloDi } from './guardaroba.js';
import { Rng } from './rng.js';

const TURNO = 2;
/** Alla terza visita è un amico, e porta un accessorio. */
export const AMICO = 3;
const ASCIUTTO = ['sole', 'sereno', 'nuvoloso'];
/** attira: basta uno di questi oggetti nel prato. ore: da, a (può passare la mezzanotte). mesi e tempo: se mancano, vanno bene tutti. */
export const OSPITI = {
  coniglio: { nome: 'Coniglio', uno: 'un coniglio', ore: [6, 20], indizio: 'Passa di giorno, in ogni stagione. Non gli serve niente.', dice: ['Bella erba. La tagli tu o ci pensa lei?', 'Passavo di qui. Passo sempre di qui.', 'Conosci tutte le mie zie? Sono centododici.'] },
  pettirosso: { nome: 'Pettirosso', uno: 'un pettirosso', attira: ['cassetta'], ore: [7, 17], mesi: [10, 11, 12, 1, 2, 3], indizio: 'Nei mesi freddi, di giorno, cerca una cassetta dove infilarsi.', dice: ['C\'è posta? No? Allora canto.', 'Il petto è rosso di natura, non è timidezza.', 'Ho controllato la cassetta: tutto in ordine.'] },
  farfalla: { nome: 'Farfalla', uno: 'una farfalla', attira: ['arco'], ore: [9, 18], mesi: [4, 5, 6, 7, 8, 9], tempo: ASCIUTTO, indizio: 'Con il bel tempo, da aprile a settembre, cerca le rose.', dice: ['Queste rose le assaggio tutte. Con calma.', 'Ieri ero un bruco. Giornata intensa.', 'Non corro: svolazzo.'] },
  rana: { nome: 'Rana', uno: 'una rana', attira: ['fontana'], ore: [6, 23], mesi: [3, 4, 5, 6, 7, 8, 9, 10], tempo: ['pioggia', 'temporale'], indizio: 'Non viene d\'inverno. Vuole una fontanella e la pioggia.', dice: ['Finalmente una bella giornata!', 'L\'acqua è bagnata al punto giusto.', 'Cra. Che vuol dire grazie.'] },
  riccio: { nome: 'Riccio', uno: 'un riccio', attira: ['funghi'], ore: [19, 4], mesi: [3, 4, 5, 6, 7, 8, 9, 10, 11], indizio: 'D\'inverno dorme. Il resto dell\'anno, di sera, annusa i funghetti.', dice: ['Un abbraccio? Piano, però.', 'Questi funghetti sono comodissimi.', 'Se sbuffo è perché sono contento.'] },
  gufo: { nome: 'Gufo', uno: 'un gufo', attira: ['spaventapasseri'], ore: [20, 6], indizio: 'Di notte. Lo spaventapasseri non spaventa lui.', dice: ['Tu dormi mai? Io solo di giorno.', 'Con lui parlo volentieri: ascolta.', 'Ho contato le stelle. Ne manca una.'] },
  talpa: { nome: 'Talpa', uno: 'una talpa', attira: ['annaffiatoio', 'mulino'], ore: [5, 11], indizio: 'La mattina presto, dove la terra è morbida: vicino a un annaffiatoio o a un mulino.', dice: ['Sono arrivata dritta? No? Lo immaginavo.', 'Sotto è tutto a posto, puoi stare tranquillo.', 'Bella luce. Me l\'hanno detto.'] },
  volpe: { nome: 'Volpe', uno: 'una volpe', attira: ['panchina'], ore: [17, 1], indizio: 'Dal tramonto a mezzanotte passata. Si siede volentieri.', dice: ['Non ho preso niente. Guarda pure.', 'Panchina comoda. La tengo d\'occhio io.', 'Se qualcuno chiede, non ci siamo visti.'] },
  scoiattolo: { nome: 'Scoiattolo', uno: 'uno scoiattolo', attira: ['altalena'], ore: [7, 17], indizio: 'Di giorno, in ogni stagione. Va matto per le altalene.', dice: ['Spingi! Più forte! Basta!', 'Ho sepolto una ghianda qui. O lì. O là.', 'Ho solo un minuto. Mezzo.'] },
  tartaruga: { nome: 'Tartaruga', uno: 'una tartaruga', attira: ['fontana'], ore: [10, 19], mesi: [5, 6, 7, 8, 9], indizio: 'Nei mesi caldi, di giorno. Arriva piano, vicino all\'acqua.', dice: ['Sono partita a marzo.', 'Che fretta c\'è? Appunto.', 'Resto due ore. Per me è un saluto veloce.'] },
  rondine: { nome: 'Rondine', uno: 'una rondine', attira: ['girandola', 'mongolfiera'], ore: [7, 20], mesi: [3, 4, 5, 6, 7, 8, 9], indizio: 'Da marzo a settembre. Le piace quello che gira o che vola.', dice: ['Dall\'alto il tuo giardino è il più verde.', 'Ho fatto tremila chilometri. Un goccio d\'acqua?', 'Il vento oggi è di buon umore.'] },
  cerbiatto: { nome: 'Cerbiatto', uno: 'un cerbiatto', attira: ['lanterna'], ore: [16, 22], mesi: [11, 12, 1, 2], indizio: 'Nelle sere d\'inverno segue la luce di una lanterna.', dice: ['Ho visto la luce e sono venuto piano piano.', 'Posso restare? Non faccio rumore.', 'La neve scricchiola solo se corri.'] },
};
const CHIAVI = Object.keys(OSPITI);

// ---------- lo stato ----------
const intero = (v) => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
/** sale: rende diverso ogni giardino; serve solo la prima volta. */
export function apriOspiti(raw, sale) {
  const o = raw && typeof raw === 'object' ? raw : {};
  return {
    sale: typeof o.sale === 'string' && /^[0-9a-f]{12}$/.test(o.sale) ? o.sale : sale,
    visti: Object.fromEntries(Object.entries(o.visti ?? {}).filter(([k, x]) => Object.hasOwn(OSPITI, k) && Number.isFinite(x?.at)).map(([k, x]) => [k, { at: x.at, n: Math.max(1, intero(x.n)), turno: intero(x.turno) }])),
    // Fin dove si è guardato chi è passato mentre il gioco era chiuso, e le impronte trovate.
    fino: intero(o.fino), tracce: (Array.isArray(o.tracce) ? o.tracce : []).filter((x) => x && Object.hasOwn(OSPITI, x.k) && Number.isFinite(x.at)).slice(0, 3).map(({ k, at }) => ({ k, at })),
  };
}

// ---------- chi passa ----------
/** Il turno di due ore di quel momento, contato sull'ora di qui: { da, a, n }. */
export function turnoDi(at) {
  const d = new Date(at), h = Math.floor(d.getHours() / TURNO) * TURNO, da = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime();
  return { da, a: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h + TURNO).getTime(), n: Math.floor(da / 60_000) };
}
const inOre = ([da, a], h) => (da < a ? h >= da && h < a : h >= da || h < a);
/** Se a quell'ora verrebbe volentieri. arredi: quelli nel prato. tempo: come nel cielo; null se non si sa. */
export function gradisce(k, { at, arredi, tempo }) {
  const o = OSPITI[k], d = new Date(at);
  return (!o.attira || o.attira.some((x) => arredi[x])) && inOre(o.ore, d.getHours()) && (!o.mesi || o.mesi.includes(d.getMonth() + 1)) && (!o.tempo || o.tempo.includes(tempo));
}
/** Chi c'è adesso, o null. Chi non si è ancora visto ha la precedenza, e chi vuole un tempo preciso non se lo lascia scappare. */
export function chiCe(o, come) {
  // Chi è già stato salutato in questo turno non se ne va a metà.
  const t = turnoDi(come.at), salutato = CHIAVI.find((k) => o.visti[k]?.turno === t.n); if (salutato) return salutato;
  const voglia = (k) => { const v = new Rng(`ospite:${o.sale}:${t.n}:${k}`).float(); return OSPITI[k].tempo ? v * 0.7 : v; };
  return CHIAVI.filter((k) => gradisce(k, come)).map((k) => [k, voglia(k)]).filter(([k, v]) => v < (o.visti[k] ? 0.42 : 0.6)).sort((a, b) => Boolean(o.visti[a[0]]) - Boolean(o.visti[b[0]]) || a[1] - b[1])[0]?.[0] ?? null;
}
/** Le impronte di chi è passato a gioco chiuso, nell'ultima giornata. Il tempo di allora non si sa: chi ne vuole uno preciso non lascia tracce. */
export function impronte(o, now, arredi) {
  const adesso = turnoDi(now);
  if (!o.fino || o.fino > adesso.da) { o.fino = adesso.da; return; }
  for (let da = Math.max(o.fino, adesso.da - 24 * 3600_000); da < adesso.da;) {
    const t = turnoDi(da), k = chiCe(o, { at: t.da, arredi, tempo: null });
    if (k && o.visti[k]?.turno !== t.n) o.tracce = [{ k, at: t.da }, ...o.tracce.filter((x) => x.k !== k)].slice(0, 3);
    da = t.a;
  }
  o.fino = adesso.da; o.tracce = o.tracce.filter((x) => now - x.at < 36 * 3600_000);
}

// ---------- il saluto ----------
/** Si saluta una volta per visita. Restituisce { dai, primo, amico, abito, semi }: gocce, e qualche volta una bustina di semi o un accessorio. */
export function saluta(o, k, now) {
  const x = OSPITI[k], t = turnoDi(now), v = o.visti[k];
  if (v?.turno === t.n) throw new GardenError(`${x.nome}: vi siete già salutati`, 409);
  const n = (v?.n ?? 0) + 1, rng = new Rng(`saluto:${o.sale}:${t.n}`), semi = n > 1 && n !== AMICO && rng.chance(0.4) ? rng.pick(Object.keys(CIBI)) : null;
  o.visti[k] = { at: now, n, turno: t.n }; o.tracce = o.tracce.filter((y) => y.k !== k);
  return { primo: n === 1, amico: n === AMICO, abito: n >= AMICO ? regaloDi(k) : null, semi, dai: n === 1 ? 20 : semi ? 2 : 5 + rng.int(5) };
}
