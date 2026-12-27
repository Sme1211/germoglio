// Dal disegno di un Germoglio a un pezzo da stampare in 3D: medaglia a colori, statuina in due metà, piedistallo.
// Entra un'immagine di punti colorati, esce un file 3MF. Funzioni pure: niente browser e niente librerie.
// La griglia è fatta di celle; ogni solido nasce già chiuso, perché tutte le facce usano gli stessi vertici.

const dist = (a, b) => { const r = (a[0] + b[0]) / 2, x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt((2 + r / 256) * x * x + 4 * y * y + (2 + (255 - r) / 256) * z * z); };
const near = (p, colors) => { let best = 0, d = Infinity; colors.forEach((c, i) => { const n = dist(p, c); if (n < d) { d = n; best = i; } }); return best; };
export const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
export const scuro = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

// ---------- colori ----------
/** I pochi filamenti che raccontano meglio il disegno: il più usato, poi ogni volta quello che manca di più. */
export function tavolozza(rgba, max = 4) {
  const count = new Map();
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] > 200) { const k = (rgba[i] >> 3) << 10 | (rgba[i + 1] >> 3) << 5 | rgba[i + 2] >> 3; const c = count.get(k) ?? [0, 0, 0, 0]; c[0] += rgba[i]; c[1] += rgba[i + 1]; c[2] += rgba[i + 2]; c[3]++; count.set(k, c); }
  const total = [...count.values()].reduce((n, c) => n + c[3], 0);
  // Le sfumature dei bordi sono tante ma rare: non contano.
  const list = [...count.values()].filter((c) => c[3] > total * 0.0015).map((c) => ({ c: [c[0] / c[3], c[1] / c[3], c[2] / c[3]], w: Math.sqrt(c[3]) })).sort((a, b) => b.w - a.w);
  if (!list.length) return [[120, 200, 140]];
  // Occhi e bocca sono piccoli, ma senza il loro scuro il viso sparisce: quello c'è sempre.
  const ink = list.find((x) => scuro(x.c) < 62 && dist(x.c, list[0].c) > 120), fisso = ink && max > 1 ? 1 : 0;
  let out = fisso ? [list[0].c, ink.c] : [list[0].c];
  while (out.length < Math.min(max, list.length)) out.push(list.reduce((a, b) => (Math.min(...out.map((c) => dist(b.c, c))) ** 1.5 * b.w > Math.min(...out.map((c) => dist(a.c, c))) ** 1.5 * a.w ? b : a)).c);
  for (let turn = 0; turn < 8; turn++) {
    const sum = out.map(() => [0, 0, 0, 0]);
    for (const { c, w } of list) { const s = sum[near(c, out)]; s[0] += c[0] * w; s[1] += c[1] * w; s[2] += c[2] * w; s[3] += w; }
    out = sum.map((s, i) => (fisso && i === 1 ? ink.c : s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : out[i]));
  }
  // Un filamento vero è un colore pieno, non una media: si prende il più usato vicino a ogni centro.
  return out.map((c, i) => { if (fisso && i === 1) return c; let best = c, score = 0; for (const x of list) { const s = x.w / (18 + dist(x.c, c)); if (near(x.c, out) === near(c, out) && s > score) { score = s; best = x.c; } } return best; });
}

