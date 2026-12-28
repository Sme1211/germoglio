// Disegna un Germoglio in SVG a partire dal DNA. Nessuna immagine salvata: le stesse
// regole servono l'orologio, il telefono, il PC e il giardino. Le parti stanno in parts.js,
// il viso in face.js, gli accessori in wear.js.
import { Rng } from './rng.js';
import { expressed, stylesOf } from './genome.js';
import { AXES } from './growth.js';
import { WEARS } from './names.js';
import { abito } from './abiti.js';
import { postoDi } from './guardaroba.js';
import { illumina, volume } from './luce.js';
import { semeFesta } from './feste-semi.js';
import { f, lerp, smooth, circle, ellipse, line, shape, at, leaf } from './brush.js';
import { BODIES, OUTLINE, edge, bodyPath, TOPS, FLOWERS, bud, cotyledons, patternFor, feetFor, EARS, TAILS, cheek, LIMBS, limb } from './parts.js';
import { eyesFor, MOUTHS, FACES, MOOD_MOUTHS, sweat, brows, moodEyes, around } from './face.js';
import { bow, sexDetail, umbrella, beanie, sunglasses, scarf, fan, accessories } from './wear.js';

export const VIEW = { w: 240, h: 234, y: 24, ground: 236 };
/** Parti che nei "Dettagli" si mostrano da sole. */
const EXTRA_PARTS = ['ears', 'tail', 'detail', 'armonia', ...AXES, ...WEARS];
let uid = 0;
/** La luce con cui si disegna di solito: null, cioè tinte piatte, finché una pagina non la accende. */
let solita = null;
export const accendi = (ora) => { solita = ora; };

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const c = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [0, 8, 4].map((n) => Math.round(255 * c(n)).toString(16).padStart(2, '0')).join('');
}

