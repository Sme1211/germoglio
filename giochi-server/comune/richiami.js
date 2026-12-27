// Quando i Germogli si fanno sentire ad app chiusa. Il telefono non tiene niente acceso: ogni volta che il giardino
// cambia, qui si calcola che cosa vorranno nei giorni dopo, e Android mostra ogni avviso alla sua ora.
// Regola del gioco: mai punizioni, mai insistenza. Di notte zitti, uno alla volta, e se nessuno risponde si smette.
import { adesso, CIBI, POCO, pronta } from './cura.js';
import { natureOf } from './nature.js';
import { sexOf } from './genome.js';
import { Rng } from './rng.js';
import { say } from './voice.js';

const MIN = 60_000, ORA = 60 * MIN;
/** Spenti finché non li accende chi gioca. da e a: le ore in cui possono parlare. quanti: al giorno, al massimo. */
export const SCELTE = { attivi: false, da: 8, a: 22, quanti: 4 };
/** Dall'ultima visita: due giorni come scelto, poi sempre meno, poi basta. */
const GIORNI = [Infinity, Infinity, 2, 1, 1, 1, 1];
const PASSO = 20 * MIN, PAUSA = 2 * ORA, PAUSA_PAURA = 40 * MIN;
/** La stessa cosa dallo stesso Germoglio non torna prima di così. */
const RIPETI = 20 * ORA;

/** peso: chi passa davanti. uno e tanti: il titolo. umore: con che faccia. azioni: i tasti, il primo è quello giusto. */
export const TIPI = {
  paura: { peso: 100, uno: 'ha paura del temporale', tanti: 'hanno paura del temporale', umore: 'spaventato', frase: 'paura', azioni: [['carezza', 'Coccola']] },
  sonno: { peso: 60, uno: 'ha sonno', tanti: 'hanno sonno', umore: 'assonnato', frase: 'sonno', azioni: [['nanna', 'A nanna']] },
  fame: { peso: 50, uno: 'ha fame', tanti: 'hanno fame', umore: 'triste', frase: 'fame', azioni: [['cibo', 'Dai da mangiare']] },
  sete: { peso: 46, uno: 'ha sete', tanti: 'hanno sete', umore: 'accaldato', frase: 'sete', azioni: [['acqua', 'Annaffia']] },
  sporco: { peso: 36, uno: 'vuole un bagno', tanti: 'vogliono un bagno', umore: 'imbronciato', frase: 'sporco', azioni: [['bagno', 'Bagno']] },
  noia: { peso: 32, uno: 'si annoia', tanti: 'si annoiano', umore: 'annoiato', frase: 'noia', azioni: [['apri', 'Giochiamo'], ['carezza', 'Coccola']] },
  aspetta: { peso: 26, uno: 'ti aspetta', tanti: 'ti aspettano', umore: 'innamorato', frase: 'ti-aspettavo', azioni: [['carezza', 'Coccola']] },
};
export const nomi = (list) => (list.length > 3 ? `${list.slice(0, 2).join(', ')} e altri ${list.length - 2}` : list.length > 1 ? `${list.slice(0, -1).join(', ')} e ${list.at(-1)}` : list[0]);
const giorno = (t, più = 0, ora = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + più, ora).getTime(); };

/** Da quando ha sete: chi beve volentieri la sente dopo mezza giornata, chi beve a sorsi dopo più di un giorno. */
export const assetato = (c) => (c.touch?.acqua?.at ?? c.plantedAt) + (30 - natureOf(c.genome).thirst * 16) * ORA;
/** Che cosa vorrebbe un Germoglio in quel momento. temporale: sta tuonando. */
export function desideri(c, t, temporale = false) {
  const b = adesso(c, t), n = natureOf(c.genome), out = [];
  if (temporale && n.storm < 0) out.push('paura');
  if (b.dorme) return out; // il tuono sveglia, il resto aspetta
  if (b.riposo < POCO) out.push('sonno'); if (b.linfa < POCO) out.push('fame'); if (t >= assetato(c)) out.push('sete');
  if (b.freschezza < POCO) out.push('sporco'); if (b.allegria < POCO) out.push('noia');
  if (c.stage > 0 && n.cuddly > 0.45 && new Date(t).getHours() >= 17 && t - (c.touch?.carezza?.at ?? c.plantedAt) > 20 * ORA) out.push('aspetta');
  return out;
}

/**
 * Gli avvisi dei prossimi giorni, in ordine: { id, at, fino, tipo, chi: [id], titolo, testo, umore, azioni: [[azione, tasto]] }.
 * creature: come stanno nel giardino (House.list()), solo quelle che sono qui. cura: lo stato dell'orto e della dispensa.
 * visita: l'ultima volta che la persona è stata nel giardino. consegnati: gli avvisi già mostrati, { at, tipo, chi }.
 * tuona(t): null, oppure { fino, vero } se in quel momento c'è un temporale; vero se è quello fuori dalla finestra.
 */