// ---------- celle ----------
/** L'immagine, "fitto" punti per cella, diventa una griglia con l'indice del colore; -1 dove non c'è niente. margine in celle. */
export function celle(rgba, width, height, fitto, colors, margine = 0) {
  const cols = Math.floor(width / fitto), rows = Math.floor(height / fitto), w = cols + margine * 2, h = rows + margine * 2, g = new Int8Array(w * h).fill(-1), votes = new Uint16Array(colors.length);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    votes.fill(0); let full = 0;
    for (let j = 0; j < fitto; j++) for (let i = 0; i < fitto; i++) { const p = ((y * fitto + j) * width + x * fitto + i) * 4; if (rgba[p + 3] > 127) { full++; votes[near([rgba[p], rgba[p + 1], rgba[p + 2]], colors)]++; } }
    if (full * 2 >= fitto * fitto) g[(y + margine) * w + x + margine] = votes.indexOf(Math.max(...votes));
  }
  return { w, h, g };
}
const SIDES = (w) => [1, -1, w, -w];
function isole({ w, h, g }) {
  const seen = new Uint8Array(w * h), out = [];
  for (let s = 0; s < g.length; s++) {
    if (seen[s]) continue;
    const cells = [s]; seen[s] = 1;
    for (let q = 0; q < cells.length; q++) { const i = cells[q], x = i % w; for (const d of SIDES(w)) { const n = i + d; if (n < 0 || n >= g.length || (d === 1 && x === w - 1) || (d === -1 && x === 0) || seen[n] || g[n] !== g[s]) continue; seen[n] = 1; cells.push(n); } }
    out.push({ k: g[s], cells });
  }
  return out;
}
/** Via le briciole che un ugello non può fare, e via le celle che si toccano solo di spigolo. */
export function pulisci(grid, minime = 8) {
  const { w, h, g } = grid;
  for (let turn = 0; turn < 3; turn++) {
    let changed = false;
    for (const { k, cells } of isole(grid)) {
      if (cells.length >= minime || (k < 0 && cells.length >= minime * 3)) continue;
      const votes = new Map(); for (const i of cells) for (const d of SIDES(w)) { const n = g[i + d]; if (n !== undefined && n !== k) votes.set(n, (votes.get(n) ?? 0) + 1); }
      const to = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0]; if (to === undefined) continue; for (const i of cells) g[i] = to; changed = true;
    }
    if (!changed) break;
  }
  for (let turn = 0, again = true; again && turn < 20; turn++) {
    again = false;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x, a = g[i], b = g[i + 1], c = g[i + w], d = g[i + w + 1];
      if (a === d && a !== b && a !== c && (a >= 0 || b === c)) { if (a >= 0) g[i + 1] = a; else g[i] = b; again = true; } else if (b === c && b !== a && b !== d && (b >= 0 || a === d)) { if (b >= 0) g[i] = b; else g[i + 1] = a; again = true; }
    }
  }
  return grid;
}
/** Quanto è lontana ogni cella piena dal vuoto, e ogni cella vuota dal pieno (in celle). */
function lontano(w, h, inside) {
  const INF = 1e6, one = (v, x, y) => { const dx = new Float32Array(w * h).fill(INF); for (let i = 0; i < v.length; i++) if (v[i]) dx[i] = 0; const D = Math.SQRT2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = j * w + i; if (i) dx[p] = Math.min(dx[p], dx[p - 1] + 1); if (j) { dx[p] = Math.min(dx[p], dx[p - w] + 1, i ? dx[p - w - 1] + D : INF, i < w - 1 ? dx[p - w + 1] + D : INF); } } for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const p = j * w + i; if (i < w - 1) dx[p] = Math.min(dx[p], dx[p + 1] + 1); if (j < h - 1) dx[p] = Math.min(dx[p], dx[p + w] + 1, i < w - 1 ? dx[p + w + 1] + D : INF, i ? dx[p + w - 1] + D : INF); } return dx; };
  return one(inside);
}
/** Allarga la sagoma: un bordo che la rende robusta. */
export function allarga(grid, r, k = 0) { const d = lontano(grid.w, grid.h, grid.g.map((v) => (v >= 0 ? 1 : 0))), out = { w: grid.w, h: grid.h, g: new Int8Array(grid.g.length).fill(-1) }; for (let i = 0; i < d.length; i++) if (d[i] <= r) out.g[i] = k; return pulisci(out, 30); }
/** Colora anche il bordo aggiunto, con il colore più vicino. */
function riempi(grid, mask) {
  const { w, g } = grid, out = new Int8Array(g); let edge = []; for (let i = 0; i < g.length; i++) { if (mask.g[i] < 0) out[i] = -1; else if (out[i] >= 0) edge.push(i); }
  while (edge.length) { const next = []; for (const i of edge) for (const d of SIDES(w)) { const n = i + d; if (mask.g[n] >= 0 && out[n] < 0) { out[n] = out[i]; next.push(n); } } edge = next; }
  for (let i = 0; i < out.length; i++) if (mask.g[i] >= 0 && out[i] < 0) out[i] = 0;
  return pulisci({ w, h: grid.h, g: out }, 8);
}

