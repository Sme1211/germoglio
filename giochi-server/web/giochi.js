// I minigiochi: menu, partita, punteggio. Ogni gioco è una funzione in giochi-attivi.js o giochi-calmi.js
// che riceve k (il campo di gioco) e restituisce { update, draw, down, move, up }.
import { drawGermoglio } from '/comune/draw.js';
import { GAMES, scoreText } from '/comune/games.js';
import { say } from '/comune/voice.js';
import * as active from '/giochi-attivi.js';
import * as quiet from '/giochi-calmi.js';
import * as arcade from '/giochi-arcade.js';
import * as fresh from '/giochi-nuovi.js';
import * as relax from '/giochi-relax.js';
import * as meadow from '/giochi-prato.js';
import { illuminaSvg, mescola } from '/comune/luce.js';
import { velo } from '/meteo-disegni.js';
import { erbaDallAlto, nuvola, quadro } from '/paesaggio.js';
import { Ambiente } from '/suoni.js';
import { figura, scalda } from '/figure.js';
import { ICONS } from '/giochi-icone.js';
import { GOCCIA } from '/luoghi-disegni.js';
import { apriClassifica, detto, riquadro as torneo } from '/torneo.js';

const PLAY = {
  merenda: arcade.merenda, rami: arcade.rami, carriola: arcade.carriola, ninfee: arcade.ninfee, rigori: arcade.rigori, torre: arcade.torre,
  frutti: arcade.frutti, bolle: arcade.bolle, coppie: arcade.coppie, vasi: arcade.vasi, tris: arcade.tris,
  lucciole: active.lucciole, pozzanghere: active.pozzanghere, aquilone: active.aquilone, soffione: active.soffione, annaffia: active.annaffia, bruchi: active.bruchi,
  memoria: quiet.memoria, lumache: quiet.lumache, respiro: quiet.respiro, 'ninna-nanna': quiet.ninnaNanna,
  bruco: fresh.bruco, palleggi: fresh.palleggi, talpe: fresh.talpe, fioritura: fresh.fioritura,
  pesca: meadow.pesca, minigolf: meadow.minigolf, nascondino: meadow.nascondino,
  fiume: relax.fiume, zen: relax.zen, suoni: relax.suoni, cerchi: relax.cerchi, sassi: relax.sassi, mandala: relax.mandala,
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* si ricorda solo finché la pagina è aperta */ } } };

let muted = store.get('germoglio-muto') === '1';
let audio = null;
/** Suono morbido: una nota sola, niente file da scaricare. */
export function tone(freq, seconds = 0.18, volume = 0.16, type = 'sine') {
  if (muted) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + seconds);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + seconds + 0.02);
  } catch { /* senza audio si gioca lo stesso */ }
}
const buzz = (ms) => { if (!muted) try { navigator.vibrate?.(ms); } catch { /* non c'è la vibrazione */ } };

/** Da piccolo il disegno è più piccolo: nei giochi si ingrandisce, così si vede sempre bene. */
const ZOOM = [1.75, 1.4, 1.15, 1];
/** Il Germoglio come immagine, una per umore. In stage 0 gioca il seme, fuori dalla terra. */
export function sprites(c) {
  const made = new Map();
  return (mood = 'felice', sleep = false) => {
    const key = `${mood}${sleep}`;
    if (!made.has(key)) {
      const svg = drawGermoglio(c.genome, { stage: c.stage, axes: c.form?.axes ?? [], look: c.look, mood, sleep, loose: true }).replace('<svg ', '<svg width="480" height="468" ');
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      made.set(key, img);
    }
    return made.get(key);
  };
}