// ---------- colori ----------
export function colorsFor(x, look) {
  const female = x.sex === 'femmina';
  // Stessa tavolozza, sfumatura diversa: più chiara e calda per le femmine, più piena per i maschi.
  const hue = (x.palette % 16) * 22.5 + (x.hue - 0.5) * 18 + (female ? 5 : -5);
  const tone = Math.floor(x.palette / 16), rich = tone === 1;
  const s = [66, 62, 36, 64][tone];
  const l = [76, 62, 70, 73][tone] + (female ? 2 : -3);
  const greenBody = hue > 65 && hue < 170;
  const leafHue = greenBody ? (hue < 115 ? 150 : 88) : 100 + (x.palette % 5) * 11;
  const dry = look === 'fogliasecca';
  const c = {
    body: hsl(hue, s, l), light: hsl(hue + 12, s, Math.min(92, l + 13)), dark: hsl(hue - 10, s - 12, l - 15),
    ink: hsl(hue - 10, 38, 15),
    leaf: dry ? hsl(38, 52, 58) : hsl(leafHue, 48, 57), leafDark: dry ? hsl(28, 46, 44) : hsl(leafHue + 12, 44, 41),
    accent: hsl(hue + 165, 78, 73), accent2: hsl(hue + 205, 74, 83), blush: hsl(rich ? 350 : 354, 88, 68),
    heart: '#ffd166', white: '#fffaf0',
  };
  if (tone === 3) Object.assign(c, { light: hsl(hue + 55, 74, 86), dark: hsl(hue - 45, 48, 56) }); // bicolore: pancia e zampe di un'altra tinta
  const m = x.mutation, festa = semeFesta(m);
  if (festa) Object.assign(c, festa.colori);
  if (m === 'oro') Object.assign(c, { body: '#f2bf4a', light: '#ffe49a', dark: '#c98f24', ink: '#3d2608', accent: '#fff0bf', accent2: '#ffd970' });
  if (m === 'neve') Object.assign(c, { body: '#eaf3fb', light: '#ffffff', dark: '#bcd0e4', ink: '#22334a', leaf: '#a9d8d2', leafDark: '#6fa9ab', accent: '#cfe4ff', accent2: '#ffffff' });
  if (m === 'stelle') Object.assign(c, { body: '#4d4a9c', light: '#7f7bd0', dark: '#353273', ink: '#12102e', accent: '#ffe08a', accent2: '#c6c0ff' });
  if (m === 'cristallo') Object.assign(c, { body: '#8fdcea', light: '#dcf9ff', dark: '#58aec8', ink: '#123845', accent: '#e4d2ff', accent2: '#ffffff' });
  if (m === 'lava') Object.assign(c, { body: '#e8663f', light: '#ffc46b', dark: '#a93d2b', ink: '#3a120c', accent: '#ffd166', accent2: '#ffe9b8' });
  if (m === 'aurora') Object.assign(c, { body: '#7fc0e6', light: '#c9f7e2', dark: '#6b74c9', ink: '#1c2350' });
  if (m === 'caramella') Object.assign(c, { body: '#ffd1e1', light: '#ffffff', dark: '#ec87ad', ink: '#4a1a2e', accent: '#8fd8ea', accent2: '#d8f4fa' });
  if (m === 'opale') Object.assign(c, { body: '#eee9f4', light: '#ffffff', dark: '#b9b3d4', ink: '#2f2b48' });
  if (m === 'tramonto') Object.assign(c, { body: '#ff9e7a', light: '#ffe0a8', dark: '#b45a8c', ink: '#3b1430', accent: '#ffd166', accent2: '#ffe9c4' });
  if (m === 'laguna') Object.assign(c, { body: '#4fc3c7', light: '#c8fbe9', dark: '#2a7fa6', ink: '#08303d', accent: '#ffb3a1', accent2: '#ffe3d6' });
  if (m === 'smeraldo') Object.assign(c, { body: '#3fbf86', light: '#b9f7d3', dark: '#1f7f5c', ink: '#062b1e', accent: '#ffe08a', accent2: '#fff4cf' });
  if (m === 'zucchero') Object.assign(c, { body: '#f5c3e6', light: '#fff4fb', dark: '#b99be6', ink: '#3b2350', accent: '#a9defa', accent2: '#e3f5ff' });
  return c;
}
/** Il colore in fondo agli occhi: metà dei Germogli lo prende dal corpo, metà dalle foglie. */
const mixIris = (c, x) => (x.palette % 2 ? c.leafDark : c.dark);
/** Mutazioni con il corpo sfumato. */
const GRADIENTS = {
  arcobaleno: ['#ff9aa8', '#ffc98a', '#fff0a0', '#a8e6b0', '#9cd3f5', '#c9b1f2'],
  tramonto: ['#ffd27a', '#ff9e7a', '#e8739a', '#9a6bc9'],
  laguna: ['#b6f5dd', '#5fd3cd', '#3a9cc4'],
  zucchero: ['#ffc4e1', '#f3d3f7', '#c4d9ff'],
  aurora: ['#8ff0cb', '#7cc4ee', '#a597f0', '#e6a5ea'],
  caramella: ['#ffc2d8', '#ffffff', '#ffc2d8', '#ffffff', '#ffc2d8', '#ffffff', '#ffc2d8'],
  opale: ['#fbdfec', '#d6f1f5', '#fdf4d3', '#e0d6fa'],
};

// ---------- quanti extra addosso ----------
/** Mai più di così, contando parti, dettaglio, ricordi della crescita e accessorio per il meteo. */
export const MAX_EXTRAS = { young: 3, adult: 4 };
const HEAD_DETAILS = ['fiocco', 'fiore', 'nastro', 'farfalla', 'coroncina', 'ciliegie', 'cappellino', 'piuma', 'cerchietto', 'bombetta', 'bandana'];
const FACE_DETAILS = ['ciglia', 'sopracciglia', 'monocolo'];
const NECK_DETAILS = ['collana', 'ciondolo', 'papillon', 'cravatta', 'medaglia', 'gorgiera'];
const HELD = ['altitudine', 'casa'];
/** Cosa toglie ogni accessorio per il meteo: quello che sta nello stesso posto. */
const REPLACES = {
  ombrello: { memories: HELD, details: [] }, ventaglio: { memories: HELD, details: [] },
  cappello: { memories: ['compagnia', 'armonia'], details: HEAD_DETAILS },
  occhiali: { memories: [], details: FACE_DETAILS }, sciarpa: { memories: ['calma'], details: NECK_DETAILS },
  mantello: { memories: ['energia', 'calma'], details: NECK_DETAILS },
};
/** Un accessorio del guardaroba toglie le stesse cose di quello per il meteo che sta nello stesso posto. */
const COME = { testa: 'cappello', viso: 'occhiali', collo: 'sciarpa', mano: 'ombrello', schiena: 'mantello' };
/**
 * Sceglie cosa si vede davvero: quello per il meteo prende il posto di ciò che sta nello stesso punto,
 * il resto si toglie finché si rientra nel tetto. Il DNA non cambia: torna tutto da solo.
 * only mostra una parte sola, per i "Dettagli" dell'Erbario.
 */
