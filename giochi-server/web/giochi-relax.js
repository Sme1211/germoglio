// Sei giochi per rallentare. Niente fretta e niente cuori; chi medita sceglie quanto, e il record conta i minuti insieme.
// k è la partita (vedi giochi.js); k.sound(nome, livello) accende i suoni del giardino (suoni.js).
import { SUONI } from './suoni.js';

const minutes = (...list) => list.map((m) => ({ key: String(m), name: m === 1 ? '1 minuto' : `${m} minuti`, minutes: m }));
const timed = (game, first, ...list) => Object.assign(game, { choices: minutes(...list), ask: 'Per quanto tempo', first: String(first) });
const NOTES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];

/** Il tempo scelto: un minuto insieme vale un punto, e alla fine si chiude piano. */
function sitting(k, points = true) {
  const total = k.choice.minutes * 60;
  let t = 0;
  return {
    total, now: () => t, left: () => total - t,
    /** Da 1 a 0 negli ultimi secondi: i suoni si spengono. */
    fade: () => Math.min(1, Math.max(0, (total - t) / 12)),
    step(dt) {
      const before = Math.floor(t / 60);
      t = Math.min(total, t + dt);
      if (points && Math.floor(t / 60) !== before) { k.add(1); k.tone(392, 1.6, 0.05); }
      if (t >= total) k.end();
    },
    dots(y, color) { const n = 24, w = Math.min(220, k.W * 0.6); for (let i = 0; i < n; i++) k.disc(k.W / 2 - w / 2 + (i * w) / (n - 1), y, 2.2, color, i / n < t / total ? 0.9 : 0.25); },
  };
}
/** Una frase su più righe, al centro. */
function phrase(k, text, y, size, color) {
  const max = Math.floor((k.W - 48) / (size * 0.56)), rows = [''];
  for (const w of text.split(' ')) {
    if (rows.at(-1) && rows.at(-1).length + w.length + 1 > max) rows.push('');
    rows[rows.length - 1] += (rows.at(-1) ? ' ' : '') + w;
  }
  rows.forEach((r, i) => k.text(r, k.W / 2, y + i * size * 1.35, size, color));
}

