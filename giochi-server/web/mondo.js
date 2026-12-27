// Il mondo del giardino: è più largo dello schermo e si scorre con il dito, la rotella, il mouse o le frecce.
// Qui stanno le misure, lo scorrimento, gli strati lontani che si muovono più piano e la vista che scende
// quando si apre qualcosa in basso. Chi ci abita e che cosa fa sta in giardino.js.
import { PASSI, ciuffo, cielo, paesaggio, stagione } from '/paesaggio.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)');
const CASA = 0.693, STAGNO = 0.9;
const m = { w: 0, h: 0, larga: 0, terra: 0.6, sotto: 0, n: 0 };
let ui = null, arrivo = null, fermo = null;

export const stretto = () => innerWidth <= 700;
/** Quanto è grande un Germoglio in primo piano. */
export const lato = () => Math.max(120, Math.min(innerWidth * 0.4, m.h * 0.34, 300));
const limita = (x) => Math.max(0, Math.min(x, m.larga - m.w));
/** Le misure di adesso. La tastiera che si apre rimpicciolisce lo schermo, non il giardino. */
function misura() {
  const w = innerWidth, scrive = document.activeElement?.matches?.('input,textarea,select'), prima = { ...m };
  m.h = w === m.w && scrive ? Math.max(m.h, innerHeight) : innerHeight; m.w = w; m.terra = m.h > w * 1.15 ? 0.54 : 0.6; m.sotto = Math.round(m.h * 0.36);
  const voluta = Math.max(w * (stretto() ? 2.6 : 1.8), m.n * lato() * 1.1), passo = w * 0.4;
  m.larga = Math.min(Math.ceil(voluta / passo) * passo, w * 9);
  if (prima.w === m.w && prima.h === m.h && prima.larga === m.larga) return false;
  // Schermo girato: il quadro di prima sarebbe tagliato. Sparisce subito e torna quando è pronto quello nuovo; per pochi punti di differenza non serve.
  if (prima.w && (prima.w !== m.w || Math.abs(prima.h - m.h) > m.h * 0.12)) document.body.classList.remove('dipinta');
  // Se il mondo si allarga, lo sguardo resta dov'era.
  const meta = prima.larga ? ($('vista').scrollLeft + prima.w / 2) / prima.larga : null, s = $('scena').style;
  s.height = `${m.h}px`; $('mondo').style.width = `${m.larga}px`;
  $('mondo').style.setProperty('--su', `${piede(0)}px`); $('mondo').style.setProperty('--giu', `${piede(1)}px`); $('mondo').style.setProperty('--casa', `${m.h * (m.terra + 0.035)}px`);
  for (const c of $('fondali').children) c.style.setProperty('--corsa', `${-(m.larga - w) * PASSI[c.dataset.strato]}px`);
  if (meta !== null) $('vista').scrollLeft = limita(meta * m.larga - w / 2);
  return true;
}
/** Dove poggiano i piedi: 0 in fondo al prato, 1 davanti. */
export function piede(y) {
  const su = m.h * (m.terra + 0.075 * (1 - m.terra) / 0.4), giu = Math.min(m.h * 0.92, m.h - (stretto() ? 112 : 0));
  return su + y * (giu - su);
}
export const largo = () => m.larga;
/** Un punto dello schermo (da 0 a 1), detto nelle misure del mondo. */
export const sullaVista = (x, side) => (arrivo ?? $('vista').scrollLeft) + x * Math.max(0, m.w - side);
/** Porta lo sguardo con x al centro. Restituisce dove comincia la vista quando arriva. */
export function guarda(x, subito = false) {
  const s = limita(x - m.w / 2); arrivo = s; $('vista').scrollTo({ left: s, behavior: subito || calm.matches ? 'instant' : 'smooth' });
  clearTimeout(fermo); fermo = setTimeout(() => { arrivo = null; }, 1200); return s;
}
/** Quanto la vista deve scendere perché un piede a quell'altezza si veda sopra ciò che copre lo schermo. Il resto lo fa chi cammina. */
export function abbassa(foot, voluto) {
  const serve = Math.max(0, foot + innerHeight - m.h - voluto), alza = Math.min(m.sotto, serve);
  $('scena').style.transform = alza ? `translateY(${-alza}px)` : ''; return serve - alza;
}

