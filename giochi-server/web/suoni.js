// I suoni del giardino per i giochi di relax: pioggia, vento, ruscello... fatti al momento, senza file da scaricare.
export const SUONI = [
  { key: 'ruscello', name: 'Ruscello' }, { key: 'pioggia', name: 'Pioggia' }, { key: 'vento', name: 'Vento' },
  { key: 'uccellini', name: 'Uccellini' }, { key: 'grilli', name: 'Grilli' }, { key: 'campanelle', name: 'Campanelle' },
];
const FIVE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]; // scala di cinque note: suona bene in qualunque ordine
const rand = (a, b) => a + Math.random() * (b - a);

export class Ambiente {
  constructor(audio) {
    this.audio = audio; this.live = new Map(); this.clock = {};
    this.master = audio.createGain(); this.master.gain.value = 0; this.master.connect(audio.destination);
  }
  /** Alza o abbassa tutto insieme: in pausa zero. */
  volume(v) { this.master.gain.setTargetAtTime(v, this.audio.currentTime, v ? 0.5 : 0.12); }
  /** level da 0 a 1; il passaggio è sempre lento. */
  set(key, level) {
    let s = this.live.get(key);
    if (!s) {
      if (!level) return;
      s = { out: this.audio.createGain(), nodes: [], level: 0 };
      s.out.gain.value = 0; s.out.connect(this.master);
      this[`make_${key}`]?.(s);
      this.live.set(key, s);
    }
    if (s.level === level) return;
    s.level = level;
    s.out.gain.setTargetAtTime(level, this.audio.currentTime, key === 'sabbia' ? 0.06 : 0.7);
  }
  stop() {
    const at = this.audio.currentTime + 0.6;
    this.volume(0);
    for (const s of this.live.values()) for (const n of s.nodes) n.stop(at);
    this.live.clear();
    setTimeout(() => this.master.disconnect(), 900);
  }

  // ---------- rumori continui ----------
  /** Quattro secondi di fruscio che si ripetono senza scatti; soft: più cupo, come il vento. */
  hiss(soft) {
    const { audio } = this, n = audio.sampleRate * 4, buffer = audio.createBuffer(1, n, audio.sampleRate), d = buffer.getChannelData(0);
    let v = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = soft ? (v = (v + 0.02 * w) / 1.02) * 3.5 : w; }
    if (soft) { const jump = d[n - 1] - d[0]; for (let i = 0; i < n; i++) d[i] -= (jump * i) / n; }
    return buffer;
  }
  noise(s, soft, filters, volume) {
    const src = this.audio.createBufferSource();
    src.buffer = this.hiss(soft); src.loop = true;
    let node = src;
    const made = filters.map(([type, freq, q]) => { const f = this.audio.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q ?? 0.7; node = node.connect(f); return f; });
    const g = this.audio.createGain();
    g.gain.value = volume; node.connect(g).connect(s.out);
    src.start(); s.nodes.push(src);
    return { filters: made, gain: g };
  }
  /** Un'onda lentissima che muove un valore: il vento che va e viene. */
  sway(s, param, every, amount) {
    const o = this.audio.createOscillator(), g = this.audio.createGain();
    o.frequency.value = 1 / every; g.gain.value = amount; o.connect(g).connect(param);
    o.start(); s.nodes.push(o);
  }
  make_pioggia(s) { this.noise(s, false, [['highpass', 900], ['lowpass', 6500]], 0.045); }
  make_vento(s) {
    const { filters: [f], gain } = this.noise(s, true, [['bandpass', 420, 0.6]], 0.55);
    this.sway(s, f.frequency, 11, 220); this.sway(s, gain.gain, 7, 0.22);
  }
  make_ruscello(s) {
    const { filters: [f] } = this.noise(s, false, [['bandpass', 850, 0.8]], 0.075);
    this.sway(s, f.frequency, 3.1, 160);
    this.sway(s, this.noise(s, false, [['bandpass', 2300, 1.4]], 0.028).gain.gain, 1.7, 0.01);
  }
  make_sabbia(s) { this.noise(s, false, [['bandpass', 2600, 0.7]], 0.09); }

  // ---------- suoni che arrivano ogni tanto ----------
  ping(s, freq, seconds, volume, { to = freq, delay = 0 } = {}) {
    const o = this.audio.createOscillator(), g = this.audio.createGain(), t = this.audio.currentTime + delay;
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + seconds);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + Math.min(0.012, seconds / 4)); g.gain.exponentialRampToValueAtTime(0.0005, t + seconds);
    o.connect(g).connect(s.out); o.start(t); o.stop(t + seconds + 0.02);
  }
  every(key, dt, min, max, run) {
    const s = this.live.get(key);
    if (!s?.level) return;
    this.clock[key] = (this.clock[key] ?? rand(0, min)) - dt;
    if (this.clock[key] <= 0) { this.clock[key] = rand(min, max); run(s); }
  }
  tick(dt) {
    this.every('pioggia', dt, 0.05, 0.2, (s) => this.ping(s, rand(1400, 3600), 0.03, 0.012, { to: 900 }));
    this.every('ruscello', dt, 0.08, 0.4, (s) => { const f = rand(380, 760); this.ping(s, f, 0.07, 0.022, { to: f * 1.7 }); });
    this.every('grilli', dt, 0.55, 0.95, (s) => { const f = rand(4100, 4400); for (let i = 0; i < 3; i++) this.ping(s, f, 0.035, 0.022, { delay: i * 0.055 }); });
    this.every('uccellini', dt, 1.6, 5.5, (s) => {
      const f = rand(2300, 3600), n = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5 ? 1.25 : 0.8, gap = rand(0.13, 0.19);
      for (let i = 0; i < n; i++) this.ping(s, f * rand(0.94, 1.06), 0.11, 0.03, { to: f * up, delay: i * gap });
    });
    this.every('campanelle', dt, 1.2, 4.2, (s) => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const f = FIVE[Math.floor(Math.random() * FIVE.length)]; this.ping(s, f, 2.8, 0.045, { delay: i * 0.22 }); this.ping(s, f * 2.76, 0.9, 0.012, { delay: i * 0.22 }); }
    });
  }
}
