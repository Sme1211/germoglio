// I luoghi della cura: orto, stagno, nido, radura, serra e mercatino. Le regole stanno in comune/cura.js, qui ci sono scene e gesti.
import { illuminaSvg } from '/comune/luce.js';
import { precipita } from '/meteo.js';
import { stagione, veduta } from '/paesaggio.js';
import { ARREDI, BISOGNI, CIBI, NOMI_BISOGNI, POCO, TISANE, dovArredo } from '/comune/cura.js';
import { ABITI } from '/comune/guardaroba.js';
import { abitoSolo } from '/comune/abiti.js';
import { occupato as occupatoArredi, stileArredo, veste } from '/disponi.js';
import { say } from '/comune/voice.js';
import { tone } from '/giochi.js';
import { accesa } from '/accese.js';
import { ARREDO, FONDALI } from '/arredi-disegni.js';
import { semeArt, semeDa } from '/feste.js';
import { BISOGNO, GOCCIA, MACCHIE, SEMI, VERDURE, VOCI_LUOGHI, pianta, tisana } from '/luoghi-disegni.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NOMI = { orto: 'Orto', stagno: 'Stagno', nido: 'Nido', radura: 'Radura', serra: 'Serra', mercatino: 'Mercatino' };
const DOVE = { linfa: 'orto', freschezza: 'stagno', riposo: 'nido', allegria: 'radura' };
const calm = matchMedia('(prefers-reduced-motion:reduce)');

let ui = null, luogo = 'orto', chi = null, ripiano = 'dispensa', seme = null, fatto = {}, occupato = false;
const cura = () => ui.state().cura;
const lista = () => ui.state().creatures.filter(ui.near);
const lui = () => lista().find((c) => c.id === chi) ?? null;
const notte = () => { const h = new Date().getHours(); return h >= 22 || h < 7; };