// ---------- giardino zen ----------
export function zen(k) {
  const time = sitting(k), GAP = 7, MAX = 5000;
  let sand = null, lines = [], last = null, held = null, push = 0, W = k.W, H = k.H;
  const stones = [[0.27, 0.27, 34, '#7d8790'], [0.72, 0.42, 44, '#6b747d'], [0.33, 0.6, 25, '#8c969f']].map(([x, y, r, color]) => ({ x: x * W, y: y * H, r, color }));
  const moss = () => ({ x: k.W * 0.56, y: k.H - 50, rx: 84, ry: 30 }), board = () => ({ x: 44, y: k.H - 46, r: 27 });
  const free = (x, y) => { const m = moss(); return ((x - m.x) / (m.rx + 8)) ** 2 + ((y - m.y) / (m.ry + 8)) ** 2 > 1 && stones.every((s) => Math.hypot(x - s.x, y - s.y) > s.r + 5); };
  /** Ogni solco è un'ombra con accanto la sua luce. */
  function groove(draw) {
    for (const [color, off] of [['#c9b083', 0], ['#f6ebd0', 1.8]]) { sand.strokeStyle = color; sand.lineWidth = 2.2; sand.lineCap = 'round'; sand.beginPath(); draw(off); sand.stroke(); }
  }
  function rake([x1, y1, x2, y2]) {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    for (let i = -2; i <= 2; i++) {
      const ox = nx * i * GAP, oy = ny * i * GAP;
      if (free(x1 + ox, y1 + oy) && free(x2 + ox, y2 + oy)) groove((o) => { sand.moveTo(x1 + ox + o, y1 + oy + o); sand.lineTo(x2 + ox + o, y2 + oy + o); });
    }
  }
  function smooth() {
    sand = k.layer(); const luce = sand.createLinearGradient(0, 0, k.W, k.H); luce.addColorStop(0, '#eadbb8'); luce.addColorStop(1, '#d5bf95'); sand.fillStyle = luce; sand.fillRect(0, 0, k.W, k.H);
    for (let i = 0; i < 5000; i++) { sand.fillStyle = i % 2 ? 'rgba(120,92,56,.16)' : 'rgba(255,250,232,.34)'; sand.fillRect(Math.random() * k.W, Math.random() * k.H, 1, 1); }
    for (const s of stones) for (let j = 0; j < 4; j++) groove((o) => sand.arc(s.x + o, s.y + o, s.r + 9 + j * GAP, 0, 7));
    lines.forEach(rake);
  }
  smooth();
  return {
    begin() { k.sound('vento', 0.35); k.sound('uccellini', 0.5); },
    resize() {
      const x = k.W / W, y = k.H / H;
      for (const s of stones) { s.x *= x; s.y *= y; }
      lines = lines.map(([a, b, c, d]) => [a * x, b * y, c * x, d * y]); W = k.W; H = k.H; smooth();
    },
    update(dt) { push = Math.max(0, push - dt * 3); k.sound('sabbia', last && push > 0.05 ? Math.round(push * 5) / 5 : 0); time.step(dt); },
    down(p) {
      const b = board();
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 10) { lines = []; smooth(); k.tone(220, 0.8, 0.06); return; }
      held = stones.find((s) => Math.hypot(p.x - s.x, p.y - s.y) < s.r + 6) ?? null;
      last = held ? null : p;
    },
    move(p) {
      if (held) { held.x = Math.min(k.W - held.r, Math.max(held.r, p.x)); held.y = Math.min(k.H - 90 - held.r, Math.max(70 + held.r, p.y)); return; }
      if (!last) return;
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      if (d < 5) return;
      const line = [last.x, last.y, p.x, p.y];
      lines.push(line); if (lines.length > MAX) lines.splice(0, 500);
      rake(line); push = Math.min(1, push + d / 60); last = p;
    },
    up() { if (held) smooth(); held = last = null; },
    draw() {
      k.paste(sand);
      for (const s of stones) {
        const up = held === s ? 5 : 0;
        k.oval(s.x + 4, s.y + 7 + up, s.r * 1.03, s.r * 0.86, 'rgba(92,68,36,.42)'); k.figura(s.r > 40 ? 'sasso1' : s.r > 30 ? 'sasso2' : 'sasso1', s.x, s.y - up, s.r * 2.14);
      }
      const m = moss(), b = board();
      k.figura('muschio', m.x, m.y, m.rx * 2.14);
      k.me(m.x, m.y + 6, 92, 'beato');
      k.disc(b.x, b.y, b.r, '#a9774c'); k.path('M-13 -5H13V3H-13ZM0 3V15', b.x, b.y - 2, { fill: '#e8d6b0', line: '#e8d6b0', width: 4 });
      k.text('Spiana', b.x, b.y - b.r - 7, 14, '#6b4f2c');
      time.dots(k.H - 8, '#6b4f2c');
    },
  };
}
timed(zen, 2, 2, 5, 10);

