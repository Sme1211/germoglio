// Viaggi, desideri, traguardi e ricordi: una finestra sola con quattro voci in basso, come i luoghi della cura.
// Le regole stanno in comune/viaggi.js e comune/desideri.js; qui ci sono la mappa, i pannelli e i gesti.
import { CIBI, POCO } from '/comune/cura.js';
import { OSPITI } from '/comune/ospiti.js';
import { METE, RICORDI, controlla, durata, gradito, merendaDi } from '/comune/viaggi.js';
import { momento } from '/comune/sole.js';
import { precipita } from '/meteo.js';
import { veduta } from '/paesaggio.js';
import { accesa } from '/accese.js';
import { tone } from '/giochi.js';
import { semeArt, semeDa } from '/feste.js';
import { manca } from '/luoghi.js';
import { GOCCIA, SEMI, VERDURE } from '/luoghi-disegni.js';
import { COPPA, RICORDO, SEGNO, ZAINO } from '/viaggi-disegni.js';
import { ABITI } from '/comune/guardaroba.js';
import { abitoSolo } from '/comune/abiti.js';
import { ospiteQui, quaderno, saluta, scena, vaiDaOspite } from '/ospiti.js';
import { ZAMPE } from '/ospiti-disegni.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const VOCI = { viaggi: 'Viaggi', desideri: 'Desideri', ospiti: 'Ospiti', traguardi: 'Traguardi', ricordi: 'Ricordi' };
/** Dove stanno i posti sulla mappa, in percentuale della scena. */
const POSTI = { prato: [24, 72], bosco: [70, 56], lago: [27, 38], vetta: [73, 16] };
const SENTIERO = 'M10 104C18 90 28 84 24 72S52 64 70 56S62 42 27 38S50 22 73 16';
const ora = (t) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const giorno = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
/** Con l'articolo davanti: il 3 maggio, l'8 maggio, l'11 maggio. */
const ilGiorno = (t) => `${[8, 11].includes(new Date(t).getDate()) ? 'l\'' : 'il '}${giorno(t)}`;
const gocce = (n) => `<span class="gocce">${n}${GOCCIA}</span>`;

let chiacchiere = 0;
let ui = null, voce = 'viaggi', meta = null, chi = null, merenda = null, aperto = null, guardato = null, fatto = {}, occupato = false;
const v = () => ui.state().viaggi, d = () => ui.state().desideri;
const tutti = () => ui.state().creatures;
const trova = (id) => tutti().find((c) => c.id === id);
const nota = (...f) => f.forEach((x, i) => setTimeout(() => tone(x, 0.2, 0.12), i * 90));
/** Lo stato dei viaggi come lo vuole controlla(): la pagina ne riceve una versione da guardare. */
const regole = () => ({ via: Object.fromEntries(v().via.map((x) => [x.id, x])), zaini: v().zaini, fatti: Object.fromEntries(v().mete.map((m) => [m.k, m.fatti])) });
/** Perché adesso non può partire, o vuoto. */
function perche(c, m) { try { controlla(regole(), c, m, { qui: ui.near(c), dorme: c.dorme, bisogni: c.bisogni ?? {}, poco: POCO }); return ''; } catch (e) { return e.message; } }

/** Dov'è chi è in viaggio e quando torna. Serve anche alla scheda del giardino e ai trasferimenti. */
export function dovViaggia(stato, c) {
  const x = c.place.id === 'viaggio' && stato.viaggi?.via.find((y) => y.id === c.id);
  return x ? `${METE[x.meta].a}, torna alle ${ora(x.a)}` : '';
}
/** Il desiderio di oggi di uno di loro, se non è già esaudito. */
export const desiderioDi = (stato, id) => stato.desideri?.oggi.find((x) => x.id === id && !x.fatto) ?? null;

async function agisci(path, a) {
  if (!ui.ready()) { $('viaggi').close(); ui.enter(); return null; }
  if (occupato) return null; occupato = true;
  try { return await ui.api(path, a); } catch (e) { errore(e.message); return null; } finally { occupato = false; }
}
let zitto = null;
function errore(t) { clearTimeout(zitto); $('viaggi-errore').textContent = t; zitto = setTimeout(() => { $('viaggi-errore').textContent = ''; }, 4500); }

