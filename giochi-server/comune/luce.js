// La luce sui Germogli: prende il disegno a tinte piatte e gli dà volume, ombra e la tinta dell'ora.
// Il disegno di base resta quello di draw.js, che serve così com'è all'orologio e ai pezzi da stampare.
const num = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const mescola = (a, b, t) => { const [x, y] = [num(a), num(b)]; return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const chiaro = (h) => { const [r, g, b] = num(h); return (r * .299 + g * .587 + b * .114) / 255; };

/** velo: quanto ogni colore primario passa; grigio: quanto si spegne; sole e ombra: verso dove vanno luci e ombre. */
const ORE = {
  giorno: { velo: [1, .985, .95], grigio: .16, sole: '#fff6da', ombra: '#2b2a4a' },
  alba: { velo: [1, .93, .88], grigio: .18, sole: '#ffe3c0', ombra: '#33284a' },
  sera: { velo: [.97, .85, .78], grigio: .18, sole: '#ffd09a', ombra: '#241a3a' },
  notte: { velo: [.6, .69, .84], grigio: .24, sole: '#cfe0ff', ombra: '#0a1026' },
};
export const ORE_DI_LUCE = Object.keys(ORE);
/** Un colore come si vede a quell'ora. */
export function tinta(colore, ora) {
  const o = ORE[ora], g = chiaro(colore) * 255;
  return hex(num(colore).map((v, i) => (v + (g - v) * o.grigio) * o.velo[i]));
}

/** Quello che si aggiunge sopra il corpo, dentro la sua sagoma: rotondità, fibre della buccia, luce di rimbalzo sul bordo. */
export function volume(id, d, w, h, ora, rng, scuro) {
  // L'ombra ha dentro il colore di chi la porta: con un viola uguale per tutti il corpo sembrerebbe sporco.
  const o = { ...ORE[ora], ombra: mescola(ORE[ora].ombra, tinta(scuro, ora), .42) }, n = (v) => Math.round(v * 10) / 10;
  const defs = `<radialGradient id="${id}v" gradientUnits="userSpaceOnUse" cx="${n(-w * .36)}" cy="${n(h * .24)}" r="${n(Math.max(w, h * .62) * 1.55)}"><stop offset="0" stop-color="${o.sole}" stop-opacity=".42"/><stop offset=".34" stop-color="${o.sole}" stop-opacity=".07"/><stop offset=".5" stop-color="${o.ombra}" stop-opacity=".03"/><stop offset="1" stop-color="${o.ombra}" stop-opacity=".66"/></radialGradient>`
    + `<linearGradient id="${id}o" gradientUnits="userSpaceOnUse" x1="0" y1="${n(h * .62)}" x2="0" y2="${n(h)}"><stop offset="0" stop-color="${o.ombra}" stop-opacity="0"/><stop offset="1" stop-color="${o.ombra}" stop-opacity=".22"/></linearGradient>`
    + `<linearGradient id="${id}b" gradientUnits="userSpaceOnUse" x1="${n(w * .2)}" y1="${n(h * .5)}" x2="${n(w)}" y2="${n(h * .42)}"><stop offset="0" stop-color="${o.sole}" stop-opacity="0"/><stop offset="1" stop-color="${o.sole}" stop-opacity=".34"/></linearGradient>`;
  const fibre = [-.78, -.46, -.14, .2, .52, .82].map((k) => `<path d="M${n(k * w * .3)} ${n(h * .02)}Q${n(k * w * 1.25)} ${n(h * (.48 + rng.float() * .1))} ${n(k * w * .42)} ${n(h)}" fill="none" stroke="${o.ombra}" stroke-width="${n(.8 + rng.float() * .7)}" opacity=".13"/>`).join('');
  const semini = Array.from({ length: 16 }, () => { const y = .12 + rng.float() * .78; return `<circle cx="${n((rng.float() * 2 - 1) * w * .86)}" cy="${n(y * h)}" r="${n(.6 + rng.float() * 1.1)}" fill="${rng.float() < .5 ? o.ombra : o.sole}" opacity=".2"/>`; }).join('');
  const sopra = `<rect x="${n(-w * 1.5)}" y="-12" width="${n(w * 3)}" height="${n(h + 24)}" fill="url(#${id}v)"/><rect x="${n(-w * 1.5)}" y="${n(h * .6)}" width="${n(w * 3)}" height="${n(h * .42)}" fill="url(#${id}o)"/><path d="${d}" fill="none" stroke="url(#${id}b)" stroke-width="3.6"/>`;
  return { defs, sotto: fibre + semini, sopra };
}

const attr = (s, k) => new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(s)?.[1];
/** Ogni tinta piatta diventa una sfumatura dal sole all'ombra. id: il nome del disegno; ink: il colore degli occhi. */
export function illumina(svg, { id, ora, ink, iride, tutto = false }) {
  const o = ORE[ora], fatti = new Map(), defs = [];
  const colore = (c) => tinta(c, ora);
  // tutto: per gli oggetti si sfumano anche i bianchi e i gruppi. Sui Germogli no: denti e occhi devono restare puliti.
  const sfuma = (c, tonda) => {
    const key = `${c}${tonda}`; if (fatti.has(key)) return fatti.get(key);
    const base = colore(c), nome = `${id}l${fatti.size}`, bianco = chiaro(c) > .9, su = mescola(base, o.sole, .36), giu = mescola(base, o.ombra, bianco ? .2 : .34);
    defs.push(tonda ? `<radialGradient id="${nome}" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="${su}"/><stop offset=".48" stop-color="${base}"/><stop offset="1" stop-color="${giu}"/></radialGradient>`
      : `<linearGradient id="${nome}" x1=".25" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${su}"/><stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="${giu}"/></linearGradient>`);
    fatti.set(key, `url(#${nome})`); return `url(#${nome})`;
  };
  defs.push(`<radialGradient id="${id}i" cx=".5" cy=".74" r=".62"><stop offset="0" stop-color="${mescola(colore(iride), '#ffffff', .12)}"/><stop offset=".5" stop-color="${mescola(ink, colore(iride), .38)}"/><stop offset="1" stop-color="${mescola(ink, '#05060c', .35)}"/></radialGradient>`,
    `<radialGradient id="${id}s"><stop offset="0" stop-color="${o.ombra}" stop-opacity=".62"/><stop offset=".55" stop-color="${o.ombra}" stop-opacity=".3"/><stop offset="1" stop-color="${o.ombra}" stop-opacity="0"/></radialGradient>`);
  let occhio = 0;
  const out = svg.replace(/<g class="occhio">|<\/?g\b[^>]*>|<(?:path|circle|ellipse|rect)\b[^>]*?\/>/g, (tag) => {
    // Si tiene il conto di quando si è dentro un occhio: lì il nero diventa un'iride.
    if (tag.startsWith('<g')) { if (tag === '<g class="occhio">') occhio = 1; else if (occhio) occhio++; const c = attr(tag, 'fill'); return tutto && !occhio && !attr(tag, 'opacity') && c !== ink && /^#[0-9a-f]{6}$/i.test(c ?? '') ? tag.replace(`fill="${c}"`, `fill="${sfuma(c, false)}"`) : tag; }
    if (tag === '</g>') { if (occhio) occhio--; return tag; }
    const fill = attr(tag, 'fill'), stroke = attr(tag, 'stroke'), wide = Number(attr(tag, 'stroke-width')), tonda = /^<(circle|ellipse)/.test(tag);
    let next = tag, extra = '';
    if (fill === '#000000' && tag.includes('class="ombra"')) return tag.replace('fill="#000000"', `fill="url(#${id}s)"`).replace('opacity=".28"', '');
    if (/^#[0-9a-f]{6}$/i.test(fill ?? '')) next = next.replace(`fill="${fill}"`, `fill="${fill === ink ? (occhio && tonda ? `url(#${id}i)` : ink) : occhio || attr(tag, 'opacity') || (!tutto && chiaro(fill) > .96) ? colore(fill) : sfuma(fill, tonda)}"`);
    if (/^#[0-9a-f]{6}$/i.test(stroke ?? '')) {
      next = next.replace(`stroke="${stroke}"`, `stroke="${stroke === ink ? ink : colore(stroke)}"`);
      if (stroke === ink && wide > 2.4 && wide < 3.6) next = next.replace(/stroke-width="[^"]*"/, `stroke-width="${Math.round(wide * 8) / 10}"`);
      // Un ramo o una zampa sono tubi: un filo di luce lungo il lato del sole basta a farli tondi.
      if (stroke !== ink && fill === 'none' && wide >= 4.5 && !attr(tag, 'opacity')) { const q = Math.round(wide * 2) / 10; extra = `<g transform="translate(-${q} -${q})">${next.replace(/stroke="[^"]*"/, `stroke="${o.sole}"`).replace(/stroke-width="[^"]*"/, `stroke-width="${Math.round(wide * 3) / 10}"`).replace('/>', ' opacity=".34"/>')}</g>`; }
    }
    return next + extra;
  });
  return { defs: defs.join(''), svg: out };
}
/** Lo stesso trattamento per un disegno qualunque: arredi, oggetti, fiori. */
let conta = 0;
export function illuminaSvg(svg, ora = 'giorno') {
  const r = illumina(svg, { id: `a${conta++}`, ora, ink: '#0a140f', iride: '#5a7a6a', tutto: true });
  return r.svg.replace(/(<svg\b[^>]*>)/, `$1<defs>${r.defs}</defs>`);
}