// ---------- foglie sul fiume ----------
const OPENING = ['Siediti comodo e guarda l\'acqua', 'Lascia che il respiro vada da solo', 'Se arriva un pensiero, tocca: mettilo su una foglia', 'Non serve seguirlo. La foglia va via da sola'];
const ALONG = ['Senti i piedi, appoggiati a terra', 'Lascia scendere le spalle', 'Ascolta l\'acqua per tre respiri', 'Un altro pensiero? Un\'altra foglia', 'Ammorbidisci la fronte e la mascella', 'Non c\'è niente da fare bene', 'Se ti accorgi di esserti distratto, stai già meditando', 'Guarda una foglia finché sparisce', 'Senti l\'aria che entra, e l\'aria che esce', 'Resta qui, con l\'acqua che passa'];
const CLOSING = ['Ancora un respiro lento', 'Quando vuoi, torna qui'];
export function fiume(k) {
  const time = sitting(k), EVERY = 11, middle = [...ALONG].sort(() => Math.random() - 0.5);
  let leaves = [], n = 0;
  /** Le frasi si diradano: all'inizio guidano, poi lasciano spazio. Restituisce la frase e da quanti secondi è lì. */
  function line() {
    const t = time.now(), end = time.left();
    if (end < EVERY * 2) return [CLOSING[end < EVERY ? 1 : 0], EVERY - (end % EVERY)];
    const open = Math.floor(t / EVERY);
    if (open < OPENING.length) return [OPENING[open], t % EVERY];
    const slow = EVERY * 2.4, later = t - OPENING.length * EVERY;
    return [middle[Math.floor(later / slow) % middle.length], later % slow];
  }
  return {
    leaves: () => leaves,
    begin() { k.sound('ruscello', 0.9); k.sound('uccellini', 0.35); },
    update(dt) {
      for (const f of leaves) { f.t += dt; if (f.y < f.to) f.y = Math.min(f.to, f.y + dt * 70); else f.x += dt * (22 + f.speed); }
      leaves = leaves.filter((f) => f.x < k.W + 40);
      if (time.fade() < 1) k.sound('ruscello', 0.9 * time.fade());
      time.step(dt);
    },
    down(p) {
      if (leaves.length > 14) return;
      const to = k.H * k.rand(0.47, 0.62);
      leaves.push({ x: Math.min(p.x, k.W * 0.8), y: Math.min(p.y, to), to, t: 0, speed: k.rand(0, 14), turn: k.rand(-0.5, 0.5), color: n++ % 4 });
      k.tone(NOTES[n % 5], 1.4, 0.05);
    },
    draw(g) {
      k.scene(['#bfd9d2', '#7fae92', '#5d9470'], 0.4);
      k.acqua(k.H * 0.42, k.H * 0.67, k.t * 14, ['#9fc0c4', '#3f7484']);
      for (let i = 0; i < 9; i++) { const y = k.H * (0.44 + i * 0.024), x = ((i * 97 + time.now() * (18 + i * 2)) % (k.W + 160)) - 120; k.stroke([[x, y], [x + 26, y - 2], [x + 56, y], [x + 84, y - 1]], '#8cc3d3', 2.4); }
      for (const f of leaves) {
        const wet = f.y >= f.to, y = f.y + (wet ? Math.sin(f.t * 1.6) * 2 : 0), turn = f.turn + Math.sin(f.t * 0.9) * 0.18;
        if (wet) k.oval(f.x + 2, f.y + 7, 21, 4, 'rgba(14,42,54,.4)');
        k.figura(`autunno${f.color}`, f.x, y, 50, { turn });
      }
      k.erba(k.H * 0.67, 0.12);
      k.me(k.W / 2, k.H * 0.93, Math.min(150, k.H * 0.27), 'beato', { sleep: time.now() > 20 });
      const [text, at] = line();
      g.globalAlpha = Math.max(0, Math.min(1, at / 1.5, (EVERY - at) / 1.5)); phrase(k, text, k.H * (k.H > k.W ? 0.15 : 0.22), 21, '#f2f7ea'); g.globalAlpha = 1;
      time.dots(k.H - 12, '#ddf5cf');
    },
  };
}
timed(fiume, 2, 2, 5, 10, 15);