// ---------- la pagina ----------
/** Si riscrive solo quello che è cambiato: lo scorrimento e il tasto scelto restano dove sono. */
function metti(id, html) {
  if (fatto[id] === html) return; fatto[id] = html;
  const el = $(id), a = document.activeElement, chiave = (x) => JSON.stringify({ ...x.dataset }), era = el.contains(a) ? chiave(a) : null, sx = [...el.querySelectorAll('.scorre')].map((x) => x.scrollLeft);
  el.innerHTML = html;
  if (era) [...el.querySelectorAll('button')].find((b) => chiave(b) === era)?.focus();
  el.querySelectorAll('.scorre').forEach((x, i) => { x.scrollLeft = sx[i] ?? 0; });
}
function disegna() {
  if (!$('viaggi').open) return;
  const stato = ui.state(), rugiada = stato.cura?.rugiada ?? 0;
  $('viaggi').dataset.voce = aperto ? 'zaino' : voce === 'ospiti' && !ospiteQui() ? 'quaderno' : voce;
  metti('viaggi-alto', `<button data-v="chiudi">Giardino</button><h2>${aperto ? 'Lo zaino' : VOCI[voce]}</h2><b class="rugiada" aria-label="Rugiada: ${rugiada} gocce">${GOCCIA}${rugiada.toLocaleString('it-IT')}</b>`);
  const vecchio = !stato.viaggi || !stato.desideri;
  metti('viaggi-mappa', vecchio ? '' : aperto ? tornato() : voce === 'viaggi' ? mappa() : voce === 'desideri' ? riuniti() : voce === 'ospiti' ? scena() : '');
  metti('viaggi-piano', vecchio ? '<p class="nota">Il server di casa è di una versione più vecchia: aggiornalo per viaggi, desideri e traguardi.</p>' : aperto ? pianoZaino() : PIANI[voce]());
  const conta = vecchio ? {} : { viaggi: v().zaini.length, desideri: 0, traguardi: d().traguardi.filter((t) => t.pronto).length };
  metti('viaggi-voci', Object.entries(VOCI).map(([k, nome]) => `<button data-voce="${k}" ${k === voce && !aperto ? 'aria-current="page"' : ''} data-attese="${conta[k] || ''}">${accesa(DISEGNO[k])}<span>${nome}</span></button>`).join(''));
  panorama();
}
const DISEGNO = { viaggi: ZAINO, desideri: RICORDO.soffione, ospiti: ZAMPE, traguardi: COPPA, ricordi: RICORDO.conchiglia };
function panorama() {
  const box = $('viaggi-fondo').querySelector('.veduta'); if (!box || !$('viaggi').open || !$('viaggi-scena').clientHeight) return;
  const w = ui.state().weather, luce = momento(Date.now(), ui.dove());
  $('viaggi').dataset.ora = luce;
  veduta(box, { ora: luce, tempo: w?.condition, afa: w?.hot, casa: -9, stagno: -9 }, 4); precipita($('viaggi-fondo').querySelector('.meteo'), w, luce, 0.5);
}

// ---------- la mappa ----------
function mappa() {
  const via = v().via.map((x) => ({ ...x, c: trova(x.id) })).filter((x) => x.c);
  return `<svg class="sentiero" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${SENTIERO}"/><path d="${SENTIERO}"/></svg>${v().mete.map(({ k, mancano: n }) => {
    const [x, y] = POSTI[k], qui = via.filter((z) => z.meta === k);
    return `<button class="posto" data-meta="${k}" style="left:${x}%;top:${y}%" aria-pressed="${k === meta}" ${n ? 'data-chiuso' : ''}><i>${SEGNO[n ? 'chiuso' : k]}</i><span>${METE[k].nome}</span>${qui.length ? `<em aria-hidden="true">${qui.map((z) => ui.art(z.c, { wear: null })).join('')}</em>` : ''}</button>`;
  }).join('')}`;
}
/** Chi ha chiesto qualcosa oggi, in fila sul prato. */
function riuniti() {
  const l = d().oggi.map((x) => trova(x.id)).filter(Boolean);
  return `<div class="riuniti">${l.map((c) => `<div>${ui.art(c)}<b>${esc(c.name)}</b></div>`).join('')}</div>`;
}
function tornato() { const c = trova(aperto.id); return c ? `<div class="riuniti uno"><div>${ui.art(c, { mood: 'felice' })}<i>${accesa(ZAINO)}</i></div></div>` : ''; }