/** Quanto manca, detto corto. */
export function manca(ms) { const m = Math.ceil(ms / 60_000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; }
async function agisci(a, dove = '/api/cura') {
  if (!ui.ready()) { $('luogo').close(); ui.enter(); return null; }
  if (occupato) return null; occupato = true;
  try { return await ui.api(dove, a); } catch (e) { errore(e.message); return null; } finally { occupato = false; }
}
let zitto = null;
function errore(t) { clearTimeout(zitto); $('luogo-errore').textContent = t; zitto = setTimeout(() => { $('luogo-errore').textContent = ''; }, 4500); }
function dice(testo) { const n = $('luogo-nuvola'); n.textContent = testo; n.hidden = false; clearTimeout(n.via); n.via = setTimeout(() => { n.hidden = true; }, 3200); }
function salta() { const e = $('luogo-lui'); e.classList.remove('salta'); void e.offsetWidth; e.classList.add('salta'); }
const nota = (...f) => f.forEach((x, i) => setTimeout(() => tone(x, 0.2, 0.12), i * 90));

// ---------- la pagina ----------
/** Le quattro barre, uguali qui e nella scheda del giardino. */
export const barre = (c) => `<div class="bisogni" role="group" aria-label="Come sta">${BISOGNI.map((k) => `<button data-bisogno="${k}" aria-label="${NOMI_BISOGNI[k]}: ${c.bisogni[k]} per cento">${BISOGNO[k]}<span class="barra${c.bisogni[k] < POCO ? ' poco' : ''}"><i style="width:${c.bisogni[k]}%"></i></span></button>`).join('')}</div>`;
export const macchie = (c) => (c.bisogni?.freschezza < 45 ? `<i class="macchie" style="opacity:${((55 - c.bisogni.freschezza) / 45).toFixed(2)}">${MACCHIE}</i>` : '');
export const doveVa = (bisogno) => DOVE[bisogno];

function disegna() {
  if (!$('luogo').open) return;
  if (!lui()) chi = lista()[0]?.id ?? null;
  const c = lui(), k = cura(); if (!c) return $('luogo').close();
  const dorme = c.dorme || (luogo === 'nido' && notte());
  Object.assign($('luogo').dataset, { luogo, ora: notte() ? 'notte' : 'giorno' });
  metti('luogo-alto', `<button data-l="chiudi">Giardino</button><h2>${NOMI[luogo]}</h2><b class="rugiada" aria-label="Rugiada: ${k.rugiada} gocce">${GOCCIA}${k.rugiada.toLocaleString('it-IT')}</b>`);
  metti('luogo-bisogni', barre(c));
  const ora = document.body.dataset.ora, luce = luogo === 'nido' ? (dorme ? 'notte' : 'sera') : ora;
  // Il fondale si prepara una volta per luogo e per ora: rifarlo ogni volta ridipingerebbe tutto il paesaggio.
  const anno = stagione(new Date()); metti('luogo-fondo', fondi[luogo + luce + anno] ??= `<div class="veduta" data-luogo="${luogo}" data-luce="${luce}"></div><div class="meteo"></div>${illuminaSvg(FONDALI[luogo](anno), luce)}<div class="meteo"></div>`);
  const art = `${ui.art(c, { sleep: dorme, wear: null, luce })}${macchie(c)}`;
  metti('luogo-corpo', art);
  metti('luogo-davanti', luogo === 'stagno' ? '<i class="acqua"></i>' : luogo === 'nido' ? FONDALI.paglia : '');
  const altri = lista().length > 1;
  metti('luogo-nome', `${altri ? '<button data-l="prima" aria-label="Quello prima">&lsaquo;</button>' : ''}<b>${esc(c.name)}</b>${altri ? '<button data-l="dopo" aria-label="Quello dopo">&rsaquo;</button>' : ''}`);
  metti('luogo-piano', PIANI[luogo](c, k));
  metti('luogo-voci', Object.keys(NOMI).map((x) => `<button data-luogo="${x}" ${x === luogo ? 'aria-current="page"' : ''}>${accesa(VOCI_LUOGHI[x])}<span>${NOMI[x]}</span></button>`).join(''));
  panorama();
}
const fondi = {};
/** Al nido e in serra piove fuori: il tempo passa dietro. Negli altri luoghi si sta all'aperto, e dietro resta solo l'arcobaleno. */
const COPERTI = ['nido', 'serra'];
/** Il paesaggio si dipinge per ultimo, quando il ripiano ha già preso il suo posto e la scena ha la sua altezza vera. */
function panorama() {
  const box = $('luogo-fondo').querySelector('.veduta'); if (!box || !$('luogo').open) return;
  veduta(box, { ora: box.dataset.luce, tempo: ui.state().weather?.condition, afa: ui.state().weather?.hot, casa: luogo === 'mercatino' ? 0.62 : -9, stagno: -9 }, Object.keys(NOMI).indexOf(luogo) + 1);
  const w = ui.state().weather, [dietro, davanti] = $('luogo-fondo').querySelectorAll('.meteo'), coperto = COPERTI.includes(luogo), arco = w?.wonder === 'arcobaleno';
  precipita(dietro, coperto ? w : arco ? { wonder: w.wonder } : null, box.dataset.luce, 0.5); precipita(davanti, coperto ? null : { ...w, wonder: arco ? null : w?.wonder }, box.dataset.luce, 0.5);
}
/** Si riscrive solo quello che è cambiato: così lo scorrimento e il tasto scelto restano dove sono. */
function metti(id, html) {
  if (fatto[id] === html) return; fatto[id] = html;
  const el = $(id), a = document.activeElement, dove = el.contains(a) ? chiave(a) : null, sx = el.querySelector('.scorre')?.scrollLeft;
  el.innerHTML = html;
  if (dove) [...el.querySelectorAll('button')].find((b) => chiave(b) === dove)?.focus();
  if (sx) { const s = el.querySelector('.scorre'); if (s) s.scrollLeft = sx; }
}
const chiave = (el) => JSON.stringify({ ...el.dataset });

const conta = (n) => `<small>${n}</small>`;
const PIANI = {
  orto(c, k) {
    const now = Date.now(), letti = k.orto.map((p, i) => {
      if (!p) return `<button data-posto="${i}" aria-label="Posto libero">${accesa(pianta(null, 0))}<span>${seme ? 'Semina qui' : 'Libero'}</span></button>`;
      const x = CIBI[p.seme], resta = p.pronta - now;
      return `<button data-posto="${i}" class="${resta <= 0 ? 'matura' : ''}">${accesa(pianta(p.seme, resta <= 0 ? 1 : Math.min(0.95, Math.round(((now - p.at) / (p.pronta - p.at)) * 20) / 20), p.acqua))}<span>${resta <= 0 ? 'Raccogli' : manca(resta)}</span><em>${esc(x.nome)}${resta > 0 && !p.acqua ? ': ha sete' : ''}</em></button>`;
    }).join('');
    const semi = Object.keys(CIBI).filter((x) => k.semi[x]), cibi = Object.keys(CIBI).filter((x) => k.dispensa[x]);
    if (!semi.includes(seme)) seme = null;
    const cuore = (x) => (c.assaggi[x] > 0 ? '<i class="gusto si" title="Lo adora"></i>' : c.assaggi[x] < 0 ? '<i class="gusto" title="Non gli va"></i>' : '');
    return `<div class="orto">${letti}</div>
      <div class="riga schede"><button data-ripiano="dispensa" aria-pressed="${ripiano === 'dispensa'}">Dispensa</button><button data-ripiano="semi" aria-pressed="${ripiano === 'semi'}">Semi</button></div>
      ${ripiano === 'semi'
    ? (semi.length ? `<div class="scorre">${semi.map((x) => `<button class="cosa" data-seme="${x}" aria-pressed="${seme === x}">${accesa(SEMI(x))}<b>${CIBI[x].nome}</b>${conta(k.semi[x])}</button>`).join('')}</div><p class="nota">${seme ? 'Adesso tocca un posto libero' : 'Scegli un seme, poi il posto'}</p>` : '<p class="nota">Semi finiti: li vende la lumaca, al Mercatino.</p>')
    : (cibi.length ? `<div class="scorre">${cibi.map((x) => `<button class="cosa cibo" data-cibo="${x}">${accesa(VERDURE[x])}<b>${CIBI[x].nome}</b>${conta(k.dispensa[x])}${cuore(x)}</button>`).join('')}</div><p class="nota">Tocca o trascina da mangiare</p>` : '<p class="nota">Dispensa vuota. Quello che raccogli finisce qui.</p>')}`;
  },
  stagno: (c) => `<p class="invito">${c.dorme ? `${esc(c.name)} sta dormendo nel nido` : c.bisogni.freschezza > 90 ? 'Che splendore. Ma un altro tuffo non fa male.' : 'Strofina con il dito finché ci sono macchie'}</p><progress id="schiuma" max="100" value="0" aria-label="Quanto è pulito"></progress><div class="riga centro"><button data-l="lava" ${c.dorme ? 'disabled' : ''}>Bagno senza strofinare</button></div>`,
  nido(c) {
    const quanto = c.bisogni.riposo, ore = (100 - quanto) / 18;
    return `<p class="invito">${c.dorme ? (quanto >= 100 ? 'Riposo pieno: si sveglia con il sole' : `Dorme. Riposo pieno fra circa ${manca(ore * 3600_000)}`) : notte() ? 'È notte: dormono già quasi tutti' : quanto > 96 ? 'Non ha sonno' : 'Spegni le lucciole e lascia dormire'}</p>
      <div class="riga centro"><button class="lucciole${c.dorme ? ' spente' : ''}" data-l="${c.dorme ? 'sveglia' : 'nanna'}" ${!c.dorme && quanto > 96 ? 'disabled' : ''}><i></i><i></i><i></i><i></i><span>${c.dorme ? 'Riaccendi le lucciole' : 'Spegni le lucciole'}</span></button></div>`;
  },
  radura: (c) => `<p class="invito">${c.today.games ? `Oggi ${c.today.games === 1 ? 'ancora una partita fa' : `ancora ${c.today.games} partite fanno`} crescere ${esc(c.name)}` : 'Per oggi ha giocato abbastanza per crescere: il resto è tutto divertimento'}</p><div class="riga centro"><button class="si" data-l="gioca">Ai giochi</button></div><p class="nota centro">Ogni partita vale gocce di rugiada, da spendere alla Serra e al Mercatino.</p>`,
  serra: (c, k) => `<div class="riga schede"><button data-vaso-vista="semi" aria-pressed="${vasi === 'semi'}">Semi</button><button data-vaso-vista="tisane" aria-pressed="${vasi === 'tisane'}">Tisane</button></div>${vasi === 'semi' ? serraSemi() : `<div class="scaffale">${Object.entries(TISANE).map(([x, t]) => `<button data-tisana="${x}" ${k.rugiada < t.costo || c.dorme ? 'disabled' : ''}>${accesa(tisana(x))}<b>${t.nome}</b><span>${t.testo}</span>${prezzo(t.costo)}</button>`).join('')}</div>`}`,
  mercatino: (c, k) => `<div class="riga schede"><button data-banco="semi" aria-pressed="${banco === 'semi'}">Semi</button><button data-banco="arredi" aria-pressed="${banco === 'arredi'}">Per il giardino</button><button data-banco="abiti" aria-pressed="${banco === 'abiti'}">Accessori</button></div>${banco === 'arredi' && Object.values(k.arredi).some(Boolean) ? '<div class="riga centro"><button class="si" data-l="disponi">Sposta gli oggetti nel giardino</button></div><p class="nota centro">Oppure, nel prato, tieni premuto un oggetto.</p>' : ''}
    <div class="scaffale">${banco === 'semi'
    ? Object.entries(CIBI).map(([x, t]) => `<button data-compra="${x}" ${k.rugiada < t.costo ? 'disabled' : ''}>${accesa(SEMI(x))}<b>${t.nome}</b><span>${durata(t.ore)}, ${t.frutti} per pianta${k.semi[x] ? `. Ne hai ${k.semi[x]}` : ''}</span>${prezzo(t.costo)}</button>`).join('')
    : banco === 'abiti' ? Object.entries(ABITI).filter(([, t]) => t.costo).map(([x, t]) => { const mio = ui.state().guardaroba?.miei[x]; return `<button ${mio ? 'class="mio" data-l="vesti"' : `data-abito="${x}" ${k.rugiada < t.costo ? 'disabled' : ''}`}>${accesa(abitoSolo(x))}<b>${t.nome}</b>${mio ? '<span>È tuo. Tocca per provarlo</span>' : prezzo(t.costo)}</button>`; }).join('')
    : Object.entries(ARREDI).map(([x, t]) => (k.arredi[x] === undefined ? `<button data-compra="${x}" ${k.rugiada < t.costo ? 'disabled' : ''}>${ARREDO[x]}<b>${t.nome}</b>${prezzo(t.costo)}</button>` : `<button class="mio" data-arredo="${x}" aria-pressed="${k.arredi[x]}">${ARREDO[x]}<b>${t.nome}</b><span>${k.arredi[x] ? 'Nel giardino. Tocca per riporlo' : 'Riposto. Tocca per metterlo'}</span></button>`)).join('')}</div>`,
};
/** I dieci vasi, con davanti i regali che aspettano. */
function serraSemi() {
  const s = ui.state().serra; if (!s) return '<p class="nota">Il server di casa è di una versione più vecchia: aggiornalo per usare la serra dei semi.</p>';
  const doni = s.semi.filter((x) => x.festa), messi = s.semi.filter((x) => !x.festa), quando = s.prossimo && new Date(s.prossimo).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
  const vaso = (x) => `<button data-vaso="${esc(x.chiave)}" class="vaso${x.festa ? ' raro' : ''}" aria-label="${esc(semeDa(x))}">${semeArt(x)}${x.festa ? `<b>${esc(semeDa(x))}</b>` : ''}</button>`;
  const viv = ui.state().vivaio, pronti = viv?.richieste.filter((r) => r.pronti.length).length;
  return `${viv ? `<button class="invito-vivaio" data-l="vivaio"><span>${viv.richieste.length ? `Al vivaio ${viv.richieste.length === 1 ? 'c\'è un vicino che cerca' : `ci sono ${viv.richieste.length} vicini che cercano`} un cucciolo` : 'Al vivaio passano i vicini in cerca di cuccioli'}</span><b>${pronti ? 'Ce l\'hai' : 'Vai'}</b></button>` : ''}${doni.length ? `<div class="vasi doni">${doni.map(vaso).join('')}</div>` : ''}<div class="vasi">${messi.map(vaso).join('')}${'<span class="vaso vuoto" aria-hidden="true"></span>'.repeat(Math.max(0, s.posti - messi.length))}</div><p class="nota">${messi.length} posti su ${s.posti}. Tocca un seme per piantarlo. ${quando ? `Il prossimo dai genitori: ${quando}.` : 'Con una femmina e un maschio adulti, ne arriva uno da solo ogni due mesi.'}</p>`;
}
let banco = 'semi', vasi = 'semi';
const prezzo = (n) => `<em class="prezzo">${GOCCIA}${n}</em>`;
const durata = (ore) => (ore < 1 ? 'Mezz\'ora' : ore === 1 ? 'Un\'ora' : `${ore} ore`);

// ---------- gesti ----------
async function mangia(x, icona) {
  const c = lui(); if (!c) return;
  const r = await agisci({ k: 'cibo', id: c.id, cibo: x }); if (!r) return;
  if (icona && !calm.matches) { const a = icona, b = $('luogo-corpo').getBoundingClientRect(), v = volante(accesa(VERDURE[x]), a.x, a.y); await v.animate([{ transform: 'none' }, { transform: `translate(${b.left + b.width / 2 - a.x}px,${b.top + b.height * 0.62 - a.y}px) scale(.35)` }], { duration: 380, easing: 'ease-in' }).finished; v.remove(); }
  nota(...(r.gusto > 0 ? [523, 659, 784, 1047] : r.gusto < 0 ? [330, 262] : [440, 554])); salta(); dice(say(r.creature, r.gusto > 0 ? 'adorato' : r.gusto < 0 ? 'boccaccia' : 'pasto'));
}
function volante(svg, x, y) { const v = document.createElement('i'); v.className = 'volante'; v.innerHTML = svg; v.style.left = `${x}px`; v.style.top = `${y}px`; $('luogo').append(v); return v; }
/** Il cibo si trascina fino alla bocca; un tocco basta lo stesso. */
function trascina(e, b) {
  const x = b.dataset.cibo, x0 = e.clientX, y0 = e.clientY, id = e.pointerId; let v = null, mosso = false;
  const via = new AbortController(), on = (t, f) => addEventListener(t, f, { signal: via.signal });
  on('pointermove', (m) => { if (m.pointerId !== id) return; if (!v && Math.hypot(m.clientX - x0, m.clientY - y0) > 12) { mosso = true; v = volante(accesa(VERDURE[x]), x0, y0); } if (v) { v.style.left = `${m.clientX}px`; v.style.top = `${m.clientY}px`; } });
  const fine = (m) => { if (m.pointerId !== id) return; via.abort(); v?.remove(); const r = $('luogo-corpo').getBoundingClientRect(); if (m.type === 'pointerup' && mosso && v && m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom) mangia(x); b.trascinato = mosso; setTimeout(() => { b.trascinato = false; }, 50); };
  on('pointerup', fine); on('pointercancel', fine);
}
let pulito = 0, bagno = false;
function strofina(e) {
  if (luogo !== 'stagno' || !lui() || lui().dorme || bagno || !e.buttons) { strofina.p = null; return; }
  const r = $('luogo-corpo').getBoundingClientRect(), p = { x: e.clientX, y: e.clientY }; if (p.x < r.left || p.x > r.right || p.y < r.top + r.height * 0.2 || p.y > r.bottom) { strofina.p = null; return; }
  if (strofina.p) { const d = Math.hypot(p.x - strofina.p.x, p.y - strofina.p.y); pulito += (d / r.width) * 9; strofina.giro = (strofina.giro ?? 0) + d; if (strofina.giro > 16) { strofina.giro = 0; bolla((p.x - r.left) / r.width, (p.y - r.top) / r.height); } if ($('schiuma')) $('schiuma').value = pulito; if (pulito >= 100) risciacqua(); }
  strofina.p = p;
}
function bolla(x, y) { const b = $('luogo-schiuma'); if (b.childElementCount > 60) b.firstChild.remove(); b.insertAdjacentHTML('beforeend', `<i style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--g:${(16 + Math.random() * 20).toFixed(0)}px"></i>`); if (Math.random() < 0.3) tone(500 + Math.random() * 500, 0.06, 0.05); }
async function risciacqua() {
  if (bagno) return; bagno = true;
  try { const c = lui(), r = await agisci({ k: 'bagno', id: c.id }); if (r) { nota(659, 784, 988); $('luogo-schiuma').classList.add('via'); salta(); dice(say(r.creature, 'bagno')); } await new Promise((ok) => { setTimeout(ok, 700); }); } finally { pulito = 0; $('luogo-schiuma').innerHTML = ''; $('luogo-schiuma').classList.remove('via'); if ($('schiuma')) $('schiuma').value = 0; bagno = false; }
}
async function daSolo() { for (let i = 0; i < 26 && luogo === 'stagno'; i++) { const a = i * 0.9; bolla(0.5 + Math.cos(a) * 0.26, 0.62 + Math.sin(a * 1.3) * 0.2); if ($('schiuma')) $('schiuma').value = (i / 25) * 100; await new Promise((ok) => { setTimeout(ok, 45); }); } if (luogo === 'stagno') await risciacqua(); }

async function tocco(e) {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset, c = lui();
  if (s.l === 'chiudi') return $('luogo').close();
  if (s.l === 'prima' || s.l === 'dopo') { const l = lista(), i = l.findIndex((x) => x.id === chi); chi = l[(i + (s.l === 'dopo' ? 1 : l.length - 1)) % l.length].id; pulisci(); return disegna(); }
  if (s.luogo) return vai(s.luogo); if (s.bisogno) return vai(DOVE[s.bisogno]);
  if (s.ripiano) { ripiano = s.ripiano; return disegna(); } if (s.banco) { banco = s.banco; return disegna(); }
  if (s.vasoVista) { vasi = s.vasoVista; return disegna(); } if (s.vaso) { $('luogo').close(); return ui.pianta(s.vaso); }
  if (s.seme) { seme = seme === s.seme ? null : s.seme; return disegna(); }
  if (s.cibo) { if (!b.trascinato) { const r = b.getBoundingClientRect(); mangia(s.cibo, { x: r.left + r.width / 2, y: r.top + 30 }); } return; }
  if (s.posto !== undefined) return zappa(Number(s.posto));
  if (s.tisana) { const r = await agisci({ k: 'tisana', id: c.id, tisana: s.tisana }); if (r) { nota(523, 698, 880); salta(); dice(say(r.creature, 'tisana')); } return; }
  if (s.compra) { if (await agisci({ k: 'compra', cosa: s.compra })) { nota(784, 1047); errore(''); } return; }
  if (s.abito) { if (await agisci({ fa: 'compra', cosa: s.abito }, '/api/guardaroba')) nota(784, 1047); return; }
  if (s.l === 'vivaio') { $('luogo').close(); return ui.vivaio(); }
  if (s.l === 'vesti') { $('luogo').close(); return ui.vesti(); }
  if (s.arredo) { await agisci({ k: 'arredo', cosa: s.arredo, si: b.getAttribute('aria-pressed') !== 'true' }); return; }
  if (s.l === 'nanna') { const r = await agisci({ k: 'nanna', id: c.id, si: true }); if (r) { nota(523, 440, 349); dice(say(r.creature, 'nanna')); } return; }
  if (s.l === 'sveglia') { const r = await agisci({ k: 'nanna', id: c.id, si: false }); if (r) { nota(440, 587); salta(); dice(say(r.creature, 'sveglia')); } return; }
  if (s.l === 'lava') return daSolo();
  if (s.l === 'disponi') { $('luogo').close(); return ui.disponi(); }
  if (s.l === 'gioca') { $('luogo').close(); return ui.gioca(c); }
}
async function zappa(i) {
  const p = cura().orto[i];
  if (!p) { if (!seme) { ripiano = 'semi'; disegna(); return errore(Object.keys(cura().semi).length ? 'Prima scegli un seme qui sotto' : 'Semi finiti: li vende la lumaca, al Mercatino'); } if (await agisci({ k: 'semina', posto: i, seme })) nota(392, 494); return disegna(); }
  if (p.pronta <= Date.now()) { const r = await agisci({ k: 'raccogli', posto: i }); if (r) { nota(523, 659, 784); ripiano = 'dispensa'; dice(`${r.frutti} ${CIBI[r.cibo].tanti}!`); salta(); disegna(); } return; }
  if (p.acqua) return errore(`${CIBI[p.seme].nome}: ha già bevuto, ora ci vuole pazienza`);
  if (await agisci({ k: 'irriga', posto: i })) { nota(880, 740); const el = $('luogo-piano').querySelector(`[data-posto="${i}"]`); el?.insertAdjacentHTML('beforeend', '<i class="goccia"></i>'); }
}
function pulisci() { pulito = 0; $('luogo-schiuma').innerHTML = ''; }
function vai(dove) { luogo = dove; seme = null; pulisci(); $('luogo-nuvola').hidden = true; $('luogo-errore').textContent = ''; disegna(); $('luogo-piano').scrollTop = 0; }

// ---------- da fuori ----------
export function apriLuogo(id = null, dove = luogo) {
  if (!ui.ready()) return ui.enter();
  if (!lista().length) return ui.notice(ui.state().creatures.length ? 'Sono tutti in giro: aspetta che uno torni' : 'Prima pianta un seme: poi ti serviranno orto, stagno e nido');
  if (id) chi = id; if (!$('luogo').open) { fatto = {}; $('luogo').showModal(); } vai(dove);
}
/** Gli arredi comprati, ognuno al suo posto nel prato. */
export function arreda(daCapo = false) {
  const k = cura(), box = $('arredi'); if (!k || !box || occupatoArredi()) return;
  const list = Object.keys(ARREDI).filter((x) => k.arredi[x]).sort((a, b) => dovArredo(k, a)[1] - dovArredo(k, b)[1]), ora = document.body.dataset.ora, key = [ora, ...list, JSON.stringify(k.posti ?? {})].join(); if (box.dataset.chi === key && !daCapo) return; const fuoco = document.activeElement?.dataset?.cosa; box.dataset.chi = key;
  box.innerHTML = list.map((x) => `<i class="${x}" data-cosa="${x}" style="${stileArredo(x, dovArredo(k, x))}">${illuminaSvg(ARREDO[x], ora)}</i>`).join(''); veste(); if (fuoco) box.querySelector(`[data-cosa="${fuoco}"]`)?.focus();
}
export const aggiornaLuogo = () => disegna();
/** hooks: { state, near, art, api, ready, enter, notice, gioca(c) } */
export function setupLuoghi(hooks) {
  ui = hooks;
  let cambia = null; new ResizeObserver(() => { clearTimeout(cambia); cambia = setTimeout(panorama, 120); }).observe($('luogo-scena'));
  $('luogo').addEventListener('click', tocco);
  $('luogo').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-cibo]'); if (b) trascina(e, b); });
  $('luogo-scena').addEventListener('pointermove', strofina); $('luogo-scena').addEventListener('pointerdown', strofina);
  $('luogo-corpo').addEventListener('click', async () => { const c = lui(); if (!c || luogo === 'stagno') return; if (c.dorme) return dice(say(c, null, { night: true })); dice(say(c, null)); salta(); });
  setInterval(() => { if ($('luogo').open && !document.hidden && luogo !== 'stagno') disegna(); }, 5000);
}
