// I desideri e i traguardi. Ogni giorno, al massimo tre Germogli chiedono una cosa piccola: chi li accontenta riceve rugiada.
// Un giorno saltato non toglie niente. I desideri nascono da "sale" (il numero del giardino, vedi serra.js) e dalla data:
// telefono e server, anche lontani, sentono le stesse richieste. I traguardi invece si contano da soli e non scadono mai.
import { ARREDI, CIBI, TISANE, normale } from './cura.js';
import { COLLECTION_SIZE } from './collection.js';
import { GardenError } from './errori.js';
import { GAMES } from './games.js';
import { FORMS } from './growth.js';
import { ABITI } from './guardaroba.js';
import { OSPITI } from './ospiti.js';
import { hash64, Rng } from './rng.js';
import { coppe } from './torneo.js';
import { METE, RICORDI, mancano, quanti } from './viaggi.js';

export const AL_GIORNO = 3;
/** Quello che arriva tardi da un altro schermo vale per il suo giorno: per questo i giorni passati restano un po'. */
const GIORNI = 14, TUTTI = 10;

/** peso: quanto spesso. dai: le gocce. n: quante volte. cosa(rng, c, stato): cosa chiede, o null se non ha senso. testo: come lo dice la pagina. */
export const TIPI = {
  cibo: { peso: 5, dai: 10, cosa: (r) => r.pick(Object.keys(CIBI).filter((k) => CIBI[k].ore <= 5)), testo: (x) => `Vorrebbe ${CIBI[x].uno}` },
  gioco: { peso: 4, dai: 10, cosa: (r) => r.pick(GAMES).key, testo: (x) => `Ha voglia di giocare a ${gioco(x)}` },
  punti: { peso: 3, dai: 15, cosa: (r) => r.pick(GAMES.filter((g) => !g.calm)).key, testo: (x) => `Vuole fare almeno ${soglia(x)} punti a ${gioco(x)}` },
  carezza: { peso: 3, dai: 8, n: 3, cosa: () => '', testo: () => 'Vorrebbe tre coccole' },
  acqua: { peso: 2, dai: 8, n: 2, cosa: () => '', testo: () => 'Vorrebbe due annaffiate' },
  bagno: { peso: 3, dai: 8, cosa: () => '', testo: () => 'Vorrebbe un bagno nello stagno' },
  nanna: { peso: 2, dai: 8, cosa: () => '', testo: () => 'Sogna un pisolino nel nido' },
  tisana: { peso: 1, dai: 24, cosa: (r) => r.pick(['menta', 'fiori', 'rose']), testo: (x) => `Assaggerebbe: ${TISANE[x].nome.toLowerCase()}` },
  raccolto: { peso: 3, dai: 12, n: 2, cosa: () => '', testo: () => 'Vuole vederti raccogliere due piante dall\'orto' },
  viaggio: { peso: 6, dai: 20, cosa: (r, c, s) => (c.stage < 3 ? null : r.pick(Object.keys(METE).filter((m) => !mancano(s.viaggi, m)))), testo: (x) => `Sogna di andare ${METE[x].a}` },
};
const gioco = (k) => GAMES.find((g) => g.key === k)?.name ?? k;
/** Un po' meno di una partita normale: si può fare al primo tentativo, ma bisogna giocare. */
const soglia = (k) => Math.max(3, Math.round(normale(k) * 0.8));
export const TIPI_DESIDERI = Object.keys(TIPI);

/** I desideri di quel giorno. creature: chi c'era già. Ognuno decide per conto suo: se ne arriva uno nuovo, gli altri non cambiano idea. */
function nascono(sale, giorno, creature, stato) {
  const usati = new Set();
  return creature.filter((c) => c.stage > 0).map((c) => [hash64(`${sale}:chi:${giorno}:${c.id}`), c]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, AL_GIORNO).map(([, c]) => {
    const r = new Rng(`${sale}:desiderio:${giorno}:${c.id}`);
    for (;;) {
      let p = r.float() * Object.values(TIPI).reduce((s, t) => s + t.peso, 0);
      const tipo = TIPI_DESIDERI.find((k) => (p -= TIPI[k].peso) < 0) ?? 'carezza', cosa = usati.has(tipo) ? null : TIPI[tipo].cosa(r, c, stato);
      if (cosa === null || cosa === undefined) continue;
      usati.add(tipo); return { id: c.id, tipo, cosa, fatti: 0 };
    }
  });
}