const figura = (k, preso) => `<div class="ricordo${preso ? '' : ' ignoto'}">${preso ? accesa(RICORDO[k]) : RICORDO[k]}<b>${preso ? RICORDI[k].nome : '?????'}</b></div>`;
const PIANI = {
  viaggi() {
    const s = v(), adulti = tutti().filter((c) => c.stage === 3 && (ui.near(c) || c.place.id === 'viaggio')), now = Date.now();
    const zaini = s.zaini.map((x) => `<div class="tornato">${accesa(ZAINO)}<p><b>${esc(x.nome)} è tornat${trova(x.id)?.sex === 'femmina' ? 'a' : 'o'}</b><br>Era ${METE[x.meta].a}.</p><button class="si" data-zaino="${esc(x.id)}">Apri lo zaino</button></div>`).join('');
    const via = s.via.map((x) => ({ ...x, c: trova(x.id) })).filter((x) => x.c).map((x) => `<div class="tornato">${ui.art(x.c, { wear: null })}<p><b>${esc(x.c.name)} è ${METE[x.meta].a}</b><br>Torna alle ${ora(x.a)}, fra ${manca(Math.max(60_000, x.a - now))}.</p><button data-richiama="${esc(x.id)}">Richiama</button></div>`).join('');
    const m = METE[meta], chiuso = s.mete.find((x) => x.k === meta).mancano, qui = Object.keys(RICORDI).filter((k) => RICORDI[k].meta === meta);
    const riporta = `<h4>Può riportare</h4><div class="griglia quattro">${qui.map((k) => figura(k, s.ricordi[k])).join('')}</div><p class="nota">E poi verdura e semi per l'orto, rugiada e, qualche volta, un seme di Germoglio.</p>`;
    if (chiuso) return `${zaini}${via}<h3>${m.nome}</h3><p>${chiuso === 1 ? 'Serve ancora un viaggio' : `Servono ancora ${chiuso} viaggi`} per conoscere la strada.</p>${riporta}`;
    if (!adulti.length) return `${zaini}${via}<h3>${m.nome}</h3><p>Per viaggiare bisogna essere cresciuti: appena uno dei tuoi diventa adulto può partire.</p>${riporta}`;
    const no = Object.fromEntries(adulti.map((c) => [c.id, perche(c, meta)]));
    if (!chi || no[chi] !== '') chi = adulti.filter((c) => !no[c.id]).sort((a, b) => gradito(b.genome, meta) - gradito(a.genome, meta))[0]?.id ?? null;
    const c = chi && trova(chi), cibi = Object.keys(CIBI).filter((k) => ui.state().cura.dispensa[k]); if (merenda && !cibi.includes(merenda)) merenda = null;
    return `${zaini}${via}<h3>${m.nome}</h3><p>${c ? `Con ${esc(c.name)} ci vogliono ${dura(durata(c.genome, meta))}. ` : ''}${m.piace}.</p>
      <div class="griglia tre" role="group" aria-label="Chi parte">${adulti.map((x) => `<button class="carta-chi" data-chi="${esc(x.id)}" aria-pressed="${x.id === chi}" ${no[x.id] ? 'disabled' : ''}>${ui.art(x, { wear: null })}<b>${esc(x.name)}</b><small>${esc(no[x.id] ? corto(x) : gradito(x.genome, meta) ? 'Non vede l\'ora' : x.characterName)}</small></button>`).join('')}</div>
      ${c && cibi.length ? `<h4>Merenda per la strada, se vuoi</h4><div class="scorre">${cibi.map((k) => `<button class="cosa" data-merenda="${k}" aria-pressed="${merenda === k}">${accesa(VERDURE[k])}<b>${CIBI[k].nome}</b><small>${ui.state().cura.dispensa[k]}</small></button>`).join('')}</div><p class="nota">${merenda ? (merendaDi(c.genome, merenda) === 2 && c.assaggi?.[merenda] > 0 ? 'Il suo piatto preferito: troverà due cose in più.' : 'Con la pancia piena troverà qualcosa in più.') : 'Chi parte con la merenda trova qualcosa in più.'}</p>` : ''}
      <button class="si largo" data-v="parti" ${c ? '' : 'disabled'}>${c ? `Buon viaggio, ${esc(c.name)}` : 'Adesso non può partire nessuno'}</button>${riporta}`;
  },
  desideri() {
    const l = d().oggi, fatti = l.filter((x) => x.fatto).length;
    if (!l.length) return '<h3>Ancora nessun desiderio</h3><p>Quando un seme diventa germoglio comincia a chiedere piccole cose, al massimo tre al giorno in tutto il giardino.</p>';
    return `${l.map((x) => { const c = trova(x.id); return c ? `<div class="desiderio${x.fatto ? ' fatto' : ''}">${ui.art(c, { wear: null })}<p><b>${esc(c.name)}</b><br>${esc(x.testo)}${x.n > 1 && !x.fatto ? `, ${x.fatti} di ${x.n}` : ''}</p>${x.fatto ? '<strong>Fatto</strong>' : `<button data-vai="${esc(x.id)}">Vai</button>`}${gocce(x.dai)}</div>` : ''; }).join('')}
      ${l.length === 3 ? `<p class="insieme">${fatti === 3 ? `Tutti e tre: ${d().tutti} gocce in più` : `Se li esaudisci tutti e tre, ${d().tutti} gocce in più`}</p>` : ''}<p class="nota">Domani ne arrivano di nuovi. Se salti un giorno non perdi niente.</p>`;
  },
  ospiti: () => quaderno(),
  traguardi: () => `<div class="griglia larghe">${[...d().traguardi].sort((a, b) => b.pronto - a.pronto || a.finito - b.finito).map((t) => `<div class="traguardo${t.pronto ? ' pronto' : ''}"><b>${t.nome}</b><span class="livelli" role="img" aria-label="Livello ${t.livello} di ${t.livelli}">${Array.from({ length: t.livelli }, (_, i) => `<i${i < t.livello ? ' class="si"' : ''}></i>`).join('')}</span><p>${esc(t.testo)}</p>
      ${t.finito ? '<p class="finito">Completato</p>' : t.pronto ? `<button class="si" data-premio="${t.k}" data-livello="${t.livello + 1}">Ritira ${gocce(t.dai)}</button>` : `<progress max="${t.su}" value="${t.a}" aria-label="${t.nome}"></progress><p class="conta"><span>${t.a.toLocaleString('it-IT')} su ${t.su.toLocaleString('it-IT')}</span>${gocce(t.dai)}</p>`}</div>`).join('')}</div>`,
  ricordi() {
    const s = v(), avuti = Object.keys(s.ricordi).length, k = guardato && s.ricordi[guardato] ? guardato : null, r = k && s.ricordi[k];
    return `<p>${avuti} su ${Object.keys(RICORDI).length}. ${avuti ? 'Tocca un ricordo per rileggere la sua storia.' : 'La mensola aspetta il primo viaggio.'}</p>
      ${Object.keys(METE).map((m) => `<h4>${METE[m].nome}</h4><div class="mensola">${Object.keys(RICORDI).filter((x) => RICORDI[x].meta === m).map((x) => (s.ricordi[x] ? `<button data-ricordo="${x}" aria-pressed="${x === k}" aria-label="${esc(RICORDI[x].nome)}">${accesa(RICORDO[x])}</button>` : `<span class="ignoto" role="img" aria-label="Da trovare">${RICORDO[x]}</span>`)).join('')}</div>${k && RICORDI[k].meta === m ? `<div class="didascalia" role="status"><b>${esc(RICORDI[k].nome)}</b><p>${esc(RICORDI[k].testo)}. ${r.da ? `Trovato da ${esc(r.da)} ${ilGiorno(r.at)}` : `Trovato ${ilGiorno(r.at)}`}${r.n > 1 ? (r.n === 2 ? ', e un\'altra volta' : `, e altre ${r.n - 1} volte`) : ''}.</p></div>` : ''}`).join('')}
      ${s.diario.length ? `<h3>Diario di viaggio</h3>${s.diario.slice(0, 12).map((p) => `<article><b>${esc(p.nome)}, ${METE[p.meta].nome}</b><small>${giorno(p.at)}</small><p>${esc(p.storia)}</p></article>`).join('')}` : ''}`;
  },
};
/** Quanto dura, detto come si parla: mezz'ora in più o in meno non conta. */
function dura(ms) { const m = Math.round(ms / 900_000) * 15, h = Math.floor(m / 60), r = m % 60, t = h === 1 ? 'un\'ora' : `${h} ore`; return !h ? `${m} minuti` : r === 0 ? t : r === 30 ? `${t} e mezza` : `${t} e ${r === 15 ? 'un quarto' : 'tre quarti'}`; }
/** Il motivo in due parole, per la carta di chi non può partire. */
function corto(c) { return c.place.id === 'viaggio' ? 'È in viaggio' : v().zaini.some((x) => x.id === c.id) ? 'Ha lo zaino da aprire' : v().via.length >= v().massimo ? 'Aspetta il suo turno' : c.dorme ? 'Sta dormendo' : c.bisogni?.linfa < POCO ? 'Ha fame' : c.bisogni?.riposo < POCO ? 'Ha sonno' : 'Adesso no'; }