// ---------- dalla griglia ai solidi ----------
/** I vertici dei confini scivolano verso la media dei vicini: via i gradini, senza mai superare mezza cella. */
function liscia({ w, h, g }) {
  const W = w + 1, n = W * (h + 1), ax = new Int32Array(n).fill(-1), bx = new Int32Array(n).fill(-1), deg = new Uint8Array(n), link = (p, q) => { if (deg[p] === 0) ax[p] = q; else if (deg[p] === 1) bx[p] = q; deg[p]++; };
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : g[y * w + x]);
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { const p = y * W + x; if (x < w && at(x, y - 1) !== at(x, y)) { link(p, p + 1); link(p + 1, p); } if (y < h && at(x - 1, y) !== at(x, y)) { link(p, p + W); link(p + W, p); } }
  let px = new Float32Array(n), py = new Float32Array(n); for (let p = 0; p < n; p++) { px[p] = p % W; py[p] = Math.floor(p / W); }
  for (let turn = 0; turn < 10; turn++) {
    const nx = px.slice(), ny = py.slice();
    for (let p = 0; p < n; p++) if (deg[p] === 2) { const x0 = p % W, y0 = Math.floor(p / W), c = (v, m) => Math.min(m + 0.45, Math.max(m - 0.45, v)); nx[p] = c((px[p] + (px[ax[p]] + px[bx[p]]) / 2) / 2, x0); ny[p] = c((py[p] + (py[ax[p]] + py[bx[p]]) / 2) / 2, y0); }
    px = nx; py = ny;
  }
  return { px, py };
}
/**
 * Un solido dalle celle con in(i) vero. top(v, i): altezza al vertice v della cella i; sotto(i): livello di partenza della cella.
 * livelli: quando il fondo ha una buca, tutte le altezze fisse che esistono. Restituisce { punti, facce } in millimetri.
 */
function solido({ w, h }, smooth, mm, dentro, top, sotto = () => 0) {
  const W = w + 1, punti = [], facce = [], ids = new Map();
  const vertex = (v, z) => { const key = `${v}|${z.toFixed(4)}`; let id = ids.get(key); if (id === undefined) { id = punti.length / 3; ids.set(key, id); punti.push(smooth.px[v] * mm, (h - smooth.py[v]) * mm, z); } return id; };
  const face = (a, b, c) => { if (a !== b && b !== c && a !== c) facce.push(a, b, c); };
  // Le altezze del fondo che toccano ogni vertice: chi alza una parete lì deve fermarsi in tutte.
  const stops = new Map(); for (let i = 0; i < w * h; i++) if (dentro(i)) { const x = i % w, y = (i - x) / w, z = sotto(i); if (z) for (const v of [y * W + x, y * W + x + 1, (y + 1) * W + x, (y + 1) * W + x + 1]) (stops.get(v) ?? stops.set(v, new Set()).get(v)).add(z); }
  const chain = (v, lo, hi) => [lo, ...[...(stops.get(v) ?? [])].filter((z) => z > lo + 1e-6 && z < hi - 1e-6).sort((a, b) => a - b), hi].map((z) => vertex(v, z));
  /** Una parete tra due vertici, vista da fuori con p a sinistra e q a destra. */
  const wall = (p, q, lo, hiP, hiQ) => { const a = chain(p, lo, hiP), b = chain(q, lo, hiQ); let i = 0, j = 0; while (i < a.length - 1 || j < b.length - 1) { if (j < b.length - 1 && (i === a.length - 1 || j <= i)) { face(a[i], b[j], b[j + 1]); j++; } else { face(a[i], b[j], a[i + 1]); i++; } } };
  for (let i = 0; i < w * h; i++) {
    if (!dentro(i)) continue;
    const x = i % w, y = (i - x) / w, nw = y * W + x, ne = nw + 1, sw = nw + W, se = sw + 1, lo = sotto(i), t = (v) => top(v, i);
    const [a, b, c, d] = [vertex(nw, t(nw)), vertex(ne, t(ne)), vertex(sw, t(sw)), vertex(se, t(se))]; face(c, d, b); face(c, b, a);
    const [e, f, g, k] = [vertex(nw, lo), vertex(ne, lo), vertex(sw, lo), vertex(se, lo)]; face(g, f, k); face(g, e, f);
    const side = (n, out, p, q) => { if (out || !dentro(n)) return wall(p, q, lo, t(p), t(q)); if (sotto(n) > lo) wall(p, q, lo, sotto(n), sotto(n)); const tn = (v) => top(v, n); if (tn(p) < t(p) - 1e-6 && tn(q) < t(q) - 1e-6) wall(p, q, tn(p), t(p), t(q)); };
    side(i + w, y === h - 1, sw, se); side(i - w, y === 0, ne, nw); side(i + 1, x === w - 1, se, ne); side(i - 1, x === 0, nw, sw);
  }
  return { punti, facce };
}

