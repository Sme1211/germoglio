// Quattro giochi di ascolto e di ritmo. k è la partita (vedi giochi.js).
import { SONGS, songOf } from './canzoni.js';
const NOTES = [392, 494, 587, 784];

export function memoria(k) {
  k.lives(2);
  let song = [], step = 0, clock = 1, mode = 'attesa', lit = -1, glow = 0, mood = 'curioso';
  const spots = () => {
    const tall = k.H > k.W, r = tall ? Math.min(74, k.H * 0.1) : Math.min(62, k.H * 0.16);
    return tall ? [0, 1, 2, 3].map((i) => ({ x: k.W * (i % 2 ? 0.73 : 0.27), y: k.H * (i < 2 ? 0.27 : 0.49), r })) : [0, 1, 2, 3].map((i) => ({ x: k.W * (0.2 + i * 0.2), y: k.H * 0.36, r }));
  };
  const ring = (i, time = 0.32) => { lit = i; glow = time; k.tone(NOTES[i], 0.5, 0.2, 'triangle'); };
  const listen = () => { mode = 'ascolta'; step = 0; clock = 0.7; mood = 'curioso'; };
  return {
    vede: () => ({ mode, step, song, spots: spots() }),
    begin() { song = [Math.floor(k.rand(0, 4))]; listen(); },
    update(dt) {
      glow = Math.max(0, glow - dt); if (!glow) lit = -1;
      if (mode === 'ripeti') return;
      if ((clock -= dt) > 0) return;
      if (mode === 'bravo') { song.push(Math.floor(k.rand(0, 4))); return listen(); }
      if (mode === 'ancora') return listen();
      if (step < song.length) { ring(song[step++]); clock = Math.max(0.36, 0.68 - song.length * 0.025); } else { mode = 'ripeti'; step = 0; }
    },
    down(p) {
      if (mode !== 'ripeti') return;
      const i = spots().findIndex((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.r + 12);
      if (i < 0) return;
      ring(i); k.buzz(18);
      if (i !== song[step]) { mode = 'ancora'; clock = 1.3; mood = 'triste'; return k.hurt(); }
      k.add(1);
      if (++step === song.length) { mode = 'bravo'; clock = 0.9; mood = 'scatenato'; }
    },
    draw() {
      k.scene(['#7a4d57', '#4b4f4c', '#28533b'], 0.86);
      spots().forEach((s, i) => {
        const on = lit === i, r = s.r * (on ? 1.12 : 1), turn = on ? Math.sin(k.t * 30) * 0.08 : 0;
        if (on) k.alone(s.x, s.y, r * 1.9, '#fff0c0', 0.75);
        k.figura(`campana${i}`, s.x, s.y - r * 0.08, r * 2.14, { turn });
      });
      k.me(k.W / 2, k.H * 0.95, Math.min(150, k.H * 0.32), mood);
      k.text(mode === 'ripeti' ? 'Tocca a te' : mode === 'ascolta' ? 'Ascolta' : mode === 'bravo' ? 'Giusto' : 'Riproviamo', k.W / 2, k.H > k.W ? k.H * 0.665 : k.H * 0.64, 22);
    },
  };
}

export function lumache(k) {
  const BEAT = 0.62, LONG = 34;
  let beat = 0, run = [0, 0, 0], pace = [0, 0, 0], push = 0, hit = '', shown = 0, tapped = -1, place = 0, over = 0;
  const rival = [k.rand(0.9, 1.04), k.rand(0.84, 1)];
  const lane = (i) => k.H * (0.42 + i * 0.17), road = () => k.W - 104;
  return {
    vede: () => ({ beat, every: BEAT, run }),
    update(dt) {
      if (over) return;
      const before = Math.floor(beat / BEAT); beat += dt; shown = Math.max(0, shown - dt); push = Math.max(0, push - dt * 0.55);
      if (Math.floor(beat / BEAT) !== before) k.tone(before % 4 === 3 ? 330 : 247, 0.07, 0.08, 'triangle');
      pace = [0.62 + push, rival[0] * (0.92 + 0.22 * Math.sin(k.t * 0.8)), rival[1] * (0.92 + 0.22 * Math.sin(k.t * 0.7 + 2))];
      pace.forEach((v, i) => { run[i] += (v * dt) / LONG * 1.12; });
      if (run[0] >= 1) { place = 1 + run.slice(1).filter((r) => r >= 1).length; over = 1; const bonus = [100, 60, 30][place - 1]; k.add(bonus, k.W / 2, k.H * 0.5); k.tone(784, 0.5); k.end(); }
    },
    down() {
      const n = Math.round(beat / BEAT), off = Math.abs(beat - n * BEAT);
      if (over || n === tapped) return;
      tapped = n; shown = 0.45;
      if (off < 0.075) { hit = 'Perfetto'; push = Math.min(0.72, push + 0.2); k.add(3); k.tone(880, 0.12); k.buzz(15); }
      else if (off < 0.15) { hit = 'Bene'; push = Math.min(0.72, push + 0.11); k.add(1); k.tone(660, 0.1); }
      else { hit = beat > n * BEAT ? 'Tardi' : 'Presto'; push = Math.max(0, push - 0.1); }
    },
    draw() {
      k.scene(['#8cc7dc', '#6fae8c', '#549a70'], 0.32);
      k.erba(lane(0) - k.H * 0.085, 0.1); for (let i = 0; i < 3; i++) { k.g.fillStyle = i % 2 ? 'rgba(238,244,205,.1)' : 'rgba(10,30,20,.1)'; k.g.fillRect(0, lane(i) - k.H * 0.085, k.W, k.H * 0.17); }
      const end = 46 + road();
      for (let i = 0; i < 12; i++) { k.g.fillStyle = i % 2 ? '#e9dfc9' : '#4a3a30'; k.g.fillRect(end + 26, lane(0) - k.H * 0.085 + i * k.H * 0.0425, 9, k.H * 0.0425); }
      [1, 2, 0].forEach((i) => {
        const x = 46 + Math.min(1.02, run[i]) * road(), y = lane(i) + k.H * 0.045, wig = Math.sin(k.t * 6 * pace[i] + i) * 3;
        k.oval(x, y + 5, 40, 5, 'rgba(12,24,14,.35)'); k.figura(`lumaca${i}`, x + 2, y - 18, 88, { flip: true, largo: 1 + wig * 0.012 });
        if (!i) k.me(x - 4, y - 32 + wig * 0.6, 74, shown && hit === 'Perfetto' ? 'scatenato' : 'felice');
      });
      const phase = (beat % BEAT) / BEAT, near = Math.min(phase, 1 - phase) * 2, X = k.W / 2, Y = k.H * 0.17;
      k.disc(X, Y, 24, near < 0.24 ? '#d9a441' : '#2f5444'); k.figura('foglia', X, Y, 27, { alpha: 0.9 }); k.g.strokeStyle = '#fffaf0'; k.g.lineWidth = 4; k.g.beginPath(); k.g.arc(X, Y, 24 + (1 - phase) * 40, 0, 7); k.g.stroke();
      if (shown) k.text(hit, X, Y + 62, 22);
    },
  };
}

export function respiro(k) {
  const [IN, FULL, OUT, EMPTY] = k.choice.beat, LONG = IN + FULL + OUT + EMPTY, CYCLES = k.choice.times;
  let t = -1, held = false, good = 0, total = 0, n = 0, size = 0;
  /** A che punto è il respiro: 0 inspira, 1 trattieni pieno, 2 espira, 3 trattieni vuoto; e quanto manca. */
  const part = () => { const c = Math.max(0, t) % LONG; return c < IN ? [0, IN - c] : c < IN + FULL ? [1, IN + FULL - c] : c < IN + FULL + OUT ? [2, IN + FULL + OUT - c] : [3, LONG - c]; };
  return {
    begin() { t = 0; },
    update(dt) {
      const before = Math.floor(t / LONG), [was] = part(); t += dt;
      const [now, left] = part();
      size = [0.5 + Math.cos((left / IN) * Math.PI) / 2, 1, 0.5 - Math.cos((left / OUT) * Math.PI) / 2, 0][now];
      total += dt; if (held === now < 2) good += dt;
      if (Math.floor(t / LONG) !== before && t > 1) { if (good / total > 0.62) { k.add(1, k.W / 2, k.H * 0.2); k.tone(523, 0.9, 0.1); } good = total = 0; if (++n === CYCLES) k.end(); }
      if (now !== was || t === dt) k.tone([294, 330, 220, 196][now], 1.6, 0.06);
    },
    down() { held = true; }, up() { held = false; },
    draw() {
      const { W, H } = k; k.scene(['#141a33', '#1b2340', '#232c4d'], 0.8); k.g.fillStyle = 'rgba(8,22,30,.42)'; k.g.fillRect(0, 0, W, H);
      const q = Math.min(1, H / 520), X = W / 2, Y = H * 0.44, R = (70 + size * 72) * q, [now, left] = part();
      k.alone(X, Y, R * 1.75, '#9fe6c8', 0.55); k.disc(X, Y, R, held ? '#5fc7a8' : '#3f8f82');
      k.me(X, Y + (46 + size * 14) * q, (118 + size * 34) * q, 'beato', { sleep: now > 1 && left > 0.4 });
      k.text(t < 0 ? '' : ['Inspira, tieni premuto', 'Trattieni, tieni premuto', 'Espira, lascia', 'Resta vuoto'][now], X, H * 0.85, 21); if (t >= 0) k.text(String(Math.ceil(left)), X, H * 0.85 + 26, 18, '#8ff0cb'); // sotto, i respiri fatti
      for (let i = 0; i < CYCLES; i++) k.disc(X + (i - (CYCLES - 1) / 2) * 20, Math.max(H * 0.92, H * 0.85 + 46), 5, i < n ? '#ffd166' : '#28505a');
    },
  };
}

respiro.choices = [{ key: 'lungo', name: 'Lungo 4-6', beat: [4, 0, 6, 0], times: 7 }, { key: 'quadrato', name: 'Quadrato 4-4-4-4', beat: [4, 4, 4, 4], times: 6 }, { key: 'notte', name: 'Notte 4-7-8', beat: [4, 7, 8, 0], times: 4 }];
respiro.ask = 'Quale ritmo'; respiro.first = 'lungo';

/** Quante stelle vale una canzone intera: uguale per tutte, così il record è uno solo. */
const STARS = 32;
/** Come un carillon: la nota, la sua ottava e un tocco di metallo. */
const chime = (k, f, long, volume) => { k.tone(f, Math.min(1.6, 0.5 + long), volume); k.tone(f * 2, 0.5, volume * 0.35, 'triangle'); k.tone(f * 4, 0.12, volume * 0.18); };
export function ninnaNanna(k) {
  const AHEAD = 1.7, START = 1.8, NEAR = 0.22;
  const pick = k.choice ?? SONGS[Math.floor(Math.random() * SONGS.length)], song = songOf(pick);
  const taps = song.taps.map((s, i) => ({ ...s, at: s.at + START, side: i % 2 ? 1 : -1 }));
  let t = 0, n = 0, b = 0, hits = 0, flash = 0, swing = 0, push = 0.35;
  return {
    taps, now: () => t,
    update(dt) {
      t += dt; flash = Math.max(0, flash - dt); push = Math.max(0.35, push - dt * 0.12); swing += dt * 2.6;
      // La melodia suona sempre, così la canzone si riconosce; chi dondola a tempo aggiunge le campanelle.
      for (; n < song.notes.length && song.notes[n].at + START <= t; n++) chime(k, song.notes[n].hz, song.notes[n].long, 0.11);
      for (; b < song.bass.length && song.bass[b].at + START <= t; b++) k.tone(song.bass[b].hz, 1, 0.055);
      for (const s of taps) if (!s.done && t > s.at + NEAR) s.done = s.missed = true;
      if (t > song.length + START + 0.8) k.end();
    },
    down() {
      const s = taps.find((x) => !x.done && Math.abs(x.at - t) < NEAR);
      if (!s) return;
      s.done = true; hits++; flash = 0.25; push = Math.min(1, push + 0.12); k.buzz(10);
      const stars = Math.floor((STARS * hits) / taps.length); if (stars > k.score) k.add(stars - k.score);
      k.tone(s.hz * 1.5, 0.7, 0.07); k.tone(s.hz * 2, 0.9, 0.08);
    },
    draw(g) {
      k.scene(['#141a33', '#1b2340', '#232c4d'], 0.88);
      for (let i = 0; i < 34; i++) k.disc((i * 61.8 * 3.7) % k.W, (i * 37.3 * 2.1) % (k.H * 0.6), 1 + (i % 3) * 0.5, '#fff6dc', 0.4 + 0.4 * Math.abs(Math.sin(k.t + i)));
      const X = k.W / 2, Y = k.H * 0.4, tilt = Math.sin(swing) * 0.16 * push;
      k.alone(X, Y, 58, '#ffe6a3', 0.4 + flash * 2); g.strokeStyle = '#ffe6a3'; g.lineWidth = 4; g.beginPath(); g.arc(X, Y, 27, 0, 7); g.stroke();
      for (const s of taps) { const left = s.at - t; if (s.done && !s.missed) continue; if (left < -0.35 || left > AHEAD) continue; const d = left / AHEAD; const sx = X + s.side * d * k.W * 0.34, sy = Y - d * k.H * 0.34 + Math.max(0, -left) * 90; if (!s.missed) k.alone(sx, sy, 30, '#ffe6a0', 0.6); k.figura(s.missed ? 'spenta' : 'stella', sx, sy, 38); }
      if (t < START + 2.4) k.text(pick.name, X, Y + 66, 19, '#ffe6a3');
      // La culla dondola sul suo punto d'appoggio; chi dorme sporge ben sopra il bordo.
      g.save(); g.translate(X, k.H * 0.97); g.rotate(tilt);
      k.figura('cuscino', 0, -52, 156);
      k.me(0, -44, 118, 'beato', { sleep: hits > 9 || k.phase === 'fine' });
      k.figura('culla', 0, -21, 176);
      g.restore();
    },
  };
}
ninnaNanna.choices = SONGS; ninnaNanna.ask = 'Quale canzone';
