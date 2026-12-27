// Chiede al server acceso un codice di abbinamento e lo mostra. Vale 10 minuti e una volta sola.
import { readFileSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.env.DATI ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'dati');
const file = join(dir, 'codice-abbinamento');
try {
  const pid = Number(readFileSync(join(dir, 'pid'), 'utf8'));
  rmSync(file, { force: true });
  process.kill(pid, 'SIGUSR2');
} catch (e) {
  console.error(`Il server non risponde (${e.code ?? e.message}). È acceso?`);
  process.exit(1);
}
for (let i = 0; i < 30; i++) {
  await new Promise((ok) => setTimeout(ok, 100));
  try {
    if (statSync(file).size !== 6) continue;
    const c = readFileSync(file, 'utf8');
    console.log(`\nCodice di abbinamento: ${c.slice(0, 3)} ${c.slice(3)}\nVale 10 minuti e per un solo dispositivo.\n`);
    process.exit(0);
  } catch { /* non ancora scritto */ }
}
console.error('Il server non ha scritto il codice.');
process.exit(1);