/** Le parti a colori della medaglia: una base di un colore solo e, sopra, un rilievo sottile a colori. */
export function medaglia(grid, colors, { mm = 0.25, bordo = 1.6, base = 2, rilievo = 0.6, anello = true } = {}) {
  const dark = colors.reduce((a, c, i) => (scuro(c) < scuro(colors[a]) ? i : a), 0), plate = allarga(grid, bordo / mm), { w, h, g } = plate;
  if (anello) {
    // L'anello sta sopra il punto più alto vicino al centro, e affonda nella base per tenerla bene.
    let sum = 0, n = 0; for (let i = 0; i < g.length; i++) if (g[i] >= 0) { sum += i % w; n++; }
    const mid = Math.round(sum / n), R = 4.6 / mm, r = 2.1 / mm; let best = -1, bestY = h; for (let x = Math.round(mid - 6 / mm); x <= mid + 6 / mm; x++) for (let y = 0; y < bestY; y++) if (g[y * w + x] >= 0) { bestY = y; best = x; break; }
    const cy = bestY - r - 0.7 / mm;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x + 0.5 - best, y + 0.5 - cy); if (d <= R && g[y * w + x] < 0) g[y * w + x] = 0; if (d <= r) g[y * w + x] = -1; }
    pulisci(plate, 30);
  }
  // Tra base e rilievo le celle sono le stesse: dove l'anello ha bucato la base non deve restare colore sospeso.
  for (let i = 0; i < g.length; i++) if (g[i] < 0) grid.g[i] = -1;
  pulisci(grid);
  const parts = [{ nome: 'Base', colore: colors[dark], ...solido(plate, liscia(plate), mm, (i) => g[i] >= 0, () => base) }], smooth = liscia(grid);
  colors.forEach((c, k) => { if (grid.g.includes(k)) parts.push({ nome: `Rilievo ${k + 1}`, colore: c, ...solido(grid, smooth, mm, (i) => grid.g[i] === k, () => base + rilievo, () => base) }); });
  return parts;
}