const intero = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
/** Lo stato com'è salvato, ripulito: può arrivare da un file toccato a mano. */
export function apriDesideri(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const uno = (x) => x && typeof x.id === 'string' && Object.hasOwn(TIPI, x.tipo ?? '') && typeof x.cosa === 'string' && valida(x);
  return {
    giorni: Object.fromEntries(Object.entries(d.giorni ?? {}).filter(([g, l]) => /^\d{4}-\d\d-\d\d$/.test(g) && Array.isArray(l)).map(([g, l]) => [g, l.filter(uno).slice(0, AL_GIORNO).map((x) => ({ id: x.id, tipo: x.tipo, cosa: x.cosa, fatti: intero(x.fatti, 9), ...(Number.isFinite(x.at) && { at: x.at }) }))])),
    conti: { esauditi: intero(d.conti?.esauditi, 1e7), raccolti: intero(d.conti?.raccolti, 1e7) },
    premi: Object.fromEntries(Object.keys(TRAGUARDI).map((k) => [k, intero(d.premi?.[k], TRAGUARDI[k].livelli.length)]).filter(([, n]) => n)),
  };
}
function valida({ tipo, cosa }) { const c = { cibo: CIBI, tisana: TISANE, viaggio: METE }[tipo]; return c ? Object.hasOwn(c, cosa) : tipo === 'gioco' || tipo === 'punti' ? GAMES.some((g) => g.key === cosa) : cosa === ''; }

/** La lista di un giorno: se non c'è ancora, nasce adesso. */
export function lista(d, giorno, sale, creature, stato) {
  if (!d.giorni[giorno] || (!d.giorni[giorno].length && creature.some((c) => c.stage > 0))) {
    d.giorni[giorno] = nascono(sale, giorno, creature, stato);
    for (const g of Object.keys(d.giorni).sort().slice(0, -GIORNI)) delete d.giorni[g];
  }
  return d.giorni[giorno] ?? [];
}
/** È successo qualcosa: { tipo, id, cosa, punti }. Restituisce le gocce guadagnate con i desideri esauditi adesso. */
export function segna(d, oggi, evento, now) {
  let gocce = 0;
  for (const x of oggi) {
    if (x.at || x.tipo !== evento.tipo && !(x.tipo === 'punti' && evento.tipo === 'gioco')) continue;
    if (x.tipo !== 'raccolto' && x.id !== evento.id) continue;
    if (x.cosa && x.cosa !== evento.cosa) continue;
    if (x.tipo === 'punti' && !(evento.punti >= soglia(x.cosa))) continue;
    if (++x.fatti < (TIPI[x.tipo].n ?? 1)) continue;
    x.at = now; d.conti.esauditi++; gocce += TIPI[x.tipo].dai;
    if (oggi.length === AL_GIORNO && oggi.every((y) => y.at)) gocce += TUTTI;
  }
  return gocce;
}
/** Come li mostra la pagina. */
export const mostra = (x) => ({ id: x.id, tipo: x.tipo, cosa: x.cosa, testo: TIPI[x.tipo].testo(x.cosa), dai: TIPI[x.tipo].dai, fatti: Math.min(x.fatti, TIPI[x.tipo].n ?? 1), n: TIPI[x.tipo].n ?? 1, fatto: Boolean(x.at) });
export const PREMIO_TUTTI = TUTTI;