// ---------- suoni del giardino ----------
const SIGNS = {
  ruscello: ['M-16 -6Q-8 -14 0 -6T16 -6M-16 6Q-8 -2 0 6T16 6', '#8fd3f5'], pioggia: ['M-10 -12L-13 -2M2 -14L-1 -4M13 -12L10 -2M-5 4L-8 14M8 3L5 13', '#a9c9f0'],
  vento: ['M-16 -5H6A6 6 0 1 0 0 -11M-16 4H12A6 6 0 1 1 6 10', '#dfe9ec'], uccellini: ['M-15 2Q-14 -11 -2 -11Q8 -11 9 -2L16 0L9 3Q6 12 -4 12Q-12 12 -15 2ZM-7 2Q-2 8 3 3M3 -4L3.2 -4', '#ffd166'],
  grilli: ['M-13 7Q-3 -3 12 1Q9 10 -13 7ZM-1 2L-9 -11L-16 8M11 1Q16 -5 12 -13', '#b5dd7a'], campanelle: ['M-10 8C-7 0 -8 -12 0 -13C8 -12 7 0 10 8ZM0 12L0 13', '#ff9fb2'],
};
export function suoni(k) {
  const time = sitting(k), LEVELS = [0, 0.45, 1];
  const on = Object.fromEntries(SUONI.map((s) => [s.key, 0]));
  on.ruscello = 2; on.uccellini = 1;
  function spots() {
    const tall = k.H > k.W, r = tall ? Math.min(46, k.H * 0.068) : Math.min(40, k.W * 0.056);
    return SUONI.map((s, i) => (tall ? { ...s, r, x: k.W * (0.2 + (i % 3) * 0.3), y: k.H * (0.2 + Math.floor(i / 3) * 0.21) } : { ...s, r, x: k.W * (0.12 + i * 0.152), y: k.H * 0.33 }));
  }
  const play = () => { for (const s of SUONI) k.sound(s.key, LEVELS[on[s.key]] * time.fade()); };
  return {
    on, spots, begin: play,
    update(dt) { if (time.fade() < 1) play(); time.step(dt); },
    down(p) {
      const s = spots().find((x) => Math.hypot(x.x - p.x, x.y - p.y) < x.r + 10);
      if (!s) return;
      on[s.key] = (on[s.key] + 1) % 3; k.buzz(12); play();
    },
    draw() {
      k.scene(['#1f3a4a', '#1f4a45', '#1b3f36'], 0.8);
      for (const s of spots()) {
        const level = on[s.key], [d, color] = SIGNS[s.key], r = s.r * (level ? 1 + 0.03 * Math.sin(k.t * 2 + s.x) : 1);
        for (let i = 1; i <= level; i++) k.disc(s.x, s.y, r + i * 7, color, 0.16);
        k.disc(s.x, s.y, r, level ? '#2f6a5d' : '#23483f'); k.path(d, s.x, s.y, { line: level ? color : '#6f9488', width: 3.6, scale: s.r / 26 });
        k.text(s.name, s.x, s.y + s.r + 27, 15, level ? '#ddf5cf' : '#8fb3a5');
      }
      const calm = time.now() > 15;
      k.text(Object.values(on).some(Boolean) ? 'Tocca: spento, piano, forte' : 'Silenzio', k.W / 2, k.H * (k.H > k.W ? 0.58 : 0.6), 16, '#a9cdbd');
      k.me(k.W / 2, k.H * 0.94, Math.min(170, k.H * 0.3), calm ? 'beato' : 'sereno', { sleep: calm });
      time.dots(k.H - 12, '#ddf5cf');
    },
  };
}
timed(suoni, 5, 2, 5, 10, 20);

