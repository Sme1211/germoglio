// Prepara i file di una versione per la pagina pubblica: i programmi e aggiornamenti.json, che le app leggono per sapere se c'è qualcosa di nuovo.
// Uso: node app/rilascio.mjs CARTELLA telefono.apk orologio.apk [pc.exe]   Senza il terzo, il programma per PC non si pubblica e non viene annunciato.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [outArg, telefono, orologio, pc] = process.argv.slice(2);
if (!orologio) throw new Error('Uso: node app/rilascio.mjs CARTELLA telefono.apk orologio.apk [pc.exe]');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'germoglio'), out = resolve(outArg), read = (...p) => readFileSync(join(root, ...p), 'utf8');
const gradle = (app) => { const t = read(app, 'build.gradle.kts'); return { codice: Number(/versionCode = (\d+)/.exec(t)[1]), nome: /versionName = "([^"]+)"/.exec(t)[1] }; };
const tel = gradle('telefono'), nome = tel.nome;
for (const [chi, v] of [['orologio', gradle('orologio').nome], ['pc', JSON.parse(read('pc', 'package.json')).version]]) if (v !== nome) throw new Error(`Versioni diverse: telefono ${nome}, ${chi} ${v}`);
const novita = JSON.parse(read('telefono', 'novita.json')), base = `https://github.com/Sme1211/germoglio/releases/download/v${nome}/`;

mkdirSync(out, { recursive: true });
const metti = (da, chi, tipo) => { const file = `germoglio-${chi}-${nome}.${tipo}`; copyFileSync(da, join(out, file)); return { url: base + file, sha256: createHash('sha256').update(readFileSync(da)).digest('hex') }; };
writeFileSync(join(out, 'aggiornamenti.json'), JSON.stringify({
  app: { ...tel, ...metti(telefono, 'telefono', 'apk'), novita },
  orologio: { ...gradle('orologio'), ...metti(orologio, 'orologio', 'apk') },
  ...(pc && { pc: { nome, ...metti(pc, 'pc', 'exe'), novita } }),
}, null, 1));
console.log(`Germoglio ${nome} (${tel.codice}) pronto in ${out}`);