// ---------- i traguardi ----------
/** livelli: quanto serve per ogni gradino. testo(n): cosa si deve fare. conta(s): a che punto si è, dal giardino s. */
const PREMI = [10, 25, 50, 90];
const tutti = (s) => [...Object.values(s.creatures), ...Object.values(s.donated)];
export const TRAGUARDI = {
  adulti: { nome: 'Gran giardino', testo: (n) => `Fai crescere ${n === 1 ? 'un Germoglio' : `${n} Germogli`} fino in fondo`, livelli: [1, 5, 12, 30], conta: (s) => tutti(s).filter((c) => c.stage === 3).length },
  viaggi: { nome: 'Gambe buone', testo: (n) => `Torna da ${n === 1 ? 'un viaggio' : `${n} viaggi`}`, livelli: [1, 8, 25, 80], conta: (s) => quanti(s.viaggi) },
  ricordi: { nome: 'Mensola piena', testo: (n) => `Trova ${n} ricordi di viaggio diversi`, livelli: [3, 10, 18, Object.keys(RICORDI).length], conta: (s) => Object.keys(s.viaggi.ricordi).length },
  esauditi: { nome: 'Lampada gentile', testo: (n) => `Esaudisci ${n} desideri`, livelli: [3, 20, 75, 250], conta: (s) => s.desideri.conti.esauditi },
  raccolti: { nome: 'Pollice verde', testo: (n) => `Raccogli ${n} piante dall'orto`, livelli: [5, 40, 150, 500], conta: (s) => s.desideri.conti.raccolti },
  collezione: { nome: 'Occhio attento', testo: (n) => `Scopri ${n} parti della Collezione`, livelli: [40, 120, 280, COLLECTION_SIZE], conta: (s) => Object.keys(s.collection).length },
  forme: { nome: 'Uno diverso dall\'altro', testo: (n) => `Fai crescere ${n} forme adulte diverse`, livelli: [2, 6, 12, FORMS.length], conta: (s) => new Set(tutti(s).map((c) => c.form?.name).filter(Boolean)).size },
  famiglia: { nome: 'Aria di famiglia', testo: (n) => `Fai nascere ${n === 1 ? 'un figlio' : `${n} figli`} da due genitori`, livelli: [1, 4, 12, 30], conta: (s) => tutti(s).filter((c) => c.parents.length === 2 && !c.origin).length },
  record: { nome: 'Sala giochi', testo: (n) => `Segna un record in ${n} giochi diversi`, livelli: [3, 10, 20, GAMES.length], conta: (s) => GAMES.filter((g) => s.records[g.key]).length },
  arredi: { nome: 'Cliente affezionato', testo: (n) => `Compra ${n === 1 ? 'un oggetto' : `${n} oggetti`} per il giardino`, livelli: [1, 4, 8, Object.keys(ARREDI).length], conta: (s) => Object.keys(s.cura.arredi).length },
  ospiti: { nome: 'Porta aperta', testo: (n) => `Conosci ${n === 1 ? 'un ospite' : `${n} ospiti`} del giardino`, livelli: [1, 4, 8, Object.keys(OSPITI).length], conta: (s) => Object.keys(s.ospiti.visti).length },
  guardaroba: { nome: 'Che eleganza', testo: (n) => `Metti ${n} accessori nel guardaroba`, livelli: [2, 8, 16, Object.keys(ABITI).length], conta: (s) => Object.keys(s.guardaroba.miei).length },
  vivaio: { nome: 'Vicini contenti', testo: (n) => `Accontenta ${n === 1 ? 'un vicino' : `${n} vicini`} al vivaio`, livelli: [1, 5, 15, 40], conta: (s) => s.vivaio.fatte },
  torneo: { nome: 'Bacheca delle coppe', testo: (n) => `Vinci ${n === 1 ? 'una coppa' : `${n} coppe`} al torneo della settimana`, livelli: [1, 4, 10, 25], conta: (s) => coppe(s.torneo) },
  passi: { nome: 'Strada insieme', testo: (n) => `Cammina ${n.toLocaleString('it-IT')} passi con i tuoi Germogli`, livelli: [10_000, 100_000, 500_000, 2_000_000], conta: (s) => Math.floor(tutti(s).reduce((t, c) => t + Object.values(c.days).reduce((q, d) => q + (d.steps ?? 0), 0), 0)) },
  amici: { nome: 'Buon vicinato', testo: (n) => `Dona o ricevi ${n === 1 ? 'un Germoglio' : `${n} Germogli`}`, livelli: [1, 3, 10, 25], conta: (s) => Object.values(s.trades).length },
};
/** Tutti i traguardi: a che punto si è, il prossimo gradino e se c'è un premio da ritirare. */
export function traguardi(s) {
  return Object.entries(TRAGUARDI).map(([k, t]) => {
    const a = t.conta(s), preso = s.desideri.premi[k] ?? 0, tot = t.livelli.length, i = Math.min(preso, tot - 1), su = t.livelli[i];
    return { k, nome: t.nome, testo: t.testo(su), a: Math.min(a, su), su, livello: preso, livelli: tot, dai: preso < tot ? PREMI[i] : 0, pronto: preso < tot && a >= su, finito: preso >= tot };
  });
}
/** Ritira il premio di un gradino raggiunto. livello: quale; ripetere la stessa richiesta non paga due volte. */
export function premio(s, { quale, livello }) {
  if (!Object.hasOwn(TRAGUARDI, quale ?? '')) throw new GardenError('Traguardo sconosciuto');
  const t = TRAGUARDI[quale], preso = s.desideri.premi[quale] ?? 0;
  if (livello !== preso + 1 || livello > t.livelli.length) throw new GardenError('Questo premio l\'hai già ritirato', 409);
  if (t.conta(s) < t.livelli[preso]) throw new GardenError('Non ci sei ancora', 409);
  s.desideri.premi[quale] = livello; return PREMI[preso];
}
