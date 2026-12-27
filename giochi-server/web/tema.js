// Chiaro, scuro, o da solo: chiaro dall'alba al tramonto. Le stagioni non si scelgono, quelle cambiano per conto loro.
import { chiaro } from '/comune/sole.js';
import { casa } from '/casa.js';

const CHIAVE = 'germoglio-tema', VOCI = [['auto', 'Automatico'], ['chiaro', 'Chiaro'], ['scuro', 'Scuro']];
const letto = () => { try { return localStorage.getItem(CHIAVE); } catch { return null; } };
let scelta = VOCI.some(([k]) => k === letto()) ? letto() : 'auto', adesso = null;

/** Il posto scelto per il tempo, se c'è: serve a sapere quando sorge il sole da te. */
export const dove = () => casa.dove?.() ?? null;
/** Mette il tema giusto per questo momento. Si può chiamare ogni minuto: lavora solo quando cambia. */
export function tema() {
  const chiara = scelta === 'chiaro' || (scelta === 'auto' && chiaro(Date.now(), dove())); if (chiara === adesso) return;
  adesso = chiara; document.documentElement.dataset.tema = chiara ? 'chiaro' : 'scuro';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', chiara ? '#eceedd' : '#0a140f'); casa.tema?.(chiara);
}
export function scegliTema(nuova) { scelta = nuova; try { localStorage.setItem(CHIAVE, nuova); } catch { /* vale finché la pagina è aperta */ } tema(); }
export const sezioneTema = () => `<h3>Aspetto</h3><div class="riga scelta" role="group" aria-label="Aspetto">${VOCI.map(([k, nome]) => `<button data-tema="${k}" aria-pressed="${k === scelta}">${nome}</button>`).join('')}</div><p class="nota">Automatico: chiaro dall'alba al tramonto, scuro di notte.</p>`;
tema();