// ---------- menu ----------
let deps = null, who = null;
/** Senza calma né testa è un gioco di movimento. */
const GROUPS = [['Movimento', (g) => !g.calm && !g.set], ['Di testa', (g) => g.set === 'testa'], ['Relax', (g) => g.calm]];
let shown = store.get('germoglio-gruppo') ?? '';
/** @param d { state(), ready(), enter(), api(path, body), canPlay(c), transfers(), awake(si) } */
export function setupGames(d) {
  deps = d;
  $('giochi').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.chi) { who = b.dataset.chi; return menu(); }
    if (b.dataset.gioco) return start(b.dataset.gioco);
    if (b.dataset.gruppo !== undefined) { shown = b.dataset.gruppo; store.set('germoglio-gruppo', shown); return menu(); }
    if (b.dataset.vai) { $('giochi').close(); return deps.transfers(); }
    if (b.dataset.torneo === 'lista') { apriClassifica(); return menu(); }
    if (b.dataset.torneo === 'visto') return deps.api('/api/torneo', {}).then(menu).catch(() => { /* si rivedrà la prossima volta */ });
    if (b.id === 'chiudi-giochi') $('giochi').close();
    if (b.id === 'muto') { muted = !muted; store.set('germoglio-muto', muted ? '1' : '0'); menu(); }
  });
  // Esc: in gioco mette in pausa, in pausa riprende, altrimenti esce.
  $('partita').addEventListener('cancel', (e) => { e.preventDefault(); if (match?.phase === 'pausa') match.resume(); else back(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) match?.pause(); });
}
export function openGames(id = null) {
  if (!deps.ready()) return deps.enter();
  if (id) who = id;
  menu();
  $('giochi').showModal();
  $('giochi').scrollTop = 0;
}
const players = () => deps.state().creatures.filter((c) => deps.canPlay(c));
function menu() {
  const list = players(), { records = {} } = deps.state();
  if (!list.some((c) => c.id === who)) who = list[0]?.id ?? null;
  const c = list.find((x) => x.id === who);
  $('muto').textContent = muted ? 'Suoni spenti' : 'Suoni accesi';
  $('muto').setAttribute('aria-pressed', !muted);
  const wrist = GAMES.filter((g) => g.wrist && records[g.key]);
  $('giochi-corpo').innerHTML = !c ? (deps.state().creatures.length ? '<p>Per giocare scegli chi trasferire su questo dispositivo. Gli altri restano nel giardino, dove puoi annaffiarli e accarezzarli.</p><button class="si" data-vai>Scegli chi trasferire</button>' : '<p>Per giocare serve un Germoglio. Pianta il primo seme.</p>') : `
    <div class="riga chi" role="group" aria-label="Chi gioca">${list.map((x) => `<button data-chi="${esc(x.id)}" aria-pressed="${x.id === who}">${esc(x.name)}</button>`).join('')}</div>
    <p class="nota">${c.today.games > 0 ? `Oggi ${c.today.games === 1 ? 'ancora una partita fa' : `ancora ${c.today.games} partite fanno`} crescere ${esc(c.name)}. Poi si gioca per il record.` : `Per oggi ${esc(c.name)} ha già giocato abbastanza per crescere: adesso si gioca per il record.`}</p>
    ${torneo(deps.state().torneo, icona, c, (x) => drawGermoglio(x.genome, { stage: x.stage, axes: x.form?.axes ?? [], look: x.look, mood: 'felice' }))}
    <div class="riga gruppi" role="group" aria-label="Che giochi">${['', ...GROUPS.map(([t]) => t)].map((t) => `<button data-gruppo="${t}" aria-pressed="${t === shown}">${t || 'Tutti'}</button>`).join('')}</div>
    ${GROUPS.filter(([title]) => !shown || title === shown).map(([title, mine]) => `<h3>${title}</h3><div class="album giochi">${GAMES.filter((g) => !g.wrist && mine(g)).map((g) => `<button data-gioco="${g.key}">${icona(g.key)}<b>${g.name}</b>${g.rule}${records[g.key] ? `<small>Record: ${scoreText(g, records[g.key].points)}${records[g.key].who ? `, ${esc(records[g.key].who)}` : ''}</small>` : '<small>Nessun record</small>'}</button>`).join('')}</div>`).join('')}
    ${wrist.length ? `<p class="nota">Record sull'orologio: ${wrist.map((g) => `${g.name}, ${scoreText(g, records[g.key].points)}${records[g.key].who ? ` (${esc(records[g.key].who)})` : ''}`).join('; ')}.</p>` : ''}`;
}

// ---------- partita ----------
let match = null;
function start(key) {
  const c = players().find((x) => x.id === who);
  if (!c) return menu();
  $('giochi').close();
  if (!$('partita').open) $('partita').showModal();
  match?.stop();
  match = new Match(GAMES.find((g) => g.key === key), c); scalda(match.canvas.width / match.W);
}
function leave() { match?.keepRecord(); match?.stop(); match = null; $('partita').close(); openGames(); }
/** Il tasto in alto e il tasto indietro del telefono: prima la pausa, poi l'uscita. */
function back() { if (match && ['gioco', 'conto'].includes(match.phase)) match.pause(); else leave(); }