export function richiami({ creature, cura, visita, consegnati = [], tuona = () => null, scelte = {} }) {
  const s = { ...SCELTE, ...scelte }, out = []; if (!s.attivi || !(s.a > s.da)) return out;
  const detti = new Map(), segna = (x) => { for (const id of x.chi) detti.set(`${x.tipo}:${id}`, x.at); };
  let ultimo = visita, ortoDetto = 0;
  for (const x of consegnati) { segna(x); ultimo = Math.max(ultimo, x.at); if (x.tipo === 'orto') ortoDetto = Math.max(ortoDetto, x.at); }
  const fifoni = creature.some((c) => natureOf(c.genome).storm < 0), maturo = orto(cura);
  for (const [g, tetto] of GIORNI.entries()) {
    const apre = giorno(visita, g, s.da), chiude = giorno(visita, g, s.a), mezzanotte = giorno(visita, g);
    let resta = Math.min(tetto, s.quanti) - consegnati.filter((x) => x.at >= mezzanotte && x.at < giorno(visita, g + 1)).length;
    for (let t = Math.max(apre, Math.ceil(ultimo / PASSO) * PASSO); t < chiude && resta > 0; t += PASSO) {
      if (t - ultimo < PAUSA_PAURA) continue;
      const tuono = fifoni ? tuona(t) : null, presto = t - ultimo < PAUSA; if (presto && !tuono) continue;
      const voti = new Map();
      for (const c of creature) for (const k of desideri(c, t, Boolean(tuono))) if (!(t - detti.get(`${k}:${c.id}`) < RIPETI) && !(presto && k !== 'paura')) voti.set(k, [...(voti.get(k) ?? []), c]);
      let x = null;
      // Di sera e di mattina qualche minuto più in là: un avviso allo scoccare dell'ora sembra una sveglia.
      if (voti.size) x = avviso([...voti].sort((a, b) => peso(b) - peso(a))[0], t, { cura, tuono });
      else if (!presto && maturo && maturo.at <= t && ortoDetto < maturo.at && creature.length) x = { id: `orto-${t}`, at: t, fino: chiude, tipo: 'orto', chi: [], titolo: 'L\'orto è pronto', testo: `Da raccogliere: ${maturo.cosa}`, umore: 'felice', azioni: [['raccogli', 'Raccogli']] };
      if (!x) continue;
      x.fino = Math.min(x.fino ?? Infinity, chiude); out.push(x); segna(x); ultimo = x.at; resta--; if (x.tipo === 'orto') ortoDetto = x.at;
    }
  }
  return out;
}
const peso = ([k, chi]) => TIPI[k].peso + Math.min(chi.length, 5) * 2;
function avviso([k, chi], t, { cura, tuono }) {
  const x = TIPI[k], rng = new Rng(`richiamo:${k}:${t}`), parla = rng.pick(chi), altri = chi.filter((c) => c !== parla).slice(0, 11), tutti = [parla, ...altri];
  // Con la dispensa vuota il tasto porta all'orto: promettere un pranzo che non c'è sarebbe un dispetto.
  const vuota = k === 'fame' && !Object.keys(cura.dispensa).length;
  return {
    id: `${k}-${t}`, at: t + (k === 'paura' ? 0 : rng.int(14) * MIN), ...(tuono && k === 'paura' && { fino: tuono.fino }), tipo: k, chi: tutti.map((c) => c.id),
    titolo: `${nomi(tutti.map((c) => c.name))} ${altri.length ? x.tanti : x.uno}`,
    testo: `${say(parla, x.frase, { random: () => rng.float() })}${k === 'paura' && tuono?.vero ? '. Il temporale è quello vero, fuori' : ''}${vuota ? '. La dispensa però è vuota' : ''}`,
    umore: x.umore, azioni: vuota ? [['apri', 'Vai all\'orto']] : x.azioni,
  };
}
/** Quando l'orto è tutto maturo, e cosa c'è. */
function orto(cura) {
  const piante = cura.orto.filter(Boolean); if (!piante.length) return null;
  return { at: Math.max(...piante.map(pronta)), cosa: [...new Set(piante.map((p) => CIBI[p.seme].tanti))].join(', ') };
}

/** Il piatto migliore che c'è in dispensa per lui: quello che adora se si sa già, mai quello che non gli piace se c'è altro. */
export function piatto(c, dispensa) {
  const voto = (k) => (c.assaggi?.[k] ?? 0) * 100 + Math.min(50, dispensa[k]);
  return Object.keys(dispensa).filter((k) => dispensa[k] > 0).sort((a, b) => voto(b) - voto(a))[0] ?? null;
}
/** Come si presenta un gruppo dopo una cura: "Timo è contento", "Timo e Rosa sono contenti". */
export const contenti = (chi) => `${nomi(chi.map((c) => c.name))} ${chi.length > 1 ? `sono content${chi.every((c) => sexOf(c.genome).sex === 'femmina') ? 'e' : 'i'}` : `è content${sexOf(chi[0].genome).sex === 'femmina' ? 'a' : 'o'}`}`;