function pianoZaino() {
  const COSE = {
    ricordo: (y) => [accesa(RICORDO[y.cosa]), RICORDI[y.cosa].nome, y.nuovo ? 'Nuovo sulla mensola' : `Doppione: ${y.n} gocce`], semi: (y) => [accesa(SEMI(y.cosa)), `Semi di ${CIBI[y.cosa].nome.toLowerCase()}`, `${y.n}`],
    abito: (y) => [accesa(abitoSolo(y.cosa)), ABITI[y.cosa].nome, 'Nuovo nel guardaroba'], cibo: (y) => [accesa(VERDURE[y.cosa]), CIBI[y.cosa].nome, `${y.n} in dispensa`], rugiada: (y) => [GOCCIA, 'Rugiada', `${y.n} gocce`],
    germoglio: (y) => { const s = ui.state().serra?.semi.find((x) => x.chiave === y.cosa); return [s ? semeArt(s) : accesa(SEMI('zucca')), 'Un seme di Germoglio', s ? semeDa(s) : 'È nella serra']; },
  };
  return `<h3>${esc(aperto.nome)} racconta</h3><p class="storia">${esc(aperto.storia)}</p><div class="griglia tre trovate">${aperto.cose.map((y, i) => { const [a, b, c] = COSE[y.tipo](y); return `<div class="${y.nuovo || y.tipo === 'germoglio' ? 'nuovo' : ''}" style="--i:${i}">${a}<b>${esc(b)}</b><small>${esc(c)}</small></div>`; }).join('')}</div><button class="si largo" data-v="riponi">Metti tutto a posto</button>`;
}

