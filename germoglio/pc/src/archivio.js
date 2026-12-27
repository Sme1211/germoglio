// I file dell'app. Ogni scrittura è tutta o niente: se il PC si spegne in mezzo resta quello di prima.
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export class Files {
  constructor(folder) { this.folder = folder; mkdirSync(folder, { recursive: true }); }
  path(name) {
    if (!/^[a-z]{1,30}$/.test(name)) throw new Error('Nome non valido');
    return join(this.folder, `${name}.json`);
  }
  read(name) { try { return readFileSync(this.path(name), 'utf8'); } catch { return ''; } }
  json(name) { try { return JSON.parse(this.read(name)); } catch { return null; } }
  write(name, text) {
    const path = this.path(name);
    try {
      const fd = openSync(`${path}.nuovo`, 'w');
      try { writeFileSync(fd, text); fsyncSync(fd); } finally { closeSync(fd); }
      renameSync(`${path}.nuovo`, path);
      return true;
    } catch { return false; }
  }
}