// ---------- cerchi nell'acqua ----------
export function cerchi(k) {
  const time = sitting(k, false), SPEED = 74, OPEN = 4, REST = 0.7, FAR = 340;
  let rings = [], buds = [], wait = 0, aim = { x: k.W / 2, y: k.H * 0.4 };
  const fish = [{ x: 60, y: k.H * 0.5, a: 0 }, { x: k.W - 60, y: k.H * 0.3, a: 3 }];
  const pad = () => ({ x: k.W / 2, y: k.H * 0.86 });
  function sow() {
    const c = pad();
    for (let i = 0; i < 40; i++) {
      const b = { x: k.rand(44, k.W - 44), y: k.rand(92, Math.max(130, k.H * 0.7)), n: 0, open: 0, age: 0, glow: 0, note: NOTES[Math.floor(k.rand(0, NOTES.length))] };
      if (i === 39 || (buds.every((o) => Math.hypot(o.x - b.x, o.y - b.y) > 82) && Math.hypot(b.x - c.x, b.y - c.y) > 100)) { buds.push(b); return; }
    }
  }
  for (let i = 0; i < 6; i++) sow();
  return {
    buds: () => buds,
    begin() { k.sound('ruscello', 0.3); k.sound('campanelle', 0.25); },
    resize() { buds = []; for (let i = 0; i < 6; i++) sow(); },
    update(dt) {
      wait = Math.max(0, wait - dt);
      for (const r of rings) {
        const was = r.r;
        r.r += SPEED * dt;
        for (const b of buds) {
          const d = Math.hypot(b.x - r.x, b.y - r.y);
          if (d <= was || d > r.r || b.open) continue;
          b.glow = 1; b.n++; k.tone(b.note, 1.6, 0.1); k.tone(b.note * 2, 0.8, 0.025);
          if (b.n === OPEN) { b.open = 0.01; k.add(1, b.x, b.y - 34); k.buzz(15); }
        }
      }
      rings = rings.filter((r) => r.r < FAR);
      for (const b of buds) { b.age += dt; b.glow = Math.max(0, b.glow - dt); if (b.open) b.open += dt; }
      const stay = buds.filter((b) => b.open <= 8), gone = buds.length - stay.length;
      buds = stay; for (let i = 0; i < gone; i++) sow();
      fish.forEach((f, i) => {
        const X = aim.x + Math.sin(k.t * 0.4 + i * 3) * 90, Y = aim.y + Math.cos(k.t * 0.33 + i * 2) * 70, off = Math.atan2(Y - f.y, X - f.x) - f.a;
        f.a += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, dt * 1.1); f.x += Math.cos(f.a) * 26 * dt; f.y += Math.sin(f.a) * 26 * dt;
      });
      time.step(dt);
    },
    /** Con calma: un tocco troppo vicino al precedente non fa cerchi. */
    down(p) { if (wait) return; wait = REST; aim = { x: p.x, y: p.y }; rings.push({ x: p.x, y: p.y, r: 0 }); k.tone(196, 0.9, 0.05); },
    draw(g) {
      k.acqua(0, k.H, 0, ['#4f8c98', '#173f50']);
      fish.forEach((f, i) => { k.oval(f.x + 5, f.y + 9, 20, 6, 'rgba(8,30,40,.3)', f.a); k.figura(`carpa${i}`, f.x, f.y, 56, { turn: f.a + Math.sin(k.t * 5 + i * 2) * 0.07, alpha: 0.92 }); });
      for (const r of rings) for (const back of [0, 12]) if (r.r > back) { g.globalAlpha = Math.max(0, (1 - r.r / FAR) * (back ? 0.35 : 0.8)); g.strokeStyle = '#d8f1f5'; g.lineWidth = 2.6; g.beginPath(); g.arc(r.x, r.y, r.r - back, 0, 7); g.stroke(); }
      g.globalAlpha = 1;
      for (const b of buds) {
        const grow = Math.min(1, b.age * 1.5) * (b.open > 7 ? 8 - Math.min(8, b.open) : 1), wide = b.open ? Math.min(1, b.open * 2) : 0;
        k.figura('ninfea', b.x, b.y + 7, 62 * Math.max(0.02, grow)); if (b.glow) k.alone(b.x, b.y - 4, 46, '#fff0c0', b.glow * 0.7);
        for (const i of [-2, 2, -1, 1, 0]) k.path('M0 0C-9 -8 -7 -22 0 -28C7 -22 9 -8 0 0Z', b.x, b.y + 4, { fill: i % 2 ? '#ecc0cd' : '#d18aa3', turn: i * (0.08 + b.n * 0.05 + wide * 0.24), scale: grow * (0.72 + b.n * 0.06 + wide * 0.2) });
        if (wide) k.disc(b.x, b.y - 4, 5 * wide * grow, '#ffd166');
      }
      const c = pad();
      k.figura('ninfea', c.x, c.y + 8, 172); k.me(c.x, c.y + 12, 104, 'beato', { tilt: Math.sin(k.t * 0.9) * 0.03 });
      time.dots(k.H - 10, '#d8f1f5');
    },
  };
}
timed(cerchi, 2, 2, 4, 8);

// ---------- sassi in equilibrio ----------
/** Un sasso è alto h e sporge a di qua e b di là dal suo punto più alto: pende dalla parte più lunga. */
const weightOf = (s) => (s.a + s.b) * s.h, centreOf = (s) => s.x + 0.424 * (s.b - s.a);
/**
 * Quanto è vicina a cadere la pila sopra il sasso i: 0 in equilibrio, oltre 1 (o sotto -1) cade da quella parte.
 * grip: metà della parte piana su cui appoggia chi sta sopra.
 */
