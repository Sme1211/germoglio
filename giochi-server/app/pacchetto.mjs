// Prepara il gioco per l'app: pagine, regole e disegni in una cartella sola, con app/casa.js al posto del server.
// Uso: node app/pacchetto.mjs CARTELLA
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOVITA } from '../web/novita.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ONLY_SERVER = ['anteprima.html', 'app.webmanifest', 'casa.js'], ONLY_APP = { 'casa.js': 'casa.js', 'scambi.js': 'scambi-app.js', 'polso.js': 'polso-app.js', 'richiami.js': 'richiami-app.js', 'tasca.html': 'tasca.html', 'tasca.js': 'tasca.js' };
/** Dove abita il postino degli scambi via Internet (vedi postino/): vuoto finché non è pubblicato. */
export const posta = () => { const a = readFileSync(join(root, 'postino', 'indirizzo.txt'), 'utf8').trim(); if (a && !/^https:\/\/[a-z0-9.-]+\/$/.test(a)) throw new Error(`Indirizzo del postino non valido: ${a}`); return a; };

export function build(out) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'comune'), { recursive: true });
  for (const f of readdirSync(join(root, 'web'))) if (!ONLY_SERVER.includes(f)) cpSync(join(root, 'web', f), join(out, f));
  for (const f of readdirSync(join(root, 'comune'))) cpSync(join(root, 'comune', f), join(out, 'comune', f));
  for (const [from, to] of Object.entries(ONLY_APP)) cpSync(join(root, 'app', from), join(out, to));
  writeFileSync(join(out, 'versione.json'), JSON.stringify({ numero: NOVITA[0].numero, posta: posta() }));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Uso: node app/pacchetto.mjs CARTELLA');
  build(process.argv[2]);
  console.log(`Gioco ${NOVITA[0].numero} pronto in ${process.argv[2]}`);
}
