// La strada da fuori casa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import https from 'node:https';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/server.js';

const CHIAVE = { url: 'https://giardino.esempio.it', id: `${'a1'.repeat(16)}.access`, segreto: `cfast_${'aZ9b'.repeat(12)}` }; // la forma di Cloudflare da agosto 2026
const cartella = (files = {}) => { const dir = mkdtempSync(join(tmpdir(), 'fuori-')); for (const [f, d] of Object.entries(files)) writeFileSync(join(dir, f), JSON.stringify(d)); return dir; };
async function start(dir, log = () => {}) {
  const app = await createApp({ dir, log, fetcher: async () => { throw new Error('spento'); } }); await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`, get = (path, headers) => fetch(base + path, { headers });
  const token = async () => (await (await fetch(`${base}/api/abbina`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codice: await app.newCode(), nickname: 'Pina', password: 'una-parola-lunga', nome: 'PC', tipo: 'pc' }) })).json()).token;
  return { app, get, token };
}

test('la chiave da fuori casa va solo alle app riconosciute, e il server ha sempre lo stesso nome', async () => {
  const dir = cartella({ 'fuori.json': CHIAVE }), s = await start(dir), t = await s.token(), app = { 'x-germoglio-app': '1' }, io = { authorization: `Bearer ${t}` };
  const nome = (await s.get('/')).headers.get('x-germoglio'); assert.match(nome, /^[0-9a-f]{24}$/);
  assert.equal((await s.get('/api/fuori', app)).status, 401); assert.equal((await s.get('/api/fuori', io)).status, 404, 'una pagina nel browser non la riceve');
  assert.deepEqual(await (await s.get('/api/fuori', { ...app, ...io })).json(), { fuori: { ...CHIAVE, casa: nome } });
  await s.app.close(); const again = await start(dir); assert.equal((await again.get('/api/io')).headers.get('x-germoglio'), nome); await again.app.close(); rmSync(dir, { recursive: true, force: true });
});
test('la chiave vecchia di Cloudflare, tutta cifre, vale ancora', async () => {
  const dir = cartella({ 'fuori.json': { ...CHIAVE, segreto: 'b2'.repeat(32) } }), s = await start(dir), t = await s.token();
  assert.equal((await (await s.get('/api/fuori', { 'x-germoglio-app': '1', authorization: `Bearer ${t}` })).json()).fuori.segreto, 'b2'.repeat(32)); await s.app.close(); rmSync(dir, { recursive: true, force: true });
});
test('senza porta, o con un file sbagliato, si resta in casa', async () => {
  for (const f of [{}, { 'fuori.json': { ...CHIAVE, url: 'http://giardino.esempio.it' } }, { 'fuori.json': { ...CHIAVE, segreto: 'corto' } }]) {
    const dir = cartella(f), said = [], s = await start(dir, (x) => said.push(x)), t = await s.token();
    assert.deepEqual(await (await s.get('/api/fuori', { 'x-germoglio-app': '1', authorization: `Bearer ${t}` })).json(), { fuori: null }); assert.ok(!said.join().includes('corto'));
    await s.app.close(); rmSync(dir, { recursive: true, force: true });
  }
});
test('germoglio-fuori: rifiuta righe sbagliate senza scrivere e senza ripetere il segreto', async () => {
  const dir = cartella(), run = (...righe) => new Promise((ok) => { const p = spawn(process.execPath, [fileURLToPath(new URL('../src/fuori-config.js', import.meta.url))], { env: { ...process.env, DATI: dir } }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('exit', (code) => ok([code, out])); p.stdin.end(righe.join('\n')); });
  for (const righe of [['http://x.it', CHIAVE.id, CHIAVE.segreto], [CHIAVE.url, 'x', CHIAVE.segreto], [CHIAVE.url, CHIAVE.id, 'parola'], ['https://127.0.0.1', CHIAVE.id, CHIAVE.segreto]]) { const [code, out] = await run(...righe); assert.equal(code, 1, out); assert.ok(!out.includes(righe[2])); }
  assert.ok(!existsSync(join(dir, 'fuori.json'))); assert.equal((await run('no'))[0], 0); rmSync(dir, { recursive: true, force: true });
});
test('germoglio-fuori: salva solo se la porta è chiusa a chi non ha la chiave', async (t) => {
  const dir = cartella(), k = join(dir, 'k.pem'), c = join(dir, 'c.pem');
  if (spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=prova', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', k, '-out', c], { env: { ...process.env, MSYS_NO_PATHCONV: '1' } }).status !== 0) { rmSync(dir, { recursive: true, force: true }); return t.skip('manca openssl'); }
  let aperta = true, rifiuto = 403; const porta = https.createServer({ key: readFileSync(k), cert: readFileSync(c) }, (q, r) => { const ok = aperta || (q.headers['cf-access-client-id'] === CHIAVE.id && q.headers['cf-access-client-secret'] === CHIAVE.segreto); r.writeHead(ok ? 401 : rifiuto, ok ? { 'x-germoglio': 'c3'.repeat(12) } : {}); r.end(); });
  await new Promise((r) => porta.listen(0, '127.0.0.1', r)); const url = `https://127.0.0.1:${porta.address().port}`;
  const run = (segreto) => new Promise((ok) => { const p = spawn(process.execPath, [fileURLToPath(new URL('../src/fuori-config.js', import.meta.url))], { env: { ...process.env, DATI: dir, NODE_EXTRA_CA_CERTS: c } }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('exit', (code) => ok([code, out])); p.stdin.end(`${url}\nCF-Access-Client-Id: ${CHIAVE.id}\n${segreto}\n`); });
  try {
    let [code, out] = await run(CHIAVE.segreto); assert.equal(code, 1); assert.match(out, /manca Cloudflare Access/);
    aperta = false; [code, out] = await run('0'.repeat(64)); assert.equal(code, 1); assert.match(out, /non accetta/); assert.ok(!existsSync(join(dir, 'fuori.json')));
    rifiuto = 401; [code, out] = await run('0'.repeat(64)); assert.equal(code, 1); assert.match(out, /non accetta/, 'Cloudflare a volte dice 401'); assert.ok(!existsSync(join(dir, 'fuori.json')));
    [code, out] = await run(CHIAVE.segreto); assert.equal(code, 0, out); assert.ok(!out.includes(CHIAVE.segreto)); assert.deepEqual(JSON.parse(readFileSync(join(dir, 'fuori.json'), 'utf8')), { url, id: CHIAVE.id, segreto: CHIAVE.segreto });
  } finally { porta.closeAllConnections(); await new Promise((r) => porta.close(r)); rmSync(dir, { recursive: true, force: true }); }
});