class Match {
  constructor(rules, c) {
    this.rules = rules; this.c = c;
    this.canvas = $('campo'); this.g = this.canvas.getContext('2d', { alpha: false });
    this.sprite = sprites(c);
    for (const m of ['felice', 'scatenato', 'triste', 'curioso', 'sereno']) this.sprite(m);
    this.best = deps.state().records?.[rules.key]?.points ?? 0;
    this.off = new AbortController();
    const on = (type, run, target = this.canvas) => target.addEventListener(type, run, { signal: this.off.signal });
    const at = (e) => { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / this.unit, y: (e.clientY - r.top) / this.unit, id: e.pointerId }; };
    const act = (name) => (e) => { if (this.phase !== 'gioco') return; if (name === 'down') this.canvas.setPointerCapture?.(e.pointerId); this.game[name]?.(at(e)); };
    on('pointerdown', act('down')); on('pointermove', act('move')); on('pointerup', act('up')); on('pointercancel', act('up'));
    const key = (name) => (e) => { if (e.code !== 'Space' || e.repeat || this.phase !== 'gioco' || e.target.closest?.('button')) return; e.preventDefault(); this.game[name]?.({ x: this.W / 2, y: this.H / 2, id: 'tasto' }); };
    on('keydown', (e) => { const d = ARROWS[e.code]; if (!d || this.phase !== 'gioco' || !this.game.arrow) return; e.preventDefault(); this.game.arrow(...d); }, window);
    on('keydown', key('down'), window); on('keyup', key('up'), window);
    on('resize', () => this.resize(), window);
    $('partita-esci').onclick = back;
    this.resize();
    this.build();
    this.intro();
    this.last = 0;
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }
  /** Prepara il campo: anche quando si cambia canzone o si ricomincia. */
  build() {
    this.score = 0; this.hearts = null; this.left = null; this.t = 0; this.pops = []; this.set('pronto');
    this.game?.stop?.();
    this.choices = PLAY[this.rules.key].choices;
    const { first } = PLAY[this.rules.key], find = (key) => this.choices.find((x) => x.key === key);
    // Senza una prima scelta, chi non sceglie lascia fare al caso.
    this.choice = this.choices ? find(store.get(`germoglio-${this.rules.key}`)) ?? find(first) ?? null : null;
    this.ambient?.stop(); this.ambient = null;
    this.game = PLAY[this.rules.key](this);
  }
  set(phase) {
    this.phase = phase; $('partita-esci').textContent = ['gioco', 'conto'].includes(phase) ? 'Pausa' : 'Esci';
    this.ambient?.volume(phase === 'gioco' && !muted ? 1 : 0);
    // Chi medita non tocca lo schermo: non deve spegnersi.
    deps.awake?.(phase === 'gioco' && Boolean(this.rules.calm));
  }
  /** I suoni di fondo dei giochi di relax. */
  sound(key, level) {
    if (!this.ambient) { if (!level) return; tone(1, 0.01, 0.0001); if (!audio) return; this.ambient = new Ambiente(audio); this.ambient.volume(this.phase === 'gioco' && !muted ? 1 : 0); }
    this.ambient.set(key, level);
  }
  /** Un foglio su cui il disegno resta, grande come il campo. */
  layer() { const c = document.createElement('canvas'), d = this.canvas.width / this.W; c.width = this.canvas.width; c.height = this.canvas.height; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }
  paste(layer) { this.g.drawImage(layer.canvas, 0, 0, this.W, this.H); }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = w * d; this.canvas.height = h * d;
    this.unit = Math.min(w, h) / 360;
    this.W = w / this.unit; this.H = h / this.unit;
    this.g.setTransform(d * this.unit, 0, 0, d * this.unit, 0, 0);
    this.game?.resize?.();
  }
  intro() {
    const box = $('partita-testo');
    box.hidden = false;
    const { ask, first } = PLAY[this.rules.key], songs = this.choices ? `<div class="riga canzoni" role="group" aria-label="${ask}">${[...(first ? [] : [{ key: '', name: 'A caso' }]), ...this.choices].map((x) => `<button data-scelta="${x.key}" aria-pressed="${(this.choice?.key ?? '') === x.key}">${esc(x.name)}</button>`).join('')}</div>` : '';
    box.innerHTML = `<h2>${this.rules.name}</h2><p>${this.rules.rule}.</p>${songs}${this.best ? `<p class="primato">Record: ${scoreText(this.rules, this.best)}</p>` : ''}<button class="si">Via</button>`;
    const go = box.querySelector('.si');
    for (const b of box.querySelectorAll('[data-scelta]')) b.onclick = () => { store.set(`germoglio-${this.rules.key}`, b.dataset.scelta); this.build(); this.intro(); };
    go.onclick = () => { box.hidden = true; this.set('gioco'); tone(523, 0.12); setTimeout(() => tone(784, 0.2), 110); this.game.begin?.(); this.canvas.focus(); };
    go.focus();
    this.hud();
  }
  // ---------- pausa ----------
  pause() {
    if (!['gioco', 'conto'].includes(this.phase)) return;
    // Chi teneva premuto ha lasciato: alla ripresa non deve restare un dito fantasma.
    if (this.phase === 'gioco') this.game.up?.({ x: this.W / 2, y: this.H / 2, id: 'pausa' });
    this.set('pausa');
    const box = $('partita-testo');
    box.innerHTML = `<h2>In pausa</h2><p>${scoreText(this.rules, this.score)}${this.best ? `. Record: ${scoreText(this.rules, Math.max(this.best, this.score))}` : ''}</p>
      <div class="riga"><button class="si" data-fai="riprendi">Riprendi</button><button data-fai="capo">Ricomincia</button><button data-fai="muto">${muted ? 'Suoni spenti' : 'Suoni accesi'}</button><button data-fai="fine">Altri giochi</button></div>`;
    box.hidden = false;
    const on = (what, run) => { box.querySelector(`[data-fai=${what}]`).onclick = run; };
    on('riprendi', () => this.resume()); on('fine', leave);
    on('capo', () => { this.keepRecord(); start(this.rules.key); });
    on('muto', (e) => { muted = !muted; store.set('germoglio-muto', muted ? '1' : '0'); e.currentTarget.textContent = muted ? 'Suoni spenti' : 'Suoni accesi'; });
    box.querySelector('.si').focus();
  }
  /** Nei giochi di movimento si riparte dopo tre, due, uno. */
  resume() {
    if (this.phase !== 'pausa') return;
    $('partita-testo').hidden = true; this.canvas.focus();
    if (this.rules.set || this.rules.calm) return this.set('gioco');
    this.count = 3; this.set('conto'); tone(440, 0.1);
  }
  /** Chi esce a metà dopo aver battuto il record non lo perde. */
  keepRecord() {
    if (!['gioco', 'conto', 'pausa'].includes(this.phase) || Math.floor(this.score) <= this.best) return;
    this.best = Math.floor(this.score);
    deps.api(`/api/germogli/${this.c.id}/gioco`, { gioco: this.rules.key, punti: this.best }).then(() => { if ($('giochi').open) menu(); }).catch(() => { /* il record si rifà */ });
  }
  hud() {
    const parts = [scoreText(this.rules, this.score)], fresh = this.best > 0 && this.score > this.best;
    if (this.left !== null) parts.push(`${Math.ceil(this.left)} s`);
    $('partita-punti').innerHTML = `${parts.join('  ')}${this.best ? `<small${fresh ? ' class="nuovo"' : ''}>${fresh ? 'Nuovo record' : `Record ${num(this.best)}`}</small>` : ''}`;
    $('partita-cuori').innerHTML = this.hearts === null ? '' : Array.from({ length: this.total }, (_, i) => `<svg viewBox="0 0 20 20" class="${i < this.hearts ? '' : 'perso'}"><path d="M10 18C-4 8 4-1 10 5C16-1 24 8 10 18Z"/></svg>`).join('');
    $('partita-cuori').setAttribute('aria-label', this.hearts === null ? '' : `Cuori: ${this.hearts}`);
  }
  // ---------- quello che usano i giochi ----------
  lives(n) { this.hearts = this.total = n; }
  time(s) { this.left = s; }
  rand(a, b) { return a + Math.random() * (b - a); }
  tone(...a) { tone(...a); }
  mescola(...a) { return mescola(...a); }
  buzz(ms) { buzz(ms); }
  add(n, x, y) { const was = this.score; this.score = Math.max(0, was + n); if (this.best && was <= this.best && this.score > this.best) { tone(1175, 0.3, 0.12); buzz(30); } if (x !== undefined) this.pops.push({ x, y, text: n > 0 ? `+${n}` : String(n), t: 0 }); this.hud(); }
  hurt() { this.hearts--; tone(196, 0.3, 0.14, 'triangle'); buzz(60); this.hud(); if (this.hearts <= 0) this.end(); }
  end() { if (this.phase === 'gioco') { this.set('fine'); setTimeout(() => this.finish(), 700); } }
  /** Il Germoglio con i piedi in x,y; size è l'altezza dell'immagine. */
  me(x, y, size, mood = 'felice', { sleep = false, tilt = 0, squash = 0, flip = false } = {}) {
    const img = this.sprite(mood, sleep), g = this.g;
    size *= ZOOM[this.c.stage] ?? 1;
    if (!img.complete || !img.naturalWidth) return;
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale((flip ? -1 : 1) * (1 + squash), 1 - squash);
    g.drawImage(img, -size * 0.513, -size * 0.906, size * 1.026, size); g.restore();
  }
  /** Una figura di figure.js con il centro in x,y, larga w. largo: schiaccia di lato (ali che battono); taglia: ne mostra solo un pezzo centrale. */
  figura(nome, x, y, w, { turn = 0, alpha = 1, flip = false, largo = 1, alto = 1, taglia = 1 } = {}) {
    const t = figura(nome, this.canvas.width / this.W); if (!t) return; const g = this.g, h = ((w / taglia) * t.height) / t.width;
    g.save(); g.globalAlpha *= alpha; g.translate(x, y); if (turn) g.rotate(turn); if (flip || largo !== 1 || alto !== 1) g.scale(flip ? -largo : largo, alto);
    g.drawImage(t, (t.width * (1 - taglia)) / 2, 0, t.width * taglia, t.height, -w / 2, -h / 2, w, h); g.restore();
  }
  /** Un alone di luce che sfuma nel nulla. */
  alone(x, y, r, c, alpha = 0.5) { const g = this.g, m = di(aloni, g); let s = m.get(c); if (!s) { s = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [q, a] of [[0, 'ff'], [0.25, 'a0'], [0.55, '3c'], [1, '00']]) s.addColorStop(q, c + a); m.set(c, s); } g.save(); g.globalAlpha = Math.max(0, Math.min(1, alpha)); g.translate(x, y); g.scale(r, r); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
  /** Un tondo pieno sembra una pallina: luce in alto a sinistra, ombra sotto. Aloni, occhi e cose enormi restano piatti. */
  disc(x, y, r, fill, alpha = 1) {
    const g = this.g; g.globalAlpha = alpha; r = Math.max(0, r); const tonda = alpha > 0.85 && r >= 5 && r < this.W * 0.4 && sfera(g, fill);
    if (tonda) { g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = tonda; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } else { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  oval(x, y, rx, ry, fill, turn = 0) {
    // Le cose molto schiacciate sono foglie o piatti: opache, chiare sopra e scure sotto, senza il lampo della pallina.
    const g = this.g, tonda = rx >= 5 && ry >= 4 && rx < this.W * 0.3 && (ry < rx * 0.5 || rx < ry * 0.5 ? opaca(g, fill) : sfera(g, fill));
    if (tonda) { g.save(); g.translate(x, y); g.rotate(turn); g.scale(rx, ry); g.fillStyle = tonda; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } else { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); g.fill(); }
  }
  stroke(points, color, width) { const g = this.g; g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  path(d, x, y, { fill, line, width = 3, scale = 1, turn = 0 } = {}) { const g = this.g; g.save(); g.translate(x, y); g.rotate(turn); g.scale(scale, scale); const p = pathOf(d); if (fill) { g.fillStyle = volume(g, d, fill); g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } g.restore(); }
  text(t, x, y, size, color = '#ecf6e2', align = 'center') { const g = this.g; g.font = `700 ${size}px "Century Gothic","Nunito Sans",Roboto,Arial,sans-serif`; g.textAlign = align; if (chiara(color)) { g.lineJoin = 'round'; g.lineWidth = size * 0.2; g.strokeStyle = 'rgba(9,22,20,.5)'; g.strokeText(t, x, y); } g.fillStyle = color; g.fillText(t, x, y); }
  /** Il riquadro dietro ai giochi da tavolo: vetro scuro con un filo di luce sul bordo. */
  tavola(x, y, w, h, alpha = 0.62) { const g = this.g, r = Math.min(16, w * 0.06), s = g.createLinearGradient(x, y, x, y + h); s.addColorStop(0, `rgba(30,56,48,${alpha})`); s.addColorStop(1, `rgba(12,28,28,${Math.min(1, alpha + 0.12)})`); g.fillStyle = s; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.strokeStyle = 'rgba(240,250,225,.28)'; g.lineWidth = 1.4; g.stroke(); }
  /** Terra smossa vista di sbieco: chiara al centro, più scura verso il bordo, con qualche sasso. */
  terra(x, y, rx, ry) { const g = this.g; g.save(); g.translate(x, y); g.scale(rx, ry); const s = g.createRadialGradient(0, -0.25, 0.1, 0, 0, 1); s.addColorStop(0, '#8b6a49'); s.addColorStop(0.72, '#6a4c33'); s.addColorStop(0.93, '#4d3726'); s.addColorStop(1, 'rgba(60,48,30,0)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); for (let i = 0; i < 34; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 34) * 0.86; g.fillStyle = i % 4 ? 'rgba(48,32,22,.34)' : 'rgba(196,168,132,.4)'; g.beginPath(); g.ellipse(x + Math.cos(a) * r * rx, y + Math.sin(a) * r * ry, 2 + (i % 5) * 0.7, 1.3 + (i % 3) * 0.4, 0, 0, 7); g.fill(); } }
  /** Un'immagine dipinta una volta sola e tenuta finché le misure non cambiano; intanto si gioca con le tinte piatte. */
  dipinta(nome, fai) { const key = [nome, this.W, this.H].join(); this.tele ??= new Map(); if (!this.tele.has(key)) { this.tele.set(key, null); Promise.resolve(fai()).then((t) => this.tele?.set(key, t)); } return this.tele.get(key); }
  /** Il paesaggio del giardino dietro al gioco. corre: di quanto è scivolato di lato; scende: di quanto è scivolato in basso. */
  scene(tinte, line = 0.78, { corre = 0, scende = 0 } = {}) {
    const { g, W, H } = this, fuori = document.body.dataset.meteo ?? '', t = this.dipinta(['scena', corre ? 'anello' : '', line, fuori, ...tinte].join(), () => quadro(W, H, line, tinte, Boolean(corre), this.canvas.width / W, fuori));
    if (!t) { g.fillStyle = tinte[0]; g.fillRect(0, 0, W, H); g.fillStyle = tinte[2]; g.fillRect(0, H * line + scende, W, H); return; }
    if (scende) { g.fillStyle = t.dataset.cielo; g.fillRect(0, 0, W, H); if (scende >= H) return; }
    if (!corre) g.drawImage(t, 0, scende, W, H);
    else { const x = ((corre % W) + W) % W; for (const px of [-x, W - x]) if (px < W) g.drawImage(t, px, scende, W + 0.6, H); }
    this.cade(fuori, 1 - scende / H);
  }
  /** Pioggia o neve dietro al gioco, mai davanti: niente si confonde con quello che c'è da prendere. */
  cade(fuori, forza) {
    const tempo = { pioggia: 'pioggia', temporale: 'temporale', neve: 'neve' }[fuori]; if (!tempo || forza <= 0) return;
    const { g, W, H } = this, t = this.dipinta(`velo${tempo}`, () => velo(tempo, W, H, Math.min(1.25, this.canvas.width / W))); if (!t) return;
    const y = (this.t * t.dataset.passo) % H; g.globalAlpha = 0.8 * forza; g.drawImage(t, 0, y, W, H); g.drawImage(t, 0, y - H, W, H); g.globalAlpha = 1;
  }
  /** Salendo il paesaggio resta giù e il cielo si fa scuro, con le stelle. su: da 0 a 1. */
  salita(tinte, line, cam, su) {
    const { g, W, H } = this; this.scene(tinte, line, { scende: Math.max(0.01, cam) });
    if (su > 0) { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, `rgba(5,9,24,${su * 0.96})`); s.addColorStop(1, `rgba(18,30,62,${su * 0.84})`); g.fillStyle = s; g.fillRect(0, 0, W, H); }
    if (su > 0.35) for (let i = 0; i < 46; i++) { g.globalAlpha = (su - 0.35) * (0.5 + ((i * 7) % 10) / 9); g.fillStyle = '#f4f6ff'; const r = 0.6 + ((i * 13) % 7) / 6; g.fillRect((i * 97.3) % W, (i * 61.7 + cam * 0.06) % H, r, r); } g.globalAlpha = 1;
  }
  /** Una nuvola vera, larga circa come quella disegnata di prima. scura: da temporale. */
  nube(x, y, scale = 1, i = 0, { scura = false, alpha = 1 } = {}) {
    const n = i % 4, t = this.dipinta(`nube${n}${scura}`, () => nuvola({ ora: 'giorno', tempo: scura ? 'temporale' : 'nuvole', afa: false }, n + 11)); if (!t) return;
    const w = 128 * scale, g = this.g; g.globalAlpha = alpha; g.drawImage(t, x - w / 2, y - w * 0.27, w, w * 0.48); g.globalAlpha = 1;
  }
  /** Il prato visto dall'alto, da y in giù. velo: quanto si scurisce per far leggere quello che ci sta sopra. */
  erba(y = 0, velo = 0.2) { const { g, W, H } = this, fuori = document.body.dataset.meteo ?? '', t = this.dipinta(`erba${fuori}`, () => erbaDallAlto(W, H, this.canvas.width / W, fuori)); g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip(); if (t) g.drawImage(t, 0, 0, W, H); else { g.fillStyle = '#3d6238'; g.fillRect(0, y, W, H); } g.fillStyle = `rgba(12,30,22,${velo})`; g.fillRect(0, y, W, H); g.restore(); }
  /** Acqua da y a fondo: chiara lontano, profonda vicino, con i riflessi che si muovono piano. */
  acqua(y = 0, fondo = this.H, corre = 0, [alto, basso] = ['#8fb4bd', '#1f4a5c']) {
    const { g, W } = this, h = fondo - y, s = g.createLinearGradient(0, y, 0, fondo); s.addColorStop(0, alto); s.addColorStop(0.3, mescola(alto, basso, 0.55)); s.addColorStop(1, basso); g.fillStyle = s; g.fillRect(0, y, W, h);
    g.lineCap = 'round'; for (let i = 0; i < 44; i++) { const q = (i * 0.618) % 1, t = q * q, l = 10 + t * 46, px = ((((i * 83.7 + Math.sin(this.t * 0.5 + i) * 7 - corre * (0.4 + t * 0.8)) % (W + 120)) + W + 120) % (W + 120)) - 60; g.globalAlpha = 0.1 + 0.18 * (0.5 + 0.5 * Math.sin(this.t * 1.3 + i * 2.1)); g.strokeStyle = i % 3 ? '#e4f3f3' : '#12303c'; g.lineWidth = 0.8 + t * 1.6; g.beginPath(); g.moveTo(px, y + 3 + t * (h - 6)); g.quadraticCurveTo(px + l / 2, y + 1 + t * (h - 6), px + l, y + 3 + t * (h - 6)); g.stroke(); } g.globalAlpha = 1;
  }
  loop(now) {
    const real = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0, dt = ['pausa', 'conto'].includes(this.phase) ? 0 : real;
    this.last = now;
    this.t += dt;
    if (this.phase === 'gioco') {
      this.game.update(dt); this.ambient?.tick(dt);
      if (this.left !== null) { const before = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); if (Math.ceil(this.left) !== before) this.hud(); if (!this.left) this.end(); }
    }
    this.g.save(); this.game.draw(this.g); this.g.restore();
    this.pops = this.pops.filter((p) => (p.t += dt) < 0.8);
    for (const p of this.pops) { this.g.globalAlpha = 1 - p.t / 0.8; this.text(p.text, p.x, p.y - p.t * 40, 20, '#ffd166'); this.g.globalAlpha = 1; }
    if (this.phase === 'conto') {
      const before = Math.ceil(this.count); this.count -= real * 1.6;
      if (this.count <= 0) { this.set('gioco'); tone(784, 0.16); } else { if (Math.ceil(this.count) !== before) tone(440, 0.1); this.disc(this.W / 2, this.H * 0.46, 46, '#0a140f', 0.75); this.text(String(Math.ceil(this.count)), this.W / 2, this.H * 0.46 + 20, 56, '#ffd166'); }
    }
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }
  async finish() {
    if (this.off.signal.aborted) return;
    const { rules, c, score } = this, box = $('partita-testo');
    let r = null, problem = '';
    if (score > 0) try { r = await deps.api(`/api/germogli/${c.id}/gioco`, { gioco: rules.key, punti: Math.floor(score) }); } catch (e) { problem = e.message; }
    if (this.off.signal.aborted) return;
    [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.25), i * 110));
    box.innerHTML = `${r?.record ? '<p class="primato">Nuovo record</p>' : ''}<h2>${scoreText(rules, score)}</h2>
      ${!r?.record && this.best ? `<p class="nota">Il record da battere: ${scoreText(rules, this.best)}.</p>` : ''}
      <p>${score > 0 ? `${esc(c.name)}: "${esc(say(r?.creature ?? c, 'gioco'))}"` : 'Capita. La prossima va meglio.'}</p>
      ${r?.counted ? `<p class="nota">Questa partita ${rules.calm ? 'è servita a crescere, con calma' : 'è servita a crescere'}.</p>` : ''}${r?.pasto !== undefined ? `<p class="nota">${r.pasto ? `Merenda vera: la linfa è salita di ${r.pasto} punti su 100.` : 'Aveva già la pancia piena: la linfa è rimasta com\'era.'}</p>` : ''}${r?.rugiada ? `<p class="guadagno">${GOCCIA}${r.rugiada === 1 ? 'Una goccia' : `${r.rugiada} gocce`} di rugiada</p>` : ''}${r?.torneo ? detto(r.torneo) : ''}${problem ? `<p class="errore">${esc(problem)}</p>` : ''}
      <div class="riga"><button class="si" data-fai="ancora">Ancora</button><button data-fai="fine">Altri giochi</button></div>`;
    box.hidden = false;
    box.querySelector('[data-fai=ancora]').onclick = () => start(rules.key);
    box.querySelector('[data-fai=fine]').onclick = leave;
    // Un attimo di attesa: chi stava ancora toccando lo schermo non deve ripartire per sbaglio.
    for (const b of box.querySelectorAll('button')) b.disabled = true;
    setTimeout(() => { for (const b of box.querySelectorAll('button')) b.disabled = false; box.querySelector('[data-fai=ancora]')?.focus(); }, 700);
  }
  stop() { this.off.abort(); cancelAnimationFrame(this.frame); this.ambient?.stop(); this.ambient = null; deps.awake?.(false); this.game.stop?.(); }
}
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const num = (n) => Math.round(n).toLocaleString('it-IT');
const paths = new Map();
const pathOf = (d) => { if (!paths.has(d)) paths.set(d, new Path2D(d)); return paths.get(d); };
/** Solo le scritte chiare hanno il bordo scuro: attorno a quelle scure farebbe una macchia. */
const chiara = (c) => !PIENO.test(c) || parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 120;
/** I colori pieni diventano sfumature, una per colore: si preparano una volta e si riusano. */
const PIENO = /^#[0-9a-f]{6}$/i, sfere = new WeakMap(), volumi = new WeakMap(), aloni = new WeakMap(), di = (mappa, g) => { if (!mappa.has(g)) mappa.set(g, new Map()); return mappa.get(g); };
function sfera(g, c) {
  if (!PIENO.test(c) || !g.createRadialGradient) return null; const m = di(sfere, g); if (m.has(c)) return m.get(c);
  const s = g.createRadialGradient(-0.35, -0.42, 0.04, -0.12, -0.14, 1.16); s.addColorStop(0, mescola(c, '#fffbe8', 0.5)); s.addColorStop(0.32, mescola(c, '#fff3d0', 0.1)); s.addColorStop(0.68, mescola(c, '#24304a', 0.1)); s.addColorStop(1, mescola(c, '#1a2038', 0.46)); m.set(c, s); return s;
}
function opaca(g, c) {
  if (!PIENO.test(c) || !g.createLinearGradient) return null; const m = di(sfere, g), key = `${c}o`; if (m.has(key)) return m.get(key);
  const s = g.createLinearGradient(-0.3, -1, 0.3, 1); s.addColorStop(0, mescola(c, '#fff3cc', 0.26)); s.addColorStop(0.55, mescola(c, '#24304a', 0.04)); s.addColorStop(0.8, mescola(c, '#1a2038', 0.24)); s.addColorStop(1, mescola(c, '#1a2038', 0.5)); m.set(key, s); return s;
}
/** Quanto è grande un disegno: bastano i punti scritti nel tracciato. */
function riquadro(d) {
  let x = 0, y = 0, a = [1e9, 1e9, -1e9, -1e9]; const segna = () => { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; };
  for (const [, c, r] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const n = (r.match(/-?(?:\d*\.)?\d+/g) ?? []).map(Number), C = c.toUpperCase(), rel = c !== C, q = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 }[C]; if (!q) continue;
    for (let i = 0; i + q <= n.length; i += q) { const fx = C === 'V' ? null : n[i + q - (C === 'H' ? 1 : 2)], fy = C === 'H' ? null : n[i + q - 1]; if (fx !== null) x = rel ? x + fx : fx; if (fy !== null) y = rel ? y + fy : fy; segna(); }
  }
  return a[2] > a[0] || a[3] > a[1] ? a : null;
}
function volume(g, d, c) {
  if (!PIENO.test(c) || !g.createLinearGradient) return c; const m = di(volumi, g), key = c + d; if (m.has(key)) return m.get(key);
  const b = riquadro(d); if (!b) return c; const s = g.createLinearGradient(b[0] + (b[2] - b[0]) * 0.25, b[1], b[0] + (b[2] - b[0]) * 0.7, b[3]);
  s.addColorStop(0, mescola(c, '#fff6d8', 0.36)); s.addColorStop(0.42, c); s.addColorStop(1, mescola(c, '#1a2038', 0.36)); if (m.size > 400) m.clear(); m.set(key, s); return s;
}

const fatte = {}, icona = (k) => (fatte[k] ??= illuminaSvg(ICONS[k]));