export function extrasFor(genome, { stage, axes = [], wear = null, only = null }) {
  const x = expressed(genome);
  if (only) return { ears: only === 'ears' && Boolean(EARS[x.ears]), tail: only === 'tail' && Boolean(TAILS[x.tail]), detail: only === 'detail' ? x.detail : null, memories: AXES.includes(only) || only === 'armonia' ? [only] : [], wear: WEARS.includes(only) ? only : null, count: 1 };
  const balanced = axes.length === AXES.length; // Armonioso: un solo ricordo, con sei colori
  const dove = postoDi(wear) ?? { cappello: 'testa' }[wear], taken = REPLACES[COME[dove] ?? wear] ?? { memories: [], details: [] };
  const memories = (stage === 3 ? (balanced ? ['armonia'] : [...axes]) : []).filter((a) => !taken.memories.includes(a));
  // Chi nasce da un seme delle feste ha già il suo ciuffo e la sua buccia: un dettaglio in più li coprirebbe.
  let detail = taken.details.includes(x.detail) || semeFesta(x.mutation) ? null : x.detail;
  if (['coroncina', 'cappellino', 'cerchietto', 'bombetta', 'bandana'].includes(detail) && memories.some((a) => a === 'compagnia' || a === 'armonia')) detail = null;
  let room = (stage === 3 ? MAX_EXTRAS.adult : MAX_EXTRAS.young) - memories.length - (detail ? 1 : 0) - (wear ? 1 : 0);
  const has = { ears: Boolean(EARS[x.ears]) && dove !== 'testa', tail: stage > 1 && Boolean(TAILS[x.tail]) && dove !== 'schiena' };
  // L'ordine è suo per sempre: la parte che lo distingue da piccolo è l'ultima che perde.
  const rng = new Rng(`extra:${genome.seed}`);
  const order = ['ears', 'tail'].map((k) => [rng.float(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
  const shown = {};
  for (const k of order) { shown[k] = has[k] && room > 0; if (shown[k]) room--; }
  const count = memories.length + (detail ? 1 : 0) + (wear ? 1 : 0) + Object.values(shown).filter(Boolean).length;
  return { ...shown, detail, memories, wear, count };
}

// ---------- il Germoglio intero ----------
/**
 * @param genome DNA
 * @param o { stage: 0-3, axes: tendenze della forma adulta, look: aspetto del momento, sleep, mood: umore (vedi mood.js), wear: accessorio per il meteo,
 *   focus: inquadra una parte sola (vedi details.js), loose: il seme fuori dalla terra, per i giochi,
 *   luce: l'ora che dà volume e tinta (vedi luce.js), o null per le tinte piatte,
 *   stampa: 'fronte' o 'retro', per i pezzi da stampare in 3D: solo il corpo, senza ombre né aloni }
 */
export function drawGermoglio(genome, { stage = 0, axes = [], look = 'normale', sleep = false, mood = 'sereno', wear = null, focus = null, loose = false, title = '', stampa = null, luce = solita } = {}) {
  if (stampa) luce = null;
  if (sleep && (wear === 'occhiali' || (postoDi(wear) === 'viso' && wear !== 'baffi'))) wear = null;
  const extra = extrasFor(genome, { stage, axes, wear, only: focus && EXTRA_PARTS.includes(focus) ? focus : focus ? 'niente' : null });
  wear = extra.wear;
  const posto = postoDi(wear);
  const bare = focus === 'body' || focus === 'pattern'; // solo la sagoma
  const style = stylesOf(genome);
  let view = [0, VIEW.y, VIEW.w, VIEW.h];
  const feel = (!sleep && FACES[mood]) || {};
  const x = expressed(genome);
  const rng = new Rng(`disegno:${genome.seed}`);
  const c = colorsFor(x, look);
  c.starry = x.mutation === 'stelle';
  const id = `g${uid++}`;
  const cx = VIEW.w / 2, ground = VIEW.ground;
  const defs = [], layers = [], festa = semeFesta(x.mutation);
  const buccia = (w, h, size) => (festa ? festa.motivo(w, h, c) : patternFor(x.pattern, w, h, size, c, rng));
  let fill = c.body;
  const shades = GRADIENTS[x.mutation];
  if (shades) {
    defs.push(`<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1">${shades.map((k, i) => `<stop offset="${f(i / (shades.length - 1) * 100) / 100}" stop-color="${k}"/>`).join('')}</linearGradient>`);
    fill = `url(#${id}r)`;
  }
  const glow = !focus && !stampa && ['lucciola', 'oro', 'lava'].includes(x.mutation);
  if (glow) defs.push(`<radialGradient id="${id}g"><stop offset="0" stop-color="${{ oro: '#ffd970', lava: '#ff9b5c' }[x.mutation] ?? '#e9ff8f'}" stop-opacity=".55"/><stop offset="1" stop-color="#e9ff8f" stop-opacity="0"/></radialGradient>`);

  if (stage === 0) {
    // Il seme dorme a metà nella terra: la forma e i colori anticipano chi sarà.
    if (focus) view = [cx - 72, ground - 114, 144, 144];
    const w = 27 + x.width * 8, h = 58 + x.height * 10;
    const d = smooth([[0, 0], [w * .5, h * .2], [w * .98, h * .58], [w * .62, h * .94], [0, h], [-w * .62, h * .94], [-w * .98, h * .58], [-w * .5, h * .2]]);
    defs.push(`<clipPath id="${id}c"><path d="${d}"/></clipPath>`);
    const abi = posto ? abito(wear, { testa: [9, w * .58], viso: [h * .5, w * .4, 6, .72, w * .9], collo: [w * .84, h * .64, .62], corpo: [w, h] }) : {};
    const inner = (abi.dietro ?? '') + shape(d, fill) + `<g clip-path="url(#${id}c)">${buccia(w, festa ? h * .84 : h, x.patternSize * .4)}${shape(`M${f(w * .45)} 0Q${f(w * 1.1)} ${f(h * .6)} ${f(w * .2)} ${f(h)}H${f(w * 1.3)}V0Z`, c.dark, 'opacity=".28"')}</g>`
      + (festa ? (wear === 'cappello' || posto === 'testa' ? '' : at(0, 5, festa.cima(c), 0, .62)) : leaf(-24, 17, 7, c, false, 0, 4) + leaf(30, 12, 5, c, false, 1, 4))
      + at(0, h * .5, eyesFor(0, w * .4, 6, c, true) + (feel.brow ? brows(feel.brow, w * .4, 6, c) : '') + at(0, 9, (MOOD_MOUTHS[feel.mouth] ?? MOUTHS[1])(c), 0, feel.mouth ? .62 : .8)
        + (feel.around === 'lacrima' ? sweat(w * .5, 11, .5) : '') + ellipse(-w * .62, 7, 5, 3.4, c.blush, 'opacity=".6"') + ellipse(w * .62, 7, 5, 3.4, c.blush, 'opacity=".6"'))
      + (wear === 'cappello' ? at(0, 3, beanie(c, w * .56, 12, style.cappello)) : '') + (wear === 'occhiali' ? at(0, h * .5, sunglasses(w * .4, 6, style.occhiali)) : '')
      + (wear === 'sciarpa' ? scarf(c, w * .84, h * .64, .62, style.sciarpa) : '') + (abi.sopra ?? '')
      + (festa ? '' : x.sex === 'femmina' ? (wear === 'cappello' || posto === 'testa' ? '' : bow(w * .16, 7, .5, c.accent, c.accent2, 14))
        : wear === 'occhiali' || posto === 'viso' ? '' : [-1, 1].map((d) => at(d * w * .4, h * .5 - 9, leaf(90, 14, 3.8, { leaf: c.leafDark }, false, -7, 0), d * 12)).join(''));
    const low = loose ? 0 : 13, soil = (s) => (loose ? '' : s);
    layers.push(glow ? circle(cx, ground - 30, 75, `url(#${id}g)`) : '',
      soil(ellipse(cx, ground + 3, 62, 15, '#5f4029')),
      wear === 'ombrello' ? at(cx + 44, ground - 2, umbrella(c, 66, .82, 9, style.ombrello)) : '', wear === 'ventaglio' ? at(cx + 42, ground - 2, fan(c, .8, style.ventaglio)) : '', abi.tiene ? at(cx + 42, ground - 2, abi.tiene, 0, .8) : '',
      `<g class="salto"><g class="respiro">${at(cx, ground - h + low, inner, (x.topTilt - .5) * 16)}</g>${at(cx, ground - h + low - 3, around(feel, w * .95, h * .8, c))}</g>`,
      soil(shape(`M${cx - 62} ${ground + 3}Q${cx - 34} ${ground - 7} ${cx - 8} ${ground + 1}T${cx + 62} ${ground + 3}A62 15 0 0 1 ${cx - 62} ${ground + 3}Z`, '#7a5436')
        + circle(cx - 36, ground + 8, 2.6, '#a3764f') + circle(cx + 28, ground + 9, 3, '#a3764f') + circle(cx + 6, ground + 12, 2, '#a3764f')));
  } else {
    const grow = [0, .4, .68, 1][stage];
    const bonsai = look === 'bonsai' ? .66 : 1;
    const chubby = look === 'morbidone' ? 1.27 : 1;
    const h = lerp(88, 124, x.height) * lerp(.52, 1, grow) * bonsai * (look === 'morbidone' ? .95 : 1);
    const w = Math.min(68, lerp(39, 52, x.width) * lerp(.62, 1, grow) * bonsai * chubby);
    const base = BODIES[x.body];
    // Da piccoli sono tutti più tondi; morbidone arrotonda ancora.
    const round = look === 'morbidone' ? .7 : [0, .7, .3, 0][stage];
    const profile = base.map((v, i) => lerp(v, [.5, .92, 1, .96, .62][i], round));
    const d = bodyPath(profile, w, h, x.body, 1 - round);
    defs.push(`<clipPath id="${id}c"><path d="${d}"/></clipPath>`);
    const bodyTop = ground - 5 - h;
    const seat = (t) => edge(profile, t, x.body, 1 - round) * w; // quanto è largo davvero a quell'altezza
    const eyeR = lerp(6.4, 9.2, x.eyeSize) * [0, .98, 1, 1][stage] * (look === 'bonsai' ? .82 : 1);
    // Il viso si sposta un poco verso il punto più largo quando occhi o guance non ci starebbero.
    let faceT = lerp(.4, .5, x.faceY);
    for (let i = 0; i < 9; i++) {
      const up = seat(faceT - eyeR * .9 / h), low = seat(faceT + (eyeR + 5) / h);
      if (up < eyeR * 3 && low > up && i < 5) faceT += .013;
      else if (low < eyeR * 3.4 && up > low) faceT -= .013;
      else break;
    }
    const fw = Math.min(seat(faceT), seat(faceT - eyeR * .6 / h));
    const gap = Math.min(fw - eyeR * 1.3, Math.max(eyeR * 1.55, fw * lerp(.36, .56, x.eyeGap)));
    const asleep = sleep || look === 'dormiglione';
    const [back, front] = stage === 3 ? accessories(extra.memories, style, { w: Math.max(...profile) * w, h, topY: 0, hand: Math.max(seat(.63), Math.max(...profile) * w - 10) - (bonsai < 1 ? 5 : 0), headW: seat(.13), neckW: Math.min(seat(.66), seat(.74)), c }) : ['', ''];

    let top = festa ? festa.cima(c) : stage === 1 ? cotyledons(c) : stage === 2 && FLOWERS.has(x.top) ? bud(c) : TOPS[x.top](c);
    const topScale = [0, festa ? .62 : .72, .74, 1][stage] * lerp(.86, 1.18, x.topSize) * bonsai;
    // Il cuore ha la fossetta in mezzo e la nuvola la cima piatta: lì il ciuffo parte più in basso.
    const root = 3 + ({ cuore: h * .055, nuvola: 3.5 }[OUTLINE[x.body]] ?? 0) * (1 - round);
    top = at(0, root, top, (x.topTilt - .5) * 18 + (look === 'dormiglione' ? 16 : 0), topScale);
    if (look === 'spettinato') top = [-74, -47, 44, 71].map((r, i) => leaf(r, 25 + (i % 2) * 9, 7, c, false, r / 6, 8)).join('') + top;

    const armY = h * .63, armX = seat(.63);
    const earX = seat(.13) * .84;
    const ears = extra.ears ? [-1, 1].map((s) => `<g transform="translate(${f(s * earX)} ${f(h * .1)}) rotate(${s * 22})">${s < 0 ? '<g transform="scale(-1 1)">' : '<g>'}${EARS[x.ears](c)}</g></g>`).join('') : '';
    const tail = extra.tail ? at(seat(.84) - 5, h * .86, TAILS[x.tail](c), 0, lerp(.7, 1.05, grow) * bonsai) : '';
    const arms = stage < 2 || focus === 'tail' ? '' : [-1, 1].map((d) => {
      const holds = d > 0 ? extra.memories.includes('altitudine') || wear === 'ombrello' || wear === 'ventaglio' || posto === 'mano' : extra.memories.includes('casa');
      return limb(x.arms, d * (armX - 4.5), armY - 2, d, c, grow * bonsai * 1.12, holds);
    }).join('');

    const blush = Math.min(1, lerp(.45, .85, x.blush) * (feel.cheeks ?? 1)) * (luce ? .55 : 1);
    const mouth = at(0, eyeR + 5, (MOOD_MOUTHS[feel.mouth] ?? MOUTHS[x.mouth])(c), 0, .74 + grow * .26);
    const cheeks = feel.cold ? { ...c, blush: '#7fb8e8' } : c;
    const cheekX = Math.min(fw * .82, gap + eyeR * .75, seat(faceT + (eyeR + 6) / h) - 4.5);
    const rosy = at(0, h * faceT, [-1, 1].map((s) => cheek(x.cheeks, s * cheekX, eyeR + 4.5, cheeks, blush)).join(''));
    const face = at(0, h * faceT, (asleep ? eyesFor(x.eyes, gap, eyeR, c, true) : moodEyes(feel, x.eyes, gap, eyeR, c)) + (feel.brow && !asleep ? brows(feel.brow, gap, eyeR, c) : '') + mouth
      + (feel.around === 'lacrima' ? sweat(gap + eyeR * .9, eyeR + 5, .78) : ''));
    const vol = luce ? volume(id, d, w, h, luce, new Rng(`buccia:${genome.seed}`), c.dark) : null; if (vol) defs.push(vol.defs);
    const shade = vol ? '' : shape(`M${f(w * .5)} ${f(-4)}Q${f(w * 1.05)} ${f(h * .55)} ${f(w * .1)} ${f(h * 1.02)}H${f(w * 1.4)}V${f(-4)}Z`, c.dark, 'opacity=".22"');
    const crystal = ['cristallo', 'smeraldo'].includes(x.mutation) ? shape(`M${f(-w * .7)} ${f(h * .1)}L${f(-w * .2)} 0L${f(-w * .6)} ${f(h)}L${f(-w)} ${f(h)}Z`, '#ffffff', 'opacity=".35"') + shape(`M${f(w * .5)} ${f(h * .55)}L${f(w)} ${f(h * .4)}V${f(h)}L${f(w * .3)} ${f(h)}Z`, '#ffffff', 'opacity=".25"') : '';
    const detail = sexDetail(extra.detail, { h, seat, faceY: h * faceT, gap, eyeR, c, grow, small: bonsai < 1 ? .8 : 1 });
    const scarfS = lerp(.6, 1, grow) * (bonsai < 1 ? .78 : 1), scarfY = Math.max(h * .7, h * faceT + eyeR + 9 + 4 * scarfS); // sotto la bocca
    const collo = [Math.min(seat(scarfY / h), seat((scarfY - 9 * scarfS) / h)) - 1.5 * scarfS, scarfY, scarfS];
    const outfit = wear === 'cappello' ? at(0, h * .02, beanie(c, seat(.17) * .97, h * .15, style.cappello))
      : wear === 'occhiali' ? at(0, h * faceT, sunglasses(gap, eyeR, style.occhiali))
        : wear === 'sciarpa' ? scarf(c, collo[0], scarfY, scarfS, style.sciarpa) : '';
    const abi = posto ? abito(wear, { testa: [h * .155, seat(.15)], viso: [h * faceT, gap, eyeR, lerp(.66, 1, grow) * (bonsai < 1 ? .8 : 1), seat(faceT) * .97], collo, corpo: [Math.max(...profile) * w, h] }) : {};
    // Chi è troppo piccolo per avere le braccia tiene le cose con un braccino apposta.
    const held = wear === 'ombrello' || wear === 'ventaglio' || abi.tiene ? (stage < 2 ? line(`M${f(armX - 4)} ${f(armY)}L${f(armX + 10)} ${f(armY + 3)}`, c.dark, 6) : '') + at(armX + 13, armY + 2, abi.tiene ? at(0, 0, abi.tiene, 0, lerp(.66, 1, grow) * (bonsai < 1 ? .8 : 1)) : wear === 'ventaglio' ? fan(c, lerp(.62, 1, grow), style.ventaglio) : umbrella(c, armY + 12 * grow, lerp(.72, 1.14, grow), -7, style.ombrello)) : '';
    const body = shape(d, fill) + `<g clip-path="url(#${id}c)">${focus === 'body' ? '' : buccia(w, h, x.patternSize)}${vol?.sotto ?? ''}${crystal}${shade}${bare ? '' : rosy}${vol?.sopra ?? ''}</g>`;

    const foot = at(cx, ground - ([2, 3, 6, 10].includes(x.feet) ? 4 : 1), feetFor(x.feet, Math.max(w * .76, Math.min(w, seat(.9) * 1.12)) / (lerp(.6, 1, grow) * bonsai) * lerp(.8, 1, grow), c), 0, lerp(.6, 1, grow) * bonsai);
    const plain = (skin) => shape(d, fill) + `<g clip-path="url(#${id}c)">${buccia(w, h, x.patternSize)}${skin}</g>`;
    if (bare) layers.push(at(cx, bodyTop, body));
    else if (stampa === 'retro') layers.push(foot, at(cx, bodyTop, arms + ears + plain('') + top + tail + back));
    else if (stampa) layers.push(at(cx, bodyTop, tail + back), foot, at(cx, bodyTop, top + ears + arms + plain(rosy) + face + detail + front));
    else layers.push(
      ellipse(cx, ground + 6, w * 1.12, 8, '#000000', 'opacity=".28" class="ombra"'),
      glow ? circle(cx, bodyTop + h * .5, h * .95, `url(#${id}g)`) : '',
      // Salta e cammina tutto intero: coda, piedi e quello che gli gira attorno. Il respiro invece è solo del corpo.
      `<g class="salto">${at(cx, bodyTop, tail + back + (abi.dietro ?? ''))}${foot}<g class="respiro">${at(cx, bodyTop, `<g class="ciuffo">${top}</g>` + ears + held + arms + body + face + detail + front + outfit + (abi.sopra ?? ''))}</g>${at(cx, bodyTop, asleep ? '' : around(feel, Math.max(...profile) * w, h, c))}</g>`);
    const box = { // centro e lato di ogni inquadratura
      body: [cx, bodyTop + h * .5, h * 1.14], pattern: [cx, bodyTop + h * .5, h * 1.14],
      top: [cx, bodyTop - 24 * topScale, 98 * topScale], eyes: [cx, bodyTop + h * faceT, (gap + eyeR) * 2.7], mouth: [cx, bodyTop + h * faceT + eyeR + 7, 56],
      cheeks: [cx, bodyTop + h * faceT + eyeR, (cheekX + 10) * 2.3], feet: [cx, ground - w * .72, w * 2], ears: [cx, bodyTop + h * .04, Math.max(earX * 2 + 62, 96)],
      tail: [cx + seat(.84) + 9, bodyTop + h * .86 - 9, 68], arms: [cx + armX + 5, armY + bodyTop + 11, 56],
      detail: [cx, ground + 10 - (h + 26 + 68 * topScale) / 2, h + 26 + 68 * topScale], luna: [cx, ground + 10 - 107, 214],
    }[focus] ?? (focus ? [cx + 4, ground + 10 - 98, 196] : null);
    if (box) view = [box[0] - box[2] / 2, box[1] - box[2] / 2, box[2], box[2]];
    if (look === 'dormiglione') layers.push(at(cx + w + 8, bodyTop - 2, line('M0 0H10L0 12H10', c.light, 3.4) + at(18, -20, line('M0 0H8L0 10H8', c.light, 3)), 0));
    if (look === 'fogliasecca') layers.push(leaf(76, 22, 9, c, true, cx + w + 6, ground + 4), leaf(-100, 16, 7, c, true, cx - w - 8, ground + 5));
  }
  let drawing = layers.join('');
  if (luce) { const lit = illumina(drawing, { id, ora: luce, ink: c.ink, iride: mixIris(c, x) }); drawing = lit.svg; defs.push(lit.defs); }
  return `<svg class="germoglio" viewBox="${view.map(f).join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title || 'Germoglio'}"><defs>${defs.join('')}</defs>${drawing}</svg>`;
}

export const drawingCounts = { body: BODIES.length, top: TOPS.length, mouth: MOUTHS.length, ears: EARS.length, tail: TAILS.length, arms: LIMBS.length };
