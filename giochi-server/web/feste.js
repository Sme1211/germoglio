// Le feste nel giardino: gli addobbi al loro posto, il regalo da aprire, i semi della serra.
import { ADDOBBI, accesi, fuoco, pacchettino } from '/feste-disegni.js';
import { drawGermoglio } from '/comune/draw.js';
import { compie } from '/comune/compleanno.js';
import { FESTE, festeDi } from '/comune/feste.js';
import { semeFesta } from '/comune/feste-semi.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let ui = null, aperto = null, visti = false;

/** Un seme della serra, visto da vicino e chiamato per nome. */
export const semeArt = (x) => drawGermoglio(x.genome, { stage: 0 }).replace('viewBox="0 24 240 234"', 'viewBox="42 104 156 152"');
export const semeDa = (x) => semeFesta(x.genome.mutation)?.nome ?? (x.genitori?.length === 2 ? `Da ${x.genitori[0]} e ${x.genitori[1]}` : x.genome.mutation ? 'Seme raro' : 'Selvatico');

/** Addobba il giardino per una festa, o lo rimette com'era. */
export function addobba(festa, ora = document.body.dataset.ora) {
  const box = $('feste'), key = `${festa}${ora}`; if (box.dataset.chi === key) return; box.dataset.chi = key;
  document.body.dataset.festa = festa ?? '';
  box.innerHTML = (ADDOBBI[festa]?.() ?? []).map((a) => { const y = Math.max(-0.06, a.y); return `<i style="left:${a.x * 100}%;top:${a.y <= -1 ? `calc(var(--su) * ${a.cielo * 1.5})` : `calc(var(--su) + (var(--giu) - var(--su)) * ${y}${a.su ? ` - var(--su) * ${a.su}` : ''})`};z-index:${Math.round(Math.max(0, y) * 100)};--w:${(a.largo * (0.74 + Math.max(0, y) * 0.26)).toFixed(3)}${a.giro !== undefined ? `;--giro:${a.giro}` : ''}">${accesi(a.d, a.giro === undefined ? ora : 'giorno')}</i>`; }).join('');
}
// Tutte le animazioni senza fine partono sullo stesso passo: cambiano insieme e lo schermo si ridisegna tre volte al secondo, non una per ciascuna.
const PASSO = 1000 / 3;
document.addEventListener('animationstart', (e) => { for (const a of e.target.getAnimations?.() ?? []) if (a.startTime !== null && a.effect.getTiming().iterations === Infinity) { const d = a.effect.getTiming().delay; a.startTime = Math.floor((a.startTime + d) / PASSO) * PASSO - d; } });
/** I fuochi di compleanno: a ogni apertura, una volta, sopra il giardino. */
const COLORI = [['#ffcf4d', '#ff8a5c'], ['#ff7a9a', '#ffc4d6'], ['#7fe0d0', '#d6fff4'], ['#b79bff', '#e9dcff'], ['#ffe9a8', '#ffcf4d']];
function spettacolo() {
  visti = true; const nome = ui.nome(); if (compie(ui.nascita(), Date.now())) ui.notice(`Buon compleanno${nome ? `, ${nome}` : ''}!`);
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const box = document.createElement('div'); box.id = 'fuochi'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({ length: 11 }, (_, i) => `<i style="left:${[24, 70, 47, 14, 84, 58, 33, 76, 20, 50, 66][i]}%;top:${[24, 16, 34, 40, 38, 12, 14, 30, 18, 22, 40][i]}%;--w:${[1, 0.8, 1.2, 0.7, 0.9][i % 5]};--da:${(i * 0.55).toFixed(2)}s">${fuoco(...COLORI[i % 5])}</i>`).join('');
  document.body.append(box); setTimeout(() => box.remove(), 8500);
}
/** A ogni giro d'orologio e a ogni notizia dal giardino. */
export function feste() {
  if (!ui) return;
  const oggi = festeDi(Date.now(), ui.nascita()); addobba(oggi.find((f) => ADDOBBI[f.festa])?.festa ?? null);
  if (!visti && !document.hidden && oggi[0]?.festa === 'compleanno' && ui.libero()) spettacolo();
  const doni = ui.ready() ? ui.state().serra?.semi.filter((x) => x.festa && !x.visto) ?? [] : [], dono = doni.find((x) => x.festa === 'compleanno') ?? doni[0], b = $('regalo'), chiave = dono?.chiave ?? '';
  if (b.dataset.chiave !== chiave) { b.dataset.chiave = chiave; b.innerHTML = dono ? `${pacchettino()}<span>Un regalo per te</span>` : ''; }
  b.hidden = !dono;
}
function apri() {
  const x = ui.state().serra?.semi.find((s) => s.chiave === $('regalo').dataset.chiave); if (!x) return;
  aperto = x.chiave; const nome = FESTE[x.festa]?.nome ?? 'compleanno';
  $('dono-corpo').innerHTML = `<div class="dono-seme">${semeArt(x)}</div><h2 id="dono-titolo">${esc(x.nome)}</h2><p><b>Seme rarissimo</b> di ${esc(nome)} ${x.anno}. Ce ne sono sei, uno per ogni anno: questo è tuo per sempre.</p><p class="nota">Nella serra non occupa posto e ti aspetta quanto vuoi.</p>`;
  $('dono').querySelector('.errore').textContent = ''; $('dono').showModal();
}
/** hooks: { state, api, ready, pianta(chiave), libero, nascita, nome, notice } */
export function setupFeste(hooks) {
  ui = hooks;
  const chiudi = async (poi) => { const chiave = aperto; try { await ui.api('/api/serra', { fa: 'visto', chiave }); } catch (e) { $('dono').querySelector('.errore').textContent = e.message; return; } $('dono').close(); feste(); poi?.(chiave); };
  $('regalo').onclick = () => { if (ui.libero()) apri(); };
  $('dono-pianta').onclick = () => chiudi(ui.pianta); $('dono-serra').onclick = () => chiudi();
  document.addEventListener('visibilitychange', () => { if (document.hidden) visti = false; else feste(); });
  feste();
}