export function lean(pile, i) {
  const above = pile.slice(i + 1), all = above.reduce((n, s) => n + weightOf(s), 0);
  if (!all) return 0;
  return (above.reduce((n, s) => n + centreOf(s) * weightOf(s), 0) / all - pile[i].x) / pile[i].grip;
}
export function sassi(k) {
  const COLORS = ['#8a949c', '#a08f7f', '#6f7b86', '#b3a18c', '#7f8c80'], FALLS = 3;
  let pile = [], next = null, held = false, drop = null, falls = 0, loose = [], look = 0, tall = 0, n = 0;
  const base = () => k.H * 0.8, top = () => pile.reduce((h, s) => h + s.h, 0);
  function make() {
    const small = Math.max(0.55, 1 - pile.length * 0.035), w = k.rand(34, 50) * small, skew = k.rand(0.15, 0.56) * (Math.random() < 0.5 ? -1 : 1);
    return { x: k.W / 2, a: w * (1 - skew), b: w * (1 + skew), h: k.rand(23, 31) * small, grip: Math.max(8.5, w * 0.41 - pile.length * 0.5), color: COLORS[n++ % COLORS.length] };
  }
  const shape = ({ a, b, h }) => `M${-a} 0C${-a} ${-h * 0.62} ${-a * 0.5} ${-h / 2} 0 ${-h / 2}C${b * 0.5} ${-h / 2} ${b} ${-h * 0.62} ${b} 0C${b} ${h * 0.62} ${b * 0.5} ${h / 2} 0 ${h / 2}C${-a * 0.5} ${h / 2} ${-a} ${h * 0.62} ${-a} 0Z`;
  const place = (s) => { s.d ??= shape(s); return s; };
  /** Un sasso di fiume: la forma, una luce morbida in alto, l'ombra sotto e la grana della pietra. */
  const stone = (s, x, y, turn = 0) => {
    k.path(s.d, x, y, { fill: s.color, turn }); const g = k.g; g.save(); g.translate(x, y); g.rotate(turn);
    k.oval((s.b - s.a) / 2, s.h * 0.34, (s.a + s.b) * 0.36, s.h * 0.1, 'rgba(12,16,26,.2)'); k.oval(-s.a * 0.3, -s.h * 0.27, s.a * 0.42, s.h * 0.1, 'rgba(255,250,236,.3)', -0.04);
    for (let i = 0; i < 16; i++) { const q = ((i * 0.618) % 1) * 1.7 - 0.85, z = ((i * 0.381) % 1) * 0.7 - 0.35; k.oval(q < 0 ? q * s.a : q * s.b, z * s.h * (1.1 - Math.abs(q) * 0.6), 1.5, 0.8, i % 3 ? 'rgba(20,22,30,.3)' : 'rgba(255,248,230,.35)'); }
    g.restore();
  };
  pile = [place({ x: k.W / 2, a: 70, b: 70, h: 30, grip: 44, color: '#6b747d' })]; next = place(make());
  function land() {
    pile.push(drop); drop = null;
    k.tone(150 + pile.length * 12, 0.25, 0.14, 'triangle'); k.buzz(14);
    const i = pile.findIndex((_, j) => Math.abs(lean(pile, j)) > 1);
    if (i < 0) {
      if (pile.length - 1 > tall) { tall = pile.length - 1; k.add(1); k.tone(NOTES[tall % NOTES.length], 1.2, 0.07); }
      next = place(make());
      return;
    }
    // Cadono solo i sassi sopra il punto che ha ceduto: gli altri restano.
    const side = Math.sign(lean(pile, i));
    let y = base() + look - pile.slice(0, i + 1).reduce((h, s) => h + s.h, 0);
    loose = pile.splice(i + 1).map((s, j) => { y -= s.h; return { ...s, y: y + s.h / 2, vx: side * (50 + j * 26), vy: -40, turn: 0, spin: side * (1.4 + j * 0.3) }; });
    falls++; k.tone(196, 0.9, 0.07);
  }
  return {
    pile: () => pile, next: () => next, ready: () => Boolean(next) && !loose.length,
    begin() { k.sound('ruscello', 0.4); k.sound('uccellini', 0.4); },
    resize() { const d = k.W / 2 - pile[0].x; for (const s of pile) s.x += d; if (next) next.x += d; },
    update(dt) {
      look += (Math.max(0, top() - k.H * 0.36) - look) * Math.min(1, dt * 2);
      for (const s of loose) { s.vy += 620 * dt; s.y += s.vy * dt; s.x += s.vx * dt; s.turn += s.spin * dt; }
      if (loose.length && loose.every((s) => s.y > k.H + 80)) { loose = []; if (falls === FALLS) return k.end(); next = place(make()); }
      if (drop && (drop.y += dt * 300) >= base() + look - top() - drop.h / 2) land();
    },
    down(p) { if (next && !loose.length) { held = true; next.x = Math.min(k.W - 20, Math.max(20, p.x)); } },
    move(p) { if (held && next) next.x = Math.min(k.W - 20, Math.max(20, p.x)); },
    up() { if (!held || !next) return; held = false; drop = { ...next, y: k.H * 0.2 }; next = null; },
    draw() {
      k.scene(['#cfe0dc', '#9dbfae', '#7ba68b'], 0.83);
      k.figura('muschio', k.W / 2, base() + look + 8, 268, { alto: 0.44 });
      const wobble = pile.length > 1 ? Math.max(...pile.map((_, i) => Math.abs(lean(pile, i)))) : 0;
      let y = base() + look;
      pile.forEach((s, i) => {
        y -= s.h;
        // Più è vicina a cadere, più trema: si vede prima che succeda.
        const x = s.x + Math.sin(k.t * 2.2) * wobble * i * 0.35;
        stone(s, x, y + s.h / 2);
      });
      for (const s of loose) stone(s, s.x, s.y, s.turn);
      const s = drop ?? next;
      if (s) {
        const Y = drop ? drop.y : k.H * 0.2 + Math.sin(k.t * 1.6) * 3;
        if (!drop) k.stroke([[s.x, Y + s.h / 2 + 8], [s.x, y - 6]], held ? '#5d8a72' : '#a9c7b8', 1.6);
        stone(s, s.x, Y);
      }
      k.me(Math.min(62, k.W * 0.16), k.H * 0.95, Math.min(112, k.H * 0.24), wobble > 0.75 ? 'curioso' : 'beato');
      for (let i = 0; i < FALLS; i++) k.disc(k.W - 26 - i * 20, k.H - 22, 6, i < FALLS - falls ? '#48655a' : '#a9c7b8');
      if (!pile[1] && next) phrase(k, 'Il sasso pende dalla parte più lunga: trova il punto giusto e lascialo', k.H * (k.H > k.W ? 0.32 : 0.4), 17, '#2b4a3a');
    },
  };
}

