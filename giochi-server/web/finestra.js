// La finestra morbida: quando un Germoglio passa dietro un oggetto o un addobbo, lì l'oggetto si vela e lui si vede.
// Il resto dell'oggetto resta pieno. Si guarda dieci volte al secondo e si ridisegna solo l'oggetto che copre qualcuno, solo se qualcosa si è mosso.
const $ = (id) => document.getElementById(id), OGNI = 100, VELO = 0.8, PIU = 3;
const buchi = new Map(); // oggetto -> Map(germoglio -> { x, y, rx, ry, k })
let oggetti = [], primo = null, conta = 0;

/** Gli oggetti nelle misure del mondo. Poggiano sul punto in basso al centro (translate -50% -100%). */
function rileggi() {
  oggetti = [...$('arredi').children, ...$('feste').children].filter((el) => el.offsetWidth && Number(el.style.zIndex) > 0).map((el) => { const w = el.offsetWidth, h = el.offsetHeight; return { el, z: Number(el.style.zIndex), x: el.offsetLeft - w / 2, y: el.offsetTop - h, w, h }; });
}
/** Quanta parte di un riquadro sta sotto gli oggetti più avanti di z, da 0 a 1. */
const parte = (o, x, y, w, h) => Math.max(0, Math.min(x + w, o.x + o.w) - Math.max(x, o.x)) * Math.max(0, Math.min(y + h, o.y + o.h) - Math.max(y, o.y)) / (w * h);
export const coperto = (x, y, w, h, z) => (oggetti.length || rileggi(), oggetti).reduce((n, o) => (o.z > z ? Math.max(n, parte(o, x, y, w, h)) : n), 0);

function vela(el, m) {
  const via = [...m.values()].filter((b) => b.k > 0).sort((a, b) => b.k - a.k).slice(0, PIU), s = el.style;
  if (!via.length) { for (const k of ['maskImage', 'maskClip', 'maskComposite']) s[k] = ''; buchi.delete(el); return; }
  s.maskImage = via.map((b) => `radial-gradient(ellipse ${b.rx.toFixed(0)}px ${b.ry.toFixed(0)}px at ${b.x.toFixed(0)}px ${b.y.toFixed(0)}px,rgb(0 0 0/${(1 - VELO * b.k).toFixed(2)}) 55%,#000 100%)`).join();
  s.maskClip = 'no-clip'; s.maskComposite = 'intersect';
}
function guarda(vivi, subito) {
  const testa = $('arredi').firstChild ?? $('feste').firstChild; if (testa !== primo || conta++ % 10 === 0) { primo = testa; rileggi(); }
  for (const el of buchi.keys()) if (!el.isConnected) buchi.delete(el);
  const mondo = $('mondo').getBoundingClientRect(), sopra = new Map();
  if (oggetti.length && !document.body.classList.contains('sistema')) for (const v of vivi) {
    if (v.classList.contains('lontano')) continue;
    const z = Number(v.style.zIndex), r = v.getBoundingClientRect(), x = r.left - mondo.left, y = r.top - mondo.top;
    // Conta il corpo, non il bordo vuoto del riquadro: uno sfioramento non apre niente.
    for (const o of oggetti) if (o.z > z && parte(o, x + r.width * 0.22, y + r.height * 0.12, r.width * 0.56, r.height * 0.76) > 0.1) { if (!sopra.has(o.el)) sopra.set(o.el, new Map()); sopra.get(o.el).set(v, { x: x + r.width / 2 - o.x, y: y + r.height * 0.52 - o.y, rx: r.width * 0.62, ry: r.height * 0.66 }); }
  }
  for (const el of new Set([...buchi.keys(), ...sopra.keys()])) {
    const m = buchi.get(el) ?? new Map(), ora = sopra.get(el); buchi.set(el, m); let cambia = false;
    for (const v of new Set([...m.keys(), ...(ora?.keys() ?? [])])) {
      const b = m.get(v) ?? { x: -1e4, y: 0, k: 0 }, n = ora?.get(v), k = Math.max(0, Math.min(1, subito ? Number(Boolean(n)) : b.k + (n ? 0.34 : -0.25)));
      if (k !== b.k || (n && Math.hypot(n.x - b.x, n.y - b.y) > 2)) { cambia = true; Object.assign(b, n, { k }); }
      if (k) m.set(v, b); else m.delete(v);
    }
    if (cambia) vela(el, m);
  }
}
/** vivi() dà gli elementi dei Germogli. */
export function setupFinestra(vivi) {
  const calma = matchMedia('(prefers-reduced-motion:reduce)');
  setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]')) guarda(vivi(), calma.matches); }, OGNI);
}