// ---------- il quadro ----------
let dipinto = '', attesa = null, ciuffi = '';
/** Se il motore sa legare un movimento allo scorrimento, gli strati lontani li muove lui insieme al prato. Da qui arriverebbero un attimo dopo, e tremerebbero. */
const legati = !calm.matches && CSS.supports('animation-timeline:--vista') && CSS.supports('timeline-scope:--vista');
const come = () => ({ ...ui.tempo(), vista: m.w, larga: m.larga, alta: m.h, terra: m.terra, sotto: m.sotto, casa: CASA, stagno: STAGNO, data: new Date() });
function strati() { const x = $('vista').scrollLeft; if (!legati) for (const c of $('fondali').children) c.style.transform = `translate3d(${-x * PASSI[c.dataset.strato]}px,0,0)`; const l = $('dove').lastElementChild; if (l) { l.style.width = `${(m.w / m.larga) * 100}%`; l.style.transform = `translateX(${(x / m.w) * 100}%)`; } }
/** Ridipinge solo se è cambiato qualcosa: ora, tempo, stagione o misure. */
export function aggiorna(quanti = m.n) {
  m.n = quanti; if (!innerWidth || !innerHeight) return false; // la pagina non ha ancora una misura: ci pensa il resize che arriva subito dopo
  const nuove = misura(), k = come(), key = [k.ora, k.tempo, k.afa, m.w, m.h, m.larga, stagione(k.data), k.data.toDateString()].join();
  if (key !== dipinto) {
    const primo = !dipinto; dipinto = key; cielo($('cielo'), k); clearTimeout(attesa);
    attesa = setTimeout(async () => {
      const tele = Object.fromEntries([...$('fondali').children].map((c) => [c.dataset.strato, c])); tele.prato = $('terra');
      if (await paesaggio(tele, k)) { erba(k); strati(); document.body.classList.add('dipinta'); }
    }, primo ? 0 : 160);
  }
  strati(); return nuove;
}
/** Ciuffi d'erba alta sparsi tra i Germogli: chi ci passa dietro si nasconde un po'. */
function erba(k) {
  const key = [k.ora, k.tempo, k.afa, m.larga, m.h].join(); if (key === ciuffi) return; ciuffi = key;
  const box = $('ciuffi'), n = Math.round(m.larga / (stretto() ? 120 : 190)), base = lato() * 0.36; box.replaceChildren();
  for (let i = 0; i < n; i++) {
    const x = (0.07 + i * 0.6180339) % 1, y = i % 3 === 0 ? 1.06 : (0.12 + i * 0.37) % 1; if (Math.abs(x - CASA - 0.01) < 0.05) continue;
    const w = Math.round(base * (0.55 + y * 0.5)), c = ciuffo(k, i, w); c.style.cssText = `left:${x * 100}%;top:${piede(y) + 6}px;width:${w}px;z-index:${Math.round(y * 100)}`; box.append(c);
  }
}

// ---------- la striscia: dove sono tutti ----------
/** punti: [{ x, scelto }], con x da 0 a 1. */
export function segnaposto(punti) {
  $('dove').innerHTML = `${punti.map((p) => `<i${p.scelto ? ' class="scelto"' : ''} style="left:${(p.x * 100).toFixed(1)}%"></i>`).join('')}<b></b>`; strati();
}

/** hooks: { tempo() -> { ora, tempo, afa }, mosso() quando ci si ferma, misure() quando cambiano le misure } */
export function setupMondo(hooks) {
  ui = hooks; const v = $('vista'); $('scena').classList.toggle('legata', legati); let quieto = null, giro = 0;
  v.addEventListener('scroll', () => { if (!giro) giro = requestAnimationFrame(() => { giro = 0; strati(); }); clearTimeout(quieto); quieto = setTimeout(() => { arrivo = null; ui.mosso(); }, 180); }, { passive: true });
  // La rotella normale va in verticale: qui il mondo è in orizzontale.
  v.addEventListener('wheel', (e) => { if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); guarda((arrivo ?? v.scrollLeft) + e.deltaY * (e.deltaMode ? 32 : 1.4) + m.w / 2); }, { passive: false });
  // Con il mouse si trascina; il dito lo sa già fare da solo.
  let presa = null, tirato = false;
  v.addEventListener('pointerdown', (e) => { tirato = false; if (e.pointerType === 'mouse' && e.button === 0) presa = { x: e.clientX, s: v.scrollLeft }; });
  addEventListener('pointermove', (e) => { if (!presa) return; const d = e.clientX - presa.x; if (!tirato && Math.abs(d) < 6) return; tirato = true; arrivo = null; v.classList.add('tirata'); v.scrollLeft = presa.s - d; });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { presa = null; v.classList.remove('tirata'); });
  v.addEventListener('click', (e) => { if (tirato) { e.stopPropagation(); e.preventDefault(); tirato = false; } }, true);
  v.addEventListener('dragstart', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest?.('input,textarea,select,dialog') || document.querySelector('dialog[open]')) return; e.preventDefault(); guarda((arrivo ?? v.scrollLeft) + m.w / 2 + (e.key === 'ArrowLeft' ? -1 : 1) * m.w * 0.6); });
  const salta = (e, subito) => { const r = $('dove').getBoundingClientRect(); guarda(((e.clientX - r.left) / r.width) * m.larga, subito); };
  $('dove').addEventListener('pointerdown', (e) => { $('dove').setPointerCapture(e.pointerId); salta(e); });
  $('dove').addEventListener('pointermove', (e) => { if ($('dove').hasPointerCapture(e.pointerId) && e.buttons) salta(e, true); });
  let cambia = null; addEventListener('resize', () => { clearTimeout(cambia); if (aggiorna()) ui.misure(); cambia = setTimeout(() => { aggiorna(); ui.misure(); }, 250); });
  aggiorna();
}
