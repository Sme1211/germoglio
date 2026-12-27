// Il giardino da fuori casa: l'indirizzo pubblico dietro Cloudflare Access e la chiave che apre quella porta alle app.
// Facoltativo: senza fuori.json il server si raggiunge solo in casa. La chiave si consegna solo alle app già riconosciute.
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const URL_FUORI = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d{2,5})?$/, ID = /^[0-9a-f]{32}\.access$/, SEGRETO = /^[A-Za-z0-9_-]{32,128}$/; // Cloudflare ha cambiato forma alla chiave nell'agosto 2026: prima 64 cifre, ora cfast_ e 48 lettere
export const valida = (f) => Boolean(f && URL_FUORI.test(f.url) && ID.test(f.id) && SEGRETO.test(f.segreto));

/**
 * Il nome di questo server: un numero a caso, sempre lo stesso, scritto su ogni risposta. Un'app fuori casa ci riconosce
 * il suo server prima di mandare la propria chiave: 192.168.x.x in casa d'altri è un altro apparecchio.
 */
export async function identita(dir) {
  const file = join(dir, 'identita');
  try { const id = (await readFile(file, 'utf8')).trim(); if (/^[0-9a-f]{24}$/.test(id)) return id; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const id = randomBytes(12).toString('hex');
  await writeFile(file, id, { mode: 0o600 });
  return id;
}

export async function leggiFuori(dir, log = () => {}) {
  let f; try { f = JSON.parse(await readFile(join(dir, 'fuori.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') log('fuori.json non leggibile'); return null; }
  if (!valida(f)) { log('fuori.json non è valido: il giardino resta solo in casa'); return null; }
  log(`Da fuori casa: ${f.url}`);
  return { url: f.url, id: f.id, segreto: f.segreto };
}
