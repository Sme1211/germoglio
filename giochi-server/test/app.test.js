import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../app/pacchetto.mjs';
import { NOVITA } from '../web/novita.js';

test('il pacchetto dell\'app è completo: ogni file citato c\'è, e il server non serve', () => {
  const out = mkdtempSync(join(tmpdir(), 'gioco-'));
  build(out);
  const files = readdirSync(out, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.\w+$/.test(f));
  for (const f of files) {
    assert.match(f, /^(comune\/)?[a-z0-9-]+\.[a-z0-9]+$/, 'nome che l\'app accetta');
    const text = readFileSync(join(out, f), 'utf8');
    for (const [, path] of text.matchAll(/from '([^']+)'/g)) assert.ok(existsSync(path.startsWith('/') ? join(out, path) : join(out, f, '..', path)), `${f} cerca ${path}`);
    for (const [, path] of text.matchAll(/(?:src|href)="(\/[^"]+)"/g)) assert.ok(path === '/app.webmanifest' || existsSync(join(out, path)), `${f} cerca ${path}`);
    if (f.endsWith('.js')) assert.doesNotMatch(text, /\bfetch\(|EventSource|from 'node:/, `${f} chiama la rete`);
  }
  rmSync(out, { recursive: true });
});

test('nel pacchetto, che diventa pubblico, non c\'è niente della casa di chi lo ha scritto', () => {
  const out = mkdtempSync(join(tmpdir(), 'gioco-')); build(out);
  for (const f of readdirSync(out, { recursive: true }).filter((x) => /\.\w+$/.test(x))) assert.doesNotMatch(readFileSync(join(out, f), 'utf8'), /192\.168\.178|pct exec|proxmox|@gmail|(?<!san )giuseppe|mercurio/i, f);
  rmSync(out, { recursive: true });
});

test('novità in ordine: il numero cresce e ogni voce ha data e testo', () => {
  NOVITA.forEach((n, i) => {
    assert.ok(i === 0 || NOVITA[i - 1].numero > n.numero);
    assert.match(n.data, /^\d{4}-\d\d-\d\d$/);
    assert.ok(n.titolo && n.voci.length);
  });
});
