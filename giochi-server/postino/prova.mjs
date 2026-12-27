// Prova il postino vero, dentro il motore di Cloudflare: npm run prova (avvia da solo wrangler dev), oppure
// node prova.mjs https://indirizzo/ per controllare quello pubblicato. Lascia due giardinieri di prova, senza Germogli.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { House } from '../comune/house.js';
import { makeEnvelope } from '../comune/busta.js';

const here = fileURLToPath(new URL('.', import.meta.url)), PORT = 8797;
let base = process.argv[2], child = null;
if (!base) {
  base = `http://127.0.0.1:${PORT}/`;
  child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: here, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  child.stderr.on('data', (d) => process.stderr.write(d));
  for (let i = 0; ; i++) { try { await fetch(base); break; } catch { if (i > 80) throw new Error('wrangler non parte'); await new Promise((r) => setTimeout(r, 500)); } }
}
const ask = async (body, raw = false) => { const res = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ? body : JSON.stringify(body) }); return [res.status, await res.json()]; };
const good = async (body) => { const [status, data] = await ask(body); assert.equal(status, 200, JSON.stringify(data)); return data; };
try {
  assert.equal((await fetch(base)).status, 404, 'solo POST');
  assert.deepEqual((await ask('{', true))[0], 400);
  assert.equal((await ask('x'.repeat(130_000), true))[0], 413);
  const ada = await good({ azione: 'iscrivi', nick: 'Prova Ada' }), leo = await good({ azione: 'iscrivi', nick: 'Prova Leo' });
  assert.equal((await ask({ azione: 'stato', codice: ada.codice, segreto: 'sbagliato' }))[0], 401);
  await good({ ...ada, azione: 'amicizia', con: leo.codice, si: true }); await good({ ...leo, azione: 'amicizia', con: ada.codice, si: true });
  const house = new House({ version: 2, devices: {}, players: {}, people: {}, creatures: {}, lastTick: Date.now() }), c = house.plant({ name: 'Pino' }), id = randomBytes(16).toString('hex');
  const sent = await good({ ...ada, azione: 'proponi', id, a: leo.codice, tipo: 'dono', busta: makeEnvelope(house, c.id) });
  assert.equal(sent.proposte[0].stato, 'aperta');
  assert.equal((await good({ ...leo, azione: 'stato' })).proposte[0].offerta.name, 'Pino');
  // Due richieste nello stesso istante: ne passa una sola.
  const both = await Promise.all([ask({ ...leo, azione: 'accetta', id }), ask({ ...ada, azione: 'annulla', id })]);
  assert.deepEqual(both.map(([s]) => s).filter((s) => s === 200).length, 1, JSON.stringify(both.map(([s, d]) => [s, d.errore])));
  for (const who of [ada, leo]) for (const p of (await good({ ...who, azione: 'stato' })).proposte) await good({ ...who, azione: 'visto', id: p.id });
  for (const who of [ada, leo]) assert.deepEqual((await good({ ...who, azione: 'stato' })).proposte, []);
  await good({ ...ada, azione: 'amicizia', con: leo.codice, si: false });
  // Una stanza per lo scambio con un codice: due soli, ognuno vede il foglio dell'altro, chi è d'accordo non torna indietro.
  const uno = await good({ azione: 'stanza' }), due = await good({ azione: 'stanza', codice: uno.codice.toLowerCase() }), in1 = { azione: 'stanza', ...uno }, in2 = { azione: 'stanza', ...due };
  assert.equal((await ask({ azione: 'stanza', codice: uno.codice }))[0], 409, 'in tre no'); assert.equal((await ask({ ...in1, chiave: 'no' }))[0], 403);
  await good({ ...in1, foglio: 'A' }); assert.equal((await good({ ...in2, foglio: 'B', visto: 0 })).foglio, 'A'); assert.equal((await good({ ...in1, visto: 0 })).foglio, 'B');
  assert.deepEqual((await Promise.all([ask({ ...in1, foglio: 'A', visto: 1, fatto: true }), ask({ ...in2, esci: true })])).map(([s]) => s).filter((s) => s === 200).length, 1, 'o si conclude o si annulla');
  const vuota = { azione: 'stanza', ...await good({ azione: 'stanza' }) }; await good({ ...vuota, esci: true }); assert.equal((await ask(vuota))[0], 404);
  if (child) { let s = 200; for (let i = 0; i < 40 && s !== 429; i++) [s] = await ask({ azione: 'stanza', codice: 'ZZZZZZ' }); assert.equal(s, 429, 'i codici non si tirano a indovinare'); }
  if (child) { const idee = []; for (let i = 0; i < 6; i++) idee.push((await ask({ azione: 'suggerimento', testo: `Prova numero ${i}` }))[0]); assert.deepEqual(idee, [200, 200, 200, 200, 200, 429], 'cinque idee all\'ora'); }
  if (child) { let last = 0; for (let i = 0; i < 100 && last !== 429; i++) [last] = await ask({ azione: 'stato', codice: 'X', segreto: 'X' }); assert.equal(last, 429, 'chi esagera aspetta'); }
  console.log('Il postino funziona:', base);
} finally { child?.kill(); }
process.exit();
