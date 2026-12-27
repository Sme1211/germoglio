// Salvataggio su un solo file JSON: scrittura atomica, copia precedente e una copia al giorno.
import { existsSync, mkdirSync, readFileSync, renameSync, copyFileSync, readdirSync, rmSync, openSync, writeSync, fsyncSync, closeSync } from 'node:fs';
import { join } from 'node:path';

export const SAVE_VERSION = 2;
const KEEP_DAILY = 14;

export const emptyState = () => ({ version: SAVE_VERSION, devices: {}, players: {}, people: {}, creatures: {}, collection: {}, lastTick: 0 });

function parse(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (!Number.isInteger(data.version)) throw new Error('manca la versione');
  if (data.version > SAVE_VERSION) throw Object.assign(new Error(`salvataggio di una versione più nuova (${data.version})`), { newer: true });
  if (!data.creatures || !data.devices) throw new Error('struttura non valida');
  return data;
}

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = join(dir, 'germoglio.json');
    this.daily = join(dir, 'copie');
    mkdirSync(this.daily, { recursive: true });
  }

  /** Se il file esiste ma nessuna copia è leggibile si ferma: mai ripartire da zero in silenzio. */
  load() {
    const candidates = [this.file, `${this.file}.bak`];
    if (!candidates.some(existsSync)) return emptyState();
    const problems = [];
    for (const path of candidates) {
      if (!existsSync(path)) continue;
      try {
        const data = parse(path);
        return data.version === SAVE_VERSION ? data : this.restart(path, data);
      } catch (e) {
        if (e.newer) throw e;
        problems.push(`${path}: ${e.message}`);
      }
    }
    throw new Error(`Salvataggio illeggibile, non parto per non perdere i Germogli. ${problems.join('; ')}. Copie in ${this.daily}`);
  }

  /** DNA nuovo, giardino nuovo (deciso con il proprietario): il vecchio resta in un file a parte, gli abbinamenti valgono ancora. */
  restart(path, old) {
    const aside = join(this.dir, `germoglio-v${old.version}.json`);
    if (!existsSync(aside)) copyFileSync(path, aside);
    console.log(`Giardino ricominciato da zero. Quello di prima è in ${aside}`);
    return { ...emptyState(), devices: old.devices };
  }

  save(state, today) {
    const tmp = `${this.file}.tmp`;
    const fd = openSync(tmp, 'w', 0o600);
    try { writeSync(fd, JSON.stringify(state)); fsyncSync(fd); } finally { closeSync(fd); }
    if (existsSync(this.file)) copyFileSync(this.file, `${this.file}.bak`);
    renameSync(tmp, this.file);
    const copy = join(this.daily, `${today}.json`);
    if (!existsSync(copy)) {
      copyFileSync(this.file, copy);
      for (const old of readdirSync(this.daily).filter((f) => f.endsWith('.json')).sort().slice(0, -KEEP_DAILY)) rmSync(join(this.daily, old));
    }
  }
}