// ---------- mandala ----------
export function mandala(k) {
  const COLORS = ['#c97a95', '#d9a441', '#7fa9c4', '#9a82bd', '#7a9c5a', '#c9703f'], FOLD = 8, FULL = 160, STEP = 15;
  let art = null, petals = [], last = null, color = 0;
  const tall = () => k.H > k.W;
  const disc = () => (tall() ? { x: k.W / 2, y: k.H * 0.4, r: Math.min(k.W / 2 - 14, k.H * 0.31) } : { x: k.W * 0.36, y: k.H * 0.53, r: Math.min(k.W * 0.33, k.H * 0.4) });
  const wells = () => COLORS.map((c, i) => (tall() ? { c, x: k.W * (0.13 + i * 0.148), y: k.H * 0.78 } : { c, x: k.W * (0.76 + (i % 3) * 0.09), y: k.H * (0.26 + Math.floor(i / 3) * 0.17) }));
  const done = () => (tall() ? { x: k.W - 58, y: k.H - 40 } : { x: k.W * 0.9, y: k.H - 40 });
  /** Un petalo si ripete tutto intorno, anche allo specchio. Le misure sono frazioni del cerchio: reggono ogni schermo. */
  function plant({ d, a, turn, c }) {
    const { x, y, r } = disc(), long = r * (0.06 + d * 0.075), wide = long * 0.8;
    for (let i = 0; i < FOLD; i++) for (const mirror of [1, -1]) {
      const at = (i * 2 * Math.PI) / FOLD + a * mirror;
      art.save(); art.translate(x + Math.cos(at) * d * r, y + Math.sin(at) * d * r); art.rotate(at + turn * mirror); const tinta = art.createLinearGradient(-long, 0, long, 0); tinta.addColorStop(0, k.mescola(COLORS[c], '#2a1a34', 0.4)); tinta.addColorStop(0.55, COLORS[c]); tinta.addColorStop(1, k.mescola(COLORS[c], '#fff4dc', 0.5)); art.fillStyle = tinta;
      art.beginPath(); art.moveTo(-long, 0); art.quadraticCurveTo(-long * 0.1, -wide, long, 0); art.quadraticCurveTo(-long * 0.1, wide, -long, 0); art.fill();
      // Un bordo scuro e una nervatura: anche con un colore solo i petali restano distinti.
      art.strokeStyle = '#1b353c'; art.lineWidth = 1.3; art.stroke(); art.beginPath(); art.moveTo(-long * 0.7, 0); art.lineTo(long * 0.45, 0); art.globalAlpha = 0.35; art.stroke(); art.restore();
    }
  }
  function redraw() {
    const { x, y, r } = disc(), ring = (size, run) => { art.beginPath(); art.arc(x, y, size, 0, 7); run(); };
    art = k.layer();
    art.fillStyle = '#23424a'; ring(r + 8, () => art.fill()); art.fillStyle = '#1b353c'; ring(r, () => art.fill());
    art.strokeStyle = '#2f555e'; art.lineWidth = 1.4; for (let i = 1; i < 5; i++) ring((r * i) / 5, () => art.stroke());
    petals.forEach(plant);
  }
  redraw();
  function add(p) {
    const { x, y, r } = disc(), d = Math.hypot(p.x - x, p.y - y) / r;
    if (d > 0.93) return;
    const a = Math.atan2(p.y - y, p.x - x), petal = { d, a, turn: (last ? Math.atan2(p.y - last.y, p.x - last.x) : a) - a, c: color };
    petals.push(petal); plant(petal);
    k.add(1); k.tone(NOTES[Math.min(7, Math.floor(d * 8))], 0.9, 0.06);
    if (petals.length >= FULL) k.end();
  }
  return {
    petals: () => petals, resize: redraw, update() {},
    begin() { k.sound('vento', 0.25); k.sound('campanelle', 0.3); },
    down(p) {
      const w = wells().findIndex((s) => Math.hypot(s.x - p.x, s.y - p.y) < 25), b = done();
      if (w >= 0) { color = w; k.buzz(10); return; }
      if (petals.length && Math.abs(p.x - b.x) < 52 && Math.abs(p.y - b.y) < 26) return k.end();
      last = null; add(p); last = p;
    },
    move(p) { if (last && Math.hypot(p.x - last.x, p.y - last.y) >= STEP) { add(p); last = p; } },
    up() { last = null; },
    draw(g) {
      k.scene(['#141a33', '#1b2340', '#232c4d'], 0.86); g.fillStyle = 'rgba(8,22,30,.5)'; g.fillRect(0, 0, k.W, k.H); k.paste(art);
      const { x, y, r } = disc(), b = done(), mood = petals.length > 60 ? 'innamorato' : 'beato';
      g.strokeStyle = '#ffd166'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + (petals.length / FULL) * 2 * Math.PI); g.stroke();
      wells().forEach((s, i) => { if (i === color) k.disc(s.x, s.y, 24, '#ddf5cf'); k.disc(s.x, s.y, 19, s.c); });
      if (petals.length) { k.stroke([[b.x - 26, b.y], [b.x + 26, b.y]], '#2f6a5d', 40); k.text('Finito', b.x, b.y + 6, 17); }
      if (tall()) k.me(k.W * 0.38, k.H * 0.975, Math.min(118, k.H * 0.16), mood); else k.me(k.W * 0.72, k.H * 0.97, 92, mood);
    },
  };
}