// ---------- i gesti ----------
const run = {
  chiudi: () => $('viaggi').close(), riponi: () => { aperto = null; },
  async parti() {
    const r = await agisci('/api/viaggi', { fa: 'parti', id: chi, meta, ...(merenda && { merenda }) }); if (!r) return;
    nota(392, 494, 587); ui.notice(`Buon viaggio, ${trova(chi)?.name ?? ''}: torna alle ${ora(r.torna)}`); chi = null; merenda = null;
  },
};
async function tocco(e) {
  const b = e.target.closest('button'); if (!b || !$('viaggi').contains(b)) return;
  const x = b.dataset; clearTimeout(zitto); $('viaggi-errore').textContent = '';
  if (x.v) await run[x.v]();
  else if (x.voce) { voce = x.voce; aperto = null; $('viaggi-piano').scrollTop = 0; }
  else if (x.meta) { meta = x.meta; aperto = null; }
  else if (x.chi) chi = x.chi;
  else if (x.merenda) merenda = merenda === x.merenda ? null : x.merenda;
  else if (x.ricordo) guardato = guardato === x.ricordo ? null : x.ricordo;
  else if (x.richiama) { const c = trova(x.richiama); if (b.dataset.sicuro === undefined) { b.dataset.sicuro = ''; b.textContent = 'Sicuro?'; errore(`${c.name} torna subito, ma nello zaino avrà solo un po' di rugiada`); return; } await agisci('/api/viaggi', { fa: 'torna', id: x.richiama }); }
  else if (x.zaino) { const z = v().zaini.find((y) => y.id === x.zaino), r = await agisci('/api/viaggi', { fa: 'zaino', id: x.zaino, sorte: z?.sorte }); if (r) { aperto = { ...r, id: x.zaino }; $('viaggi-piano').scrollTop = 0; nota(523, 659, 784); } }
  else if (x.premio) { const r = await agisci('/api/desideri', { quale: x.premio, livello: Number(x.livello) }); if (r) { nota(587, 740, 880); ui.notice(`${r.dai} gocce di rugiada`); } }
  else if (x.saluta !== undefined) { const r = await saluta(), q = ospiteQui(); if (!r && q?.salutato) errore(OSPITI[q.k].dice[chiacchiere++ % 3]); }
  else if (x.guarda !== undefined) { $('viaggi').close(); return vaiDaOspite(); }
  else if (x.vai) return porta(d().oggi.find((y) => y.id === x.vai));
  disegna();
}
const LUOGHI = { cibo: 'orto', raccolto: 'orto', bagno: 'stagno', nanna: 'nido', tisana: 'radura' };
/** Dal desiderio al posto giusto per esaudirlo. */
function porta(x) {
  if (!x) return;
  const c = trova(x.id);
  if (x.tipo === 'viaggio') { voce = 'viaggi'; meta = x.cosa; chi = x.id; return apriViaggi('viaggi'); }
  if (c && !ui.near(c)) return errore(`${c.name} non è qui: aspetta che torni`);
  $('viaggi').close();
  if (LUOGHI[x.tipo]) return ui.luogo(x.id, LUOGHI[x.tipo]);
  if (x.tipo === 'gioco' || x.tipo === 'punti') return ui.gioca(c);
  ui.scegli(x.id);
}
export const portaDesiderio = (id) => porta(desiderioDi(ui.state(), id));

