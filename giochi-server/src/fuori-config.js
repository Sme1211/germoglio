// Apre alle app la porta da fuori casa. Righe in ingresso: indirizzo pubblico, Client ID e Client Secret del token di servizio
// di Cloudflare Access. "no" come indirizzo toglie tutto. Si prova prima di salvare; il segreto non compare mai a schermo.
import { chmodSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { ID, SEGRETO, URL_FUORI } from './fuori.js';

const [url = '', id = '', segreto = ''] = (await text(process.stdin)).split('\n').map((s) => s.trim().replace(/^CF-Access-Client-(?:Id|Secret):\s*/i, ''));
const fail = (why) => { console.error(`Non ha funzionato: ${why}. Non ho cambiato niente.`); process.exit(1); };
const file = join(process.env.DATI, 'fuori.json');
if (url === 'no') { rmSync(file, { force: true }); console.log('Tolto: le app raggiungono il server solo in casa.'); process.exit(0); }
if (!URL_FUORI.test(url)) fail('l\'indirizzo deve essere tipo https://giardino.esempio.it');
if (!ID.test(id)) fail('il Client ID finisce con .access');
if (!SEGRETO.test(segreto)) fail('il Client Secret non sembra completo: ricopialo tutto, senza spazi');
const prova = (headers) => fetch(`${url}/api/io`, { headers, redirect: 'manual', signal: AbortSignal.timeout(15_000) });
try {
  const nuda = await prova({}); // senza chiave la porta deve restare chiusa
  if (nuda.headers.get('x-germoglio')) fail('l\'indirizzo risponde anche senza chiave: davanti manca Cloudflare Access');
  const r = await prova({ 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': segreto });
  if (!r.headers.get('x-germoglio')) fail([302, 401, 403].includes(r.status) ? 'Cloudflare non accetta questa chiave' : `dietro l'indirizzo non risponde Germoglio (${r.status})`);
} catch (e) { fail(`l'indirizzo non risponde (${e.cause?.code ?? e.message})`); }
writeFileSync(file, JSON.stringify({ url, id, segreto }), { mode: 0o600 }); chmodSync(file, 0o600);
console.log(`Fatto: ${url} risponde solo a chi ha la chiave. Le app la ricevono la prossima volta che si aprono in casa.`);
