// I suggerimenti di chi gioca: dal postino al server di chi fa il gioco, e nessun altro li vede.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server.js';
import { Idee } from '../src/idee.js';
import { startPostino } from '../postino/locale.js';

async function start() {
  const dir = mkdtempSync(join(tmpdir(), 'idee-server-')), app = await createApp({ dir, log: () => {}, fetcher: async () => { throw new Error('spento'); } }); await new Promise((r) => app.server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = async (path, body, token) => { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  const enter = async (nickname) => (await post('/api/abbina', { codice: await app.newCode(), nickname, password: 'una-parola-lunga', nome: 'PC', tipo: 'browser' }))[1].token;
  return { app, post, enter, io: async (token) => (await fetch(`${base}/api/io`, { headers: { authorization: `Bearer ${token}` } })).json(), async stop() { await app.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('i suggerimenti: il server li prende dal postino con la sua firma, li vede solo il primo profilo', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'idee-')), posta = await startPostino(); let ora = Date.now(); const manda = (testo) => posta.post.ask({ azione: 'suggerimento', testo, versione: '0.12.2 17', schermo: 'telefono' });
  const apri = async () => new Idee({ dir, posta: posta.url, now: () => ora }).apri(); let i = await apri(); await manda('Vorrei un laghetto');
  await i.guarda(); assert.equal(i.vista(), null, 'non riconosciuto: la pagina non c\'è'); posta.post.lettore = i.pubblica;
  ora += 61_000; await i.guarda(); assert.equal(i.vista().nuove, 1); assert.equal(i.vista().voci[0].testo, 'Vorrei un laghetto');
  await i.cambia({ letti: true }); assert.equal(i.vista().nuove, 0); await manda('Le rane'); await manda('Una canoa'); await i.guarda(); assert.equal(i.vista().voci.length, 1, 'non più di una passata al minuto');
  ora += 61_000; await i.guarda(); assert.equal(i.vista().nuove, 2); const tolto = i.vista().voci[0].id; await i.cambia({ via: tolto });
  const pub = i.pubblica; i = await apri(); assert.equal(i.pubblica, pub, 'la chiave resta la stessa'); ora += 61_000; await i.guarda(); assert.equal(i.vista().voci.length, 2); assert.ok(!i.vista().voci.some((v) => v.id === tolto), 'quello tolto non torna');
  await posta.close(); ora += 61_000; await i.guarda(); assert.equal(i.vista().voci.length, 2, 'senza rete restano');
  const s = await start(), mio = await s.enter('Pina', true); await new Promise((r) => setTimeout(r, 5)); const altri = await s.enter('Ugo', true); s.app.idee.mie = true; s.app.idee.voci = [{ id: 'a'.repeat(16), at: 1, testo: 'x', letto: false }];
  assert.equal((await s.io(mio)).idee.nuove, 1); assert.equal('idee' in (await s.io(altri)), false); assert.equal((await s.post('/api/idee', { letti: true }, altri))[0], 403); assert.equal((await s.post('/api/idee', { letti: true }, mio))[1].idee.nuove, 0); await s.stop(); rmSync(dir, { recursive: true, force: true });
});
