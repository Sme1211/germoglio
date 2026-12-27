// Generatore casuale con sequenza nostra (SplitMix64): lo stesso seme dà sempre
// lo stesso Germoglio, su qualsiasi versione di Node e, se servirà, su altri linguaggi.
const MASK = (1n << 64n) - 1n;

/** Trasforma un testo in un numero a 64 bit (FNV-1a). */
export function hash64(text) {
  let h = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(String(text))) {
    h = ((h ^ BigInt(byte)) * 0x100000001b3n) & MASK;
  }
  return h;
}

export class Rng {
  constructor(seed) {
    this.state = (typeof seed === 'bigint' ? seed : hash64(seed)) & MASK;
  }
  nextU64() {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & MASK;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK;
    return z ^ (z >> 31n);
  }
  /** Numero tra 0 (compreso) e 1 (escluso). */
  float() {
    return Number(this.nextU64() >> 11n) / 2 ** 53;
  }
  range(min, max) {
    return min + this.float() * (max - min);
  }
  int(n) {
    return Math.floor(this.float() * n);
  }
  chance(p) {
    return this.float() < p;
  }
  pick(list) {
    return list[this.int(list.length)];
  }
}