export function apriViaggi(dove = '') {
  if (!ui.ready()) return ui.enter();
  const s = ui.state().viaggi;
  if (dove) voce = dove; else if (s?.zaini.length) voce = 'viaggi'; else if (ospiteQui() && !ospiteQui().salutato) voce = 'ospiti';
  if (s && (!meta || !METE[meta])) meta = [...s.mete].reverse().find((m) => !m.mancano)?.k ?? 'prato';
  if (!$('viaggi').open) { fatto = {}; aperto = null; $('viaggi-fondo').innerHTML = '<div class="veduta"></div><div class="meteo"></div>'; $('viaggi').showModal(); $('viaggi-piano').scrollTop = 0; }
  disegna();
}
/** A ogni cambio del giardino: si dice chi è tornato e quale desiderio è stato esaudito. */
let prima = null;
export function aggiornaViaggi() {
  const s = ui.state(); if (!s.viaggi || !s.desideri) return disegna();
  const ora = { giorno: s.desideri.giorno, fatti: s.desideri.oggi.filter((x) => x.fatto).map((x) => x.id), zaini: s.viaggi.zaini.map((x) => x.sorte) };
  if (prima && prima.giorno === ora.giorno) {
    const x = s.desideri.oggi.find((y) => ora.fatti.includes(y.id) && !prima.fatti.includes(y.id)), tutti3 = ora.fatti.length === 3;
    if (x) ui.notice(`${trova(x.id)?.name ?? ''}: desiderio esaudito, ${x.dai + (tutti3 ? s.desideri.tutti : 0)} gocce`);
  }
  const z = prima && s.viaggi.zaini.find((y) => !prima.zaini.includes(y.sorte)); if (z) ui.notice(`${z.nome} è di nuovo a casa, con lo zaino da aprire`);
  prima = ora; ui.badge(s.viaggi.zaini.length + s.desideri.traguardi.filter((t) => t.pronto).length + (ospiteQui() && !ospiteQui().salutato ? 1 : 0)); disegna();
}
/** hooks: { state, near, art, api, ready, enter, notice, badge(n), dove(), luogo(id, dove), gioca(c), scegli(id) } */
export function setupViaggi(hooks) {
  ui = hooks; let cambia = null;
  new ResizeObserver(() => { clearTimeout(cambia); cambia = setTimeout(panorama, 120); }).observe($('viaggi-scena'));
  $('viaggi').addEventListener('click', tocco);
  setInterval(() => { if ($('viaggi').open && !document.hidden) disegna(); }, 20_000);
}
