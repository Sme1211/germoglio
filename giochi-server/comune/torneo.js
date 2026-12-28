// Il torneo della settimana: tre minigiochi, uguali dal lunedì alla domenica, e sette vicini in classifica.
// I vicini sono inventati, e la pagina lo dice: i loro punti nascono da "sale" e dalla settimana, non da persone vere.
// Ogni partita vale in percentuale di una partita normale, così giochi diversi si sommano. Conta la migliore di ognuno.
import { normale } from './cura.js';
import { GAMES } from './games.js';
import { newGenome } from './genome.js';
import { Rng } from './rng.js';

export const PROVE = 3, TETTO = 200;
export const PREMI = [90, 65, 45], CHI_GIOCA = 25;
export const COPPE = ['oro', 'argento', 'bronzo'];
const RIVALI = ['Baffo', 'Cannella', 'Tuono', 'Ghianda', 'Zenzero', 'Lattuga', 'Pepe', 'Mirtilla', 'Sasso', 'Nuvola', 'Ortica', 'Polenta', 'Fagiolo', 'Rugginosa'];
/** Quanto vale ognuno dei sette, in percentuale per gioco: con tre partite normali si arriva più o meno a metà. */
const FORZA = [142, 121, 104, 90, 74, 58, 38];
const GIORNO = 86_400_000;

const pad = (n) => String(n).padStart(2, '0');
/** Il lunedì di quella settimana a mezzanotte, ora di casa. */
export function lunedi(at) { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); }
export const chiave = (at) => { const d = new Date(lunedi(at)); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const inizio = (k) => { const [a, m, g] = k.split('-').map(Number); return new Date(a, m - 1, g).getTime(); };
export const fine = (k) => { const [a, m, g] = k.split('-').map(Number); return new Date(a, m - 1, g + 7).getTime(); };
/** I giochi che possono uscire: quelli calmi non si fanno di corsa, quelli da polso li ha solo l'orologio. */
const ADATTI = GAMES.filter((g) => !g.calm && !g.wrist).map((g) => g.key);

function pesca(sale, k, prima = []) {
  const r = new Rng(`torneo:${sale}:${k}`), liberi = ADATTI.filter((g) => !prima.includes(g)), out = [];
  while (out.length < PROVE) out.push(...liberi.splice(r.int(liberi.length), 1));
  return out;
}
const intero = (v, max = 1e7) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
export function apriTorneo(raw, sale) {
  const s = raw && typeof raw === 'object' ? raw : {}, giochi = Array.isArray(s.giochi) && s.giochi.length === PROVE && s.giochi.every((g) => ADATTI.includes(g)) ? s.giochi : null, e = s.esito;
  return {
    sale: typeof s.sale === 'string' && /^[0-9a-f]{12}$/.test(s.sale) ? s.sale : sale, settimana: giochi && /^\d{4}-\d\d-\d\d$/.test(s.settimana) ? s.settimana : null, giochi: giochi ?? [],
    punti: Object.fromEntries((giochi ?? []).map((g) => [g, intero(s.punti?.[g], TETTO)]).filter(([, n]) => n)),
    coppe: Object.fromEntries(COPPE.map((k) => [k, intero(s.coppe?.[k])])), giocati: intero(s.giocati),
    esito: e && /^\d{4}-\d\d-\d\d$/.test(e.settimana) && Number.isInteger(e.posto) ? { settimana: e.settimana, posto: e.posto, punti: intero(e.punti), dai: intero(e.dai, 1000), visto: Boolean(e.visto) } : null,
  };
}

/** I sette di questa settimana: ognuno gioca le tre prove in momenti suoi, e la classifica si muove da sola. */
export function rivali(s, now) {
  const r = new Rng(`rivali:${s.sale}:${s.settimana}`), nomi = [...RIVALI], da = inizio(s.settimana), dura = fine(s.settimana) - da;
  return FORZA.map((forza) => {
    const [nome] = nomi.splice(r.int(nomi.length), 1);
    // L'ultimo a giocare lo fa di domenica pomeriggio: fino ad allora si può ancora essere superati.
    const prove = s.giochi.map(() => ({ at: da + r.range(0.04, 0.95) * dura, punti: Math.min(TETTO, Math.max(5, Math.round(forza * r.range(0.8, 1.2)))) }));
    return { nome, genome: newGenome(`rivale:${nome}`), punti: prove.filter((p) => p.at <= now).reduce((t, p) => t + p.punti, 0), prove: prove.filter((p) => p.at <= now).length };
  });
}
export const totale = (s) => Object.values(s.punti).reduce((a, b) => a + b, 0);
/** A pari punti vince chi gioca: i vicini sono gentili. */
const posto = (s, now) => 1 + rivali(s, now).filter((x) => x.punti > totale(s)).length;

/** Chiude la settimana finita e apre quella nuova. Restituisce le gocce vinte. Con l'orologio indietro non succede niente. */
export function gira(s, now) {
  const k = chiave(now); let dai = 0;
  if (s.settimana && k <= s.settimana) return 0;
  if (s.settimana && totale(s)) {
    const p = posto(s, fine(s.settimana)); dai = PREMI[p - 1] ?? CHI_GIOCA;
    s.esito = { settimana: s.settimana, posto: p, punti: totale(s), dai, visto: false }; s.giocati++; if (p <= 3) s.coppe[COPPE[p - 1]]++;
  }
  s.giochi = pesca(s.sale, k, s.giochi); s.settimana = k; s.punti = {};
  return dai;
}
/** Una partita finita: vale se il gioco è di questa settimana. Restituisce { valore, migliore, posto } oppure null. */
export function segna(s, gioco, punti, now) {
  if (!s.giochi.includes(gioco) || chiave(now) !== s.settimana) return null;
  const valore = Math.min(TETTO, Math.round((punti * 100) / normale(gioco))), prima = s.punti[gioco] ?? 0;
  if (valore > prima) s.punti[gioco] = valore;
  return { valore, migliore: valore > prima, posto: posto(s, now) };
}
export const coppe = (s) => COPPE.reduce((t, k) => t + s.coppe[k], 0);
export function vista(s, now) {
  if (!s.settimana) return null;
  return { settimana: s.settimana, fine: fine(s.settimana), giorni: Math.ceil((fine(s.settimana) - now) / GIORNO), giochi: s.giochi.map((k) => ({ k, punti: s.punti[k] ?? 0 })), punti: totale(s), posto: posto(s, now), rivali: rivali(s, now), premi: PREMI, chiGioca: CHI_GIOCA, coppe: s.coppe, giocati: s.giocati, esito: s.esito };
}
