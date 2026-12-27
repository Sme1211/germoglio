// Stampa 3D: sceglie il pezzo, mostra i colori che verranno davvero e salva il file 3MF. I conti stanno in comune/statuina.js.
import { drawGermoglio } from '/comune/draw.js';
import { casa } from '/casa.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PEZZI = {
  portachiavi: { nome: 'Portachiavi', testo: 'Medaglia a colori con l\'anello', alte: [45, 60, 75] },
  medaglia: { nome: 'Medaglia', testo: 'Piatta: da incollare, o con un magnete dietro', alte: [50, 70, 90] },
  statuina: { nome: 'Statuina', testo: 'Tutta tonda, in due metà da incollare, con il piedistallo', alte: [60, 80, 100] },
};
const BOX = [-40, -40, 320, 310]; // il riquadro del disegno: più largo del solito, per ciuffi e code
let chi = null, scelta = { pezzo: 'portachiavi', alto: 60, colori: 4 }, pronto = null, giro = 0, ui = null;

/** Il disegno diventa punti colorati, "scala" punti per ogni unità del disegno. */
async function punti(lato, [x, y, w, h], scala) {
  const svg = drawGermoglio(chi.genome, { stage: chi.stage, axes: chi.form?.axes ?? [], look: chi.look, stampa: lato }).replace(/viewBox="[^"]*"/, `viewBox="${x} ${y} ${w} ${h}" width="${Math.round(w * scala)}" height="${Math.round(h * scala)}"`);
  const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await img.decode();
  const c = document.createElement('canvas'); c.width = Math.round(w * scala); c.height = Math.round(h * scala); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return { rgba: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}
/** Dove comincia e dove finisce davvero il disegno. */
async function riquadro() {
  const { rgba, w, h } = await punti('fronte', BOX, 1); let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return [BOX[0] + x0 - 1, BOX[1] + y0 - 1, x1 - x0 + 3, y1 - y0 + 3];
}
const pausa = () => new Promise((r) => { setTimeout(r, 30); });
async function prepara() {
  const mine = ++giro; pronto = null; mostra('Preparo il pezzo'); await pausa();
  try {
    const S = await import('/comune/statuina.js'), { pezzo, alto, colori } = scelta, box = await riquadro(), mm = Math.max(0.25, alto / 240), scala = (alto / box[3] / mm) * 3, unico = colori === 1;
    const front = await punti('fronte', box, scala), palette = S.tavolozza(front.rgba, unico ? 3 : colori), margine = Math.ceil((pezzo === 'portachiavi' ? 12 : 4) / mm); if (mine !== giro) return;
    const grid = S.pulisci(S.celle(front.rgba, front.w, front.h, 3, palette, margine)); await pausa(); if (mine !== giro) return;
    let pezzi, nota;
    if (pezzo === 'statuina') {
      const back = await punti('retro', box, scala), b = S.pulisci(S.celle(back.rgba, back.w, back.h, 3, palette, margine)), specchio = { ...b, g: b.g.map((_, i) => b.g[i - (i % b.w) + b.w - 1 - (i % b.w)]) };
      const r = S.statuina(grid, specchio, palette, { mm, unico });
      pezzi = [{ nome: `${chi.name}, davanti`, parti: r.davanti }, { nome: `${chi.name}, dietro`, parti: r.dietro }, { nome: 'Piedistallo', parti: r.piedistallo }];
      nota = `Le due metà si stampano sdraiate, senza supporti, e si incollano.${r.perni ? ` Dentro ci sono ${r.perni === 1 ? 'un foro' : 'due fori'} per pezzetti di filamento da 1,75 mm: tengono tutto allineato.` : ''}${unico ? ' Con un filamento solo il viso è inciso.' : ' Attenzione: i colori cambiano a ogni strato, quindi si butta parecchio filamento. Con un colore solo si spreca molto meno.'}`;
    } else {
      const parti = S.medaglia(grid, palette, { mm, anello: pezzo === 'portachiavi', bordo: alto > 60 ? 2 : 1.6 });
      pezzi = [{ nome: chi.name, parti }]; nota = 'La base è di un colore solo e i colori stanno negli ultimi 0,6 mm: con strati da 0,2 sono tre strati, così si spreca poco filamento nei cambi.';
    }
    if (mine !== giro) return;
    const parti = pezzi.flatMap((p) => p.parti), lati = pezzi.map((p) => S.misure(p.parti).lati), grammi = Math.ceil(parti.reduce((n, p) => n + S.volume(p), 0) * 1.24);
    pronto = { S, pezzi, grid, palette: palette.map((c) => S.hex(c)), usati: [...new Set(parti.map((p) => S.hex(p.colore)))], nota, misura: `${lati[0].map((v) => v.toFixed(0)).join(' x ')} mm${pezzo === 'statuina' ? ' per metà' : ''}, ${pezzi.length > 1 ? `tra ${Math.round(grammi * 0.35)} e ${grammi} grammi di PLA, secondo il riempimento` : `circa ${grammi} grammi di PLA`}` };
    mostra();
  } catch (e) { console.error(e); if (mine === giro) mostra('Qualcosa è andato storto: prova un\'altra misura'); }
}
function mostra(attesa = '') {
  const p = PEZZI[scelta.pezzo], tasti = (nome, list, dire) => list.map((v) => `<button data-${nome}="${v}" aria-pressed="${scelta[nome] === v}">${dire(v)}</button>`).join('');
  $('stampa-corpo').innerHTML = `<div class="riga">${Object.entries(PEZZI).map(([k, x]) => `<button data-pezzo="${k}" aria-pressed="${k === scelta.pezzo}">${x.nome}</button>`).join('')}</div><p class="nota">${p.testo}</p>
    <canvas id="stampa-vista" width="1" height="1" role="img" aria-label="Come verrà ${esc(chi.name)}"></canvas>
    <p class="nota centro" role="status">${attesa ? `${attesa}...` : pronto.misura}</p>
    <h3>Altezza</h3><div class="riga">${tasti('alto', p.alte, (v) => `${v} mm`)}</div>
    <h3>Filamenti</h3><div class="riga">${tasti('colori', scelta.pezzo === 'statuina' ? [1, 2, 3, 4] : [2, 3, 4], (v) => (v === 1 ? 'Uno' : String(v)))}</div>
    ${pronto ? `<div class="filamenti">${pronto.usati.map((c) => `<span><i style="background:${c}"></i>${c}</span>`).join('')}</div><p class="nota">${pronto.nota}</p>` : ''}
    <div class="riga"><button class="si" data-salva ${pronto ? '' : 'disabled'}>Salva il file 3MF</button></div>
    <p class="nota">Si apre con Anycubic Slicer Next, OrcaSlicer o ElegooSlicer. Ogni colore è una parte con il suo nome: nello slicer si dà a ciascuna il suo filamento.</p>`;
  if (pronto) vista();
}
/** Le celle vere, con i colori dei filamenti: quello che si vede è quello che si stampa. */
function vista() {
  const { grid: { w, h, g }, palette } = pronto, c = $('stampa-vista'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h), rgb = palette.map((s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)));
  if (scelta.colori === 1) { const dark = rgb.reduce((a, v, i) => (v[0] + v[1] + v[2] < rgb[a][0] + rgb[a][1] + rgb[a][2] ? i : a), 0), one = pronto.usati[0]; rgb.forEach((_, i) => { rgb[i] = [1, 3, 5].map((j) => parseInt(one.slice(j, j + 2), 16) * (i === dark ? 0.6 : 1)); }); }
  for (let i = 0; i < g.length; i++) if (g[i] >= 0) { d.data.set(rgb[g[i]], i * 4); d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0);
}
async function salva() {
  const b = $('stampa-corpo').querySelector('[data-salva]'); b.disabled = true; b.textContent = 'Preparo il file'; await pausa();
  try { const bytes = await pronto.S.tremf(`${chi.name}, ${PEZZI[scelta.pezzo].nome.toLowerCase()}`, pronto.pezzi), nome = `${chi.name.normalize('NFD').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'germoglio'}-${scelta.pezzo}-${scelta.alto}mm.3mf`; const esito = await casa.salvaFile(nome, bytes); if (esito) ui.notice(esito); } catch (e) { console.error(e); ui.notice('Il file non si è salvato'); }
  b.disabled = false; b.textContent = 'Salva il file 3MF';
}
export function apriStampa(c) { chi = c; $('stampa-nome').textContent = `Stampa ${c.name}`; if (!$('stampa').open) $('stampa').showModal(); prepara(); }
/** hooks: { notice } */
export function setupStampa(hooks) {
  ui = hooks; $('chiudi-stampa').onclick = () => $('stampa').close(); $('stampa').addEventListener('close', () => { if ($('stampa').open) return; giro++; pronto = null; });
  $('stampa-corpo').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset; if ('salva' in s) return salva();
    if (s.pezzo) { const i = PEZZI[scelta.pezzo].alte.indexOf(scelta.alto); scelta = { pezzo: s.pezzo, alto: PEZZI[s.pezzo].alte[Math.max(0, i)], colori: s.pezzo === 'statuina' ? 1 : Math.max(3, scelta.colori) }; } else if (s.alto) scelta.alto = Number(s.alto); else if (s.colori) scelta.colori = Number(s.colori);
    prepara();
  };
}
