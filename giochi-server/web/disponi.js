// Sistemare il giardino: gli oggetti comprati si trascinano dove si vuole. Si comincia dal Mercatino oppure tenendo premuto
// un oggetto nel prato. Le regole (dove si può) stanno in comune/cura.js, le misure del mondo in mondo.js.
import { ARREDI, dovArredo } from '/comune/cura.js';
import { piede } from '/mondo.js';

const $ = (id) => document.getElementById(id), LUNGA = 550, BORDO = 56;
let ui = null, tiene = null;
const cura = () => ui.state().cura, vola = (k) => ARREDI[k].y < -0.5;
const x100 = (x) => x * 86 + 7, limita = (v, a, b) => Math.min(b, Math.max(a, v));
export const attivo = () => document.body.classList.contains('sistema');

/** Lo stile di un oggetto in quel punto: più è avanti, più è grande. In cielo si sale e si scende poco. */
export function stileArredo(k, [x, y]) {
  return `left:${x100(x)}%;top:${vola(k) ? `${34 + (y + 1.05) * 40}%` : `calc(var(--su) + (var(--giu) - var(--su)) * ${y})`};z-index:${Math.round(Math.max(0, y) * 100)};--w:${ARREDI[k].largo * (0.72 + Math.max(0, y) * 0.28)}`;
}
const chiave = (el) => el.dataset.cosa;
/** Dal punto dello schermo in cui poggia al posto nel giardino. */
function posto(k, px, py) {
  const m = $('mondo').getBoundingClientRect(), alta = m.height, x = ((px - m.left) / m.width * 100 - 7) / 86, y = py - m.top;
  return [limita(x, 0, 1), vola(k) ? limita((y / alta * 100 - 34) / 40 - 1.05, -1.5, -0.9) : limita((y - piede(0)) / (piede(1) - piede(0)), 0, 1)];
}
async function salva(k, p) {
  try { await ui.api('/api/cura', { k: 'sposta', cosa: k, ...(p && { x: p[0], y: p[1] }) }); } catch (e) { ui.notice(e.message); ui.ridisegna(true); }
}

export function comincia(k = null) {
  if (!Object.values(cura()?.arredi ?? {}).some(Boolean)) return ui.notice('Prima metti un oggetto nel giardino: li vende la lumaca, al Mercatino');
  ui.libera(); document.body.classList.add('sistema'); $('disponi').hidden = false; $('disponi').querySelector('p').textContent = 'Trascina gli oggetti dove vuoi'; for (const el of $('arredi').children) el.classList.remove('scelto'); $('arredi').removeAttribute('aria-hidden'); veste();
  if (k) scegli(k);
}
export function finisci() {
  if (!attivo()) return false;
  molla(); document.body.classList.remove('sistema'); $('disponi').hidden = true; $('arredi').setAttribute('aria-hidden', 'true'); veste(); return true;
}
/** Con la tastiera si sceglie con Tab e si sposta con le frecce. */
export function veste() {
  for (const el of $('arredi').children) if (attivo()) { el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${ARREDI[chiave(el)].nome}: spostalo con le frecce`); } else for (const a of ['tabindex', 'role', 'aria-label']) el.removeAttribute(a);
}
function scegli(k) { for (const el of $('arredi').children) el.classList.toggle('scelto', chiave(el) === k); $('disponi').querySelector('p').textContent = `${ARREDI[k].nome}: trascina dove vuoi`; }
const metti = (el, k, p) => { el.style.cssText = stileArredo(k, p); };
function molla() { if (!tiene) return null; const t = tiene; tiene = null; cancelAnimationFrame(t.giro); t.el.classList.remove('preso'); return t; }
/** Mentre si trascina il giardino non si ridisegna sotto le dita. */
export const occupato = () => Boolean(tiene);

export function setupDisponi(hooks) {
  ui = hooks; const box = $('arredi'), v = $('vista');
  box.addEventListener('pointerdown', (e) => {
    const el = attivo() && !tiene && e.target.closest('[data-cosa]'); if (!el || e.button) return;
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); const k = chiave(el), r = el.getBoundingClientRect(); scegli(k); el.classList.add('preso');
    tiene = { el, k, id: e.pointerId, dx: r.left + r.width / 2 - e.clientX, dy: r.bottom - e.clientY, px: e.clientX, py: e.clientY, p: dovArredo(cura(), k), mosso: false };
    // Vicino al bordo il mondo scorre, così un oggetto può attraversarlo tutto.
    const scorri = () => { if (!tiene) return; const t = tiene, dove = t.px < BORDO ? t.px - BORDO : t.px > innerWidth - BORDO ? t.px - innerWidth + BORDO : 0; if (dove && t.mosso) { v.scrollLeft += dove * 0.22; segui(); } t.giro = requestAnimationFrame(scorri); };
    tiene.giro = requestAnimationFrame(scorri);
  });
  const segui = () => { tiene.p = posto(tiene.k, tiene.px + tiene.dx, tiene.py + tiene.dy); metti(tiene.el, tiene.k, tiene.p); };
  box.addEventListener('pointermove', (e) => { if (e.pointerId !== tiene?.id) return; if (!tiene.mosso && Math.hypot(e.clientX - tiene.px, e.clientY - tiene.py) < 5) return; tiene.mosso = true; tiene.px = e.clientX; tiene.py = e.clientY; segui(); });
  for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, (e) => { if (e.pointerId !== tiene?.id) return; const t = molla(); if (t.mosso) salva(t.k, t.p); });
  let attesa = null;
  box.addEventListener('keydown', (e) => {
    const el = attivo() && e.target.closest('[data-cosa]'), d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key]; if (!el || !d) return;
    e.preventDefault(); e.stopPropagation(); const k = chiave(el), [su, giu] = vola(k) ? [-1.5, -0.9] : [0, 1], [x, y] = el.posto ?? dovArredo(cura(), k);
    el.posto = [limita(x + d[0], 0, 1), limita(y + d[1], su, giu)]; scegli(k); metti(el, k, el.posto); clearTimeout(attesa); attesa = setTimeout(() => salva(k, el.posto), 400);
  });
  // Un dito fermo su un oggetto: si comincia da quello.
  let lunga = null, da = null; const via = () => { clearTimeout(lunga); lunga = null; };
  v.addEventListener('pointerdown', (e) => {
    via(); if (attivo() || e.button || e.target.closest('.vivo,button')) return; da = [e.clientX, e.clientY];
    const sotto = [...box.children].filter((el) => { const r = el.getBoundingClientRect(); return da[0] > r.left && da[0] < r.right && da[1] > r.top && da[1] < r.bottom; }).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
    if (sotto) lunga = setTimeout(() => { navigator.vibrate?.(20); comincia(chiave(sotto)); }, LUNGA);
  });
  v.addEventListener('pointermove', (e) => { if (lunga && Math.hypot(e.clientX - da[0], e.clientY - da[1]) > 8) via(); });
  for (const k of ['pointerup', 'pointercancel', 'scroll']) v.addEventListener(k, via);
  $('disponi').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; if ('fine' in b.dataset) return finisci();
    b.disabled = true; for (const k of Object.keys(cura().posti ?? {})) await salva(k, null); b.disabled = false; ui.notice('Tutto al suo posto di partenza');
  });
}
