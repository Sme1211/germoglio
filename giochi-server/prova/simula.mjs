// Tante partite con giocatori finti di tre bravure: durata, punti e momenti vuoti di ogni gioco.
// node prova/simula.mjs [gioco ...] [--partite 60]
import { LEVELS, SIMULATED, survey } from '../test/robot.js';
const args = process.argv.slice(2), at = args.indexOf('--partite'), runs = at < 0 ? 40 : Number(args.splice(at, 2)[1]);
console.log('gioco          livello        mediana  corta   lunga  infinite  punti  migliore  vuoto');
for (const key of args.length ? args : SIMULATED) for (const level of Object.keys(LEVELS)) {
  const r = survey(key, level, runs), s = (n) => `${n.toFixed(0)}s`.padStart(7);
  console.log(`${key.padEnd(14)} ${level.padEnd(13)} ${s(r.seconds)} ${s(r.short)} ${s(r.long)} ${`${Math.round(r.endless * 100)}%`.padStart(8)} ${String(r.score).padStart(7)} ${String(r.best).padStart(8)} ${`${r.gap.toFixed(1)}s`.padStart(7)}`);
}