/** Gonfia la sagoma come un palloncino: dove è larga viene spessa, dove è sottile resta sottile. In celle, per vertice. */
function gonfia({ w, h, g }, spinta) {
  const u = new Float32Array(w * h);
  for (let turn = 0; turn < 420; turn++) for (let odd = 0; odd < 2; odd++) for (let y = 1; y < h - 1; y++) for (let x = 1 + ((y + odd) % 2); x < w - 1; x += 2) { const i = y * w + x; if (g[i] >= 0) u[i] += 1.93 * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 4) / 4 - u[i]); }
  const W = w + 1, z = new Float32Array(W * (h + 1));
  for (let y = 1; y < h; y++) for (let x = 1; x < w; x++) { const i = y * w + x; z[y * W + x] = Math.sqrt(Math.max(0, (u[i] + u[i - 1] + u[i - w] + u[i - w - 1]) / 4)) * spinta; }
  return z;
}
const specchio = ({ w, h, g }) => { const out = new Int8Array(g.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = g[y * w + w - 1 - x]; return { w, h, g: out }; };
/**
 * La statuina: due metà con il retro piatto, da stampare sdraiate senza supporti e incollare. Dentro ci sono due fori per
 * pezzetti di filamento da 1,75 mm, che le tengono allineate. Con un colore solo, le parti scure del disegno sono incise.
 */
export function statuina(fronte, retro, colors, { mm = 0.25, bordo = 0.5, spinta = 0.8, orlo = 0.8, unico = false } = {}) {
  const mask = allarga(fronte, bordo / mm), { w, h } = mask, W = w + 1, z = gonfia(mask, spinta), dark = colors.reduce((a, c, i) => (scuro(c) < scuro(colors[a]) ? i : a), 0);
  // I fori: il primo dove è più spessa, il secondo abbastanza lontano.
  const pins = [], cell = (i) => { const x = i % w, y = (i - x) / w; return z[y * W + x] * mm; }, holes = new Float32Array(w * h);
  for (let k = 0; k < 2; k++) { let best = -1; for (let i = 0; i < w * h; i++) if (mask.g[i] >= 0 && cell(i) > 3.6 && (best < 0 || cell(i) > cell(best)) && pins.every((p) => Math.hypot(i % w - p % w, (i - i % w - p + p % w) / w) * mm > 9)) best = i; if (best >= 0) pins.push(best); }
  for (const p of pins) { const deep = Math.min(5, Math.floor((cell(p) - 1.6) * 5) / 5), r = 1.05 / mm, px = p % w, py = (p - px) / w; for (let y = Math.floor(py - r); y <= py + r; y++) for (let x = Math.floor(px - r); x <= px + r; x++) if (Math.hypot(x - px, y - py) <= r) holes[y * w + x] = deep; }
  const half = (labels, m, H, Z, nome) => {
    const g = unico ? m : riempi(labels, m), smooth = liscia(g), face = riempi(labels, m);
    const carve = (v) => { if (!unico) return 0; const x = v % W, y = (v - x) / W; if (!x || !y || x >= w || y >= h) return 0; let n = 0; for (const i of [(y - 1) * w + x - 1, (y - 1) * w + x, y * w + x - 1, y * w + x]) if (labels.g[i] === dark && face.g[i] === dark) n++; return n >= 3 ? 0.7 : 0; };
    const height = (v) => { const t = orlo + Z[v] * mm; return Math.max(orlo, t - carve(v)); };
    return (unico ? [0] : colors.map((_, k) => k).filter((k) => g.g.includes(k))).map((k) => ({ nome: unico ? nome : `${nome} ${k + 1}`, colore: unico ? colors.find((_, i) => i !== dark) ?? colors[0] : colors[k], ...solido(g, smooth, mm, (i) => g.g[i] === k, height, (i) => H[i]) }));
  };
  const flip = (a, width) => { const out = a.slice(), rows = a.length / width; for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) out[y * width + x] = a[y * width + width - 1 - x]; return out; };
  return { davanti: half(fronte, mask, holes, z, 'Davanti'), dietro: half(retro, specchio(mask), flip(holes, w), flip(z, W), 'Dietro'), perni: pins.length, piedistallo: piedistallo(mask, z, { mm, orlo, colore: unico ? colors.find((_, i) => i !== dark) ?? colors[0] : colors[dark] }) };
}
/** Un ovale con la fessura della forma dei piedi: la statuina ci entra per quattro millimetri. */
function piedistallo({ w, h, g }, z, { mm, orlo, colore }) {
  let low = 0; for (let i = 0; i < g.length; i++) if (g[i] >= 0) low = Math.floor(i / w);
  const W = w + 1, GIOCO = 0.25, up = Math.round(4 / mm), deep = new Float32Array(w); let x0 = w, x1 = 0, most = 0;
  for (let y = low - up; y <= low; y++) for (let x = 0; x < w; x++) if (g[y * w + x] >= 0) { deep[x] = Math.max(deep[x], orlo + z[y * W + x] * mm + GIOCO); x0 = Math.min(x0, x); x1 = Math.max(x1, x); most = Math.max(most, deep[x]); }
  // Un filo di gioco anche ai lati.
  const slot = Float32Array.from(deep, (v, x) => Math.max(v, deep[x - 1] ?? 0, deep[x + 1] ?? 0)), a = ((x1 - x0) * mm) / 2 + 5, b = Math.max(most + 5, 11), gw = Math.ceil((a * 2) / mm) + 4, gh = Math.ceil((b * 2) / mm) + 4, grid = { w: gw, h: gh, g: new Int8Array(gw * gh).fill(-1) }, floor = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const dx = (x + 0.5 - gw / 2) * mm, dy = (y + 0.5 - gh / 2) * mm, i = y * gw + x; if ((dx / a) ** 2 + (dy / b) ** 2 > 1) continue; grid.g[i] = 0; const sx = Math.round(x + 0.5 - gw / 2 + (x0 + x1) / 2), hole = sx >= 0 && sx < w && slot[sx] > 0 && Math.abs(dy) <= slot[sx]; floor[i] = hole ? 1.6 : 5.6; }
  // La fessura è un gradino: si taglia dritta, senza lisciare, e senza celle che si toccano solo di spigolo.
  for (let again = true, turn = 0; again && turn < 20; turn++) { again = false; for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const i = y * gw + x, q = [floor[i], floor[i + 1], floor[i + gw], floor[i + gw + 1]]; if (q[0] === q[3] && q[1] === q[2] && q[0] !== q[1] && grid.g[i] === 0 && grid.g[i + gw + 1] === 0 && grid.g[i + 1] === 0 && grid.g[i + gw] === 0) { floor[i] = floor[i + 1] = floor[i + gw] = floor[i + gw + 1] = 1.6; again = true; } } }
  pulisci(grid, 30);
  return [{ nome: 'Piedistallo', colore, ...solido(grid, liscia(grid), mm, (i) => grid.g[i] >= 0, (_, i) => floor[i]) }];
}

// ---------- il file ----------
/** Ogni spigolo deve essere percorso una volta per verso: è il controllo che fa anche chi affetta. */
export function chiuso({ facce }) { const seen = new Map(); for (let i = 0; i < facce.length; i += 3) for (let j = 0; j < 3; j++) { const a = facce[i + j], b = facce[i + (j + 1) % 3]; seen.set(a * 4194304 + b, (seen.get(a * 4194304 + b) ?? 0) + 1); } for (const [k, n] of seen) { const b = k % 4194304, a = (k - b) / 4194304; if (n !== 1 || seen.get(b * 4194304 + a) !== 1) return false; } return true; }
/** Il volume in centimetri cubi: positivo se le facce guardano in fuori. */
export function volume({ punti: p, facce: f }) { let v = 0; for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return v / 6000; }
export function misure(parts) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const { punti } of parts) for (let i = 0; i < punti.length; i++) { lo[i % 3] = Math.min(lo[i % 3], punti[i]); hi[i % 3] = Math.max(hi[i % 3], punti[i]); } return { lo, hi, lati: hi.map((v, i) => v - lo[i]) }; }

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function stringi(b) { const s = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function zip(files) {
  const out = [], dir = []; let at = 0; const enc = new TextEncoder();
  const num = (list) => { const b = new Uint8Array(list.reduce((n, [, s]) => n + s, 0)); let i = 0; for (const [v, s] of list) for (let k = 0; k < s; k++) b[i++] = (v / 2 ** (8 * k)) & 255; return b; };
  for (const [name, text] of files) {
    const raw = enc.encode(text), data = await stringi(raw), n = enc.encode(name), sum = crc(raw), common = [[20, 2], [0x800, 2], [8, 2], [0, 2], [0x5A21, 2], [sum, 4], [data.length, 4], [raw.length, 4], [n.length, 2], [0, 2]];
    dir.push(num([[0x02014B50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n); const head = num([[0x04034B50, 4], ...common]); out.push(head, n, data); at += head.length + n.length + data.length;
  }
  const size = dir.reduce((n, b) => n + b.length, 0), all = [...out, ...dir, num([[0x06054B50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])];
  const b = new Uint8Array(all.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of all) { b.set(x, i); i += x.length; } return b;
}
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), mill = (v) => String(Math.round(v * 1000) / 1000);
/**
 * pezzi: elenco di { nome, parti }. Ogni pezzo diventa un oggetto fatto di parti, una per colore: nello slicer si dà a
 * ogni parte il suo filamento. I pezzi stanno in fila sul piatto, distanziati.
 */
export async function tremf(titolo, pezzi) {
  const objects = [], build = [], colors = []; let id = 1, x = 0;
  const material = (c) => { const h = hex(c).toUpperCase(); if (!colors.includes(h)) colors.push(h); return colors.indexOf(h); };
  for (const { nome, parti } of pezzi) {
    const { lo, lati } = misure(parti), refs = [];
    for (const p of parti) {
      const v = [], t = []; for (let i = 0; i < p.punti.length; i += 3) v.push(`<vertex x="${mill(p.punti[i] - lo[0])}" y="${mill(p.punti[i + 1] - lo[1])}" z="${mill(p.punti[i + 2] - lo[2])}"/>`);
      for (let i = 0; i < p.facce.length; i += 3) t.push(`<triangle v1="${p.facce[i]}" v2="${p.facce[i + 1]}" v3="${p.facce[i + 2]}"/>`);
      id++; refs.push(id); objects.push(`<object id="${id}" type="model" name="${xml(p.nome)}" pid="1" pindex="${material(p.colore)}"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`);
    }
    id++; objects.push(`<object id="${id}" type="model" name="${xml(nome)}"><components>${refs.map((r) => `<component objectid="${r}"/>`).join('')}</components></object>`);
    build.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${mill(x)} 0 0"/>`); x += lati[0] + 6;
  }
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
    ['3D/3dmodel.model', `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="it" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${xml(titolo)}</metadata><resources><basematerials id="1">${colors.map((c, i) => `<base name="Filamento ${i + 1}" displaycolor="${c}"/>`).join('')}</basematerials>${objects.join('')}</resources><build>${build.join('')}</build></model>`],
  ]);
}
