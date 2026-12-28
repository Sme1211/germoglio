// Server HTTP della casa dei Germogli. Senza un dispositivo riconosciuto si vede solo la pagina per entrare:
// il giardino, i passi e tutto il resto si aprono con il codice mostrato dal server o con il proprio profilo.
import http from 'node:http';
import { randomInt, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.js';
import { Garden, GardenError, localDay } from './garden.js';
import { MAX_ACTIONS, randomHex } from '../comune/house.js';
import { Profiles } from './profili.js';
import { drawGermoglio } from '../comune/draw.js';
import { eAbito } from '../comune/guardaroba.js';
import { WEARS } from '../comune/names.js';
import { MOODS, TOUCH_TIME } from '../comune/mood.js';
import { Idee } from './idee.js';
import { identita, leggiFuori } from './fuori.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const CODE_LIFE = 10 * 60_000;
const MAX_TRIES = 5;

export async function createApp({ dir, now = Date.now, log = console.log, fetcher = fetch, posta = null } = {}) {
  const store = new Store(dir);
  const garden = new Garden(store.load(), { now });
  const profiles = new Profiles(garden);
  const idee = await new Idee({ dir, posta, log, fetcher, now }).apri();
  const nome = await identita(dir), fuori = await leggiFuori(dir, log);
  const codeFile = join(dir, 'codice-abbinamento');
  const clients = new Set();
  let code = null;

  // Cambia a ogni avvio e a ogni novità: l'app chiede la copia del giardino solo quando serve.
  const birth = randomInt(0, 2 ** 40);
  let news = 0;
  const save = () => { news++; store.save(garden.state, localDay(now())); };
  const broadcast = () => {
    const text = `data: ${JSON.stringify(garden.snapshot())}\n\n`;
    // Uno schermo tolto dal profilo smette subito di vedere il giardino.
    for (const res of clients) if (garden.state.devices[res.chi]) res.write(text); else res.end();
  };
  const changed = () => { save(); broadcast(); };

  /**
   * Codice nuovo a sei cifre. Dal container finisce in un file che legge solo chi ci può entrare;
   * chiesto da un profilo, vale per aggiungere un suo dispositivo o invitare un altro giocatore.
   */
  async function newCode(player = null) {
    code = { value: String(randomInt(0, 1_000_000)).padStart(6, '0'), until: now() + CODE_LIFE, tries: 0, player };
    const { value } = code;
    if (player) await rm(codeFile, { force: true }); else await writeFile(codeFile, value, { mode: 0o600 });
    return value;
  }
  async function dropCode() { code = null; await rm(codeFile, { force: true }); }

  async function pair(body) {
    const live = code && now() < code.until;
    if (!live) { if (code) await dropCode(); throw new GardenError('Nessun codice attivo: generane uno sul server', 403); }
    const given = Buffer.from(String(body.codice ?? '').replace(/\D/g, '').padEnd(6, 'x').slice(0, 6));
    if (!timingSafeEqual(given, Buffer.from(code.value))) {
      if (++code.tries >= MAX_TRIES) await dropCode();
      throw new GardenError('Codice sbagliato', 403);
    }
    // Se il profilo non va bene il codice resta valido: si corregge e si riprova.
    const device = welcome(ownerFor(body, code.player), body);
    await dropCode();
    return device;
  }
  function ownerFor(body, inviter) {
    if (body.nickname) {
      if (!body.dimenticata) return profiles.create(body.nickname, body.password).id;
      if (inviter) throw new GardenError('Per cambiare la password serve un codice creato dal server', 403);
      const player = profiles.find(body.nickname);
      if (!player) throw new GardenError('Questo nickname non esiste', 404);
      profiles.setPassword(player, body.password);
      return player.id;
    }
    if (inviter) return inviter;
    if (profiles.all.length === 1) return profiles.all[0].id;
    throw new GardenError(profiles.all.length ? 'Crea il codice dal tuo profilo, nel giardino' : 'Prima crea il tuo profilo, nel giardino', 409);
  }
  function welcome(player, body) {
    const device = garden.addDevice(body.nome, body.tipo, player);
    save();
    log(`Abbinato: ${garden.state.devices[device.id].name}`);
    return device;
  }
  /** I suggerimenti li legge solo chi ha creato il primo profilo di questo server, e solo se il postino lo riconosce. */
  const padrone = () => [...profiles.all].sort((a, b) => a.createdAt - b.createdAt)[0]?.id;
  const me = (d) => {
    const p = garden.state.players[d.player], arrivati = p && p.id === padrone() ? idee.vista() : null;
    return {
      ...(arrivati && { idee: { nuove: arrivati.nuove } }),
      id: d.id, name: d.name, kind: d.kind,
      player: p ? { nick: p.nick, createdAt: p.createdAt, nascita: p.nascita ?? null, creatures: garden.list().filter((c) => c.by === p.id).length } : null,
      devices: Object.values(garden.state.devices).filter((x) => p && x.player === p.id && !x.di).map(({ id, name, kind, createdAt }) => ({ id, name, kind, createdAt })),
    };
  };

  const one = (c) => ({ creature: garden.view(c) });
  const actions = [
    ['POST', /^\/api\/semi$/, (_, b, d) => one(garden.plant({ name: b.nome, seed: b.seme, by: d.player }))],
    ['POST', /^\/api\/incroci$/, (_, b, d) => one(garden.cross({ mother: b.madre, father: b.padre, name: b.nome, seed: b.seme, by: d.player }))],
    ['POST', /^\/api\/germogli\/([0-9a-f]+)\/cura$/, (m, b) => { const r = garden.care(m[1], b.tipo); setTimeout(broadcast, TOUCH_TIME + 1000).unref(); return { ...r, ...one(garden.get(m[1])) }; }],
    ['POST', /^\/api\/germogli\/([0-9a-f]+)\/gioco$/, (m, b, d) => { const r = garden.play(m[1], b.gioco, b.punti ?? 0, d.player); return { ...r, ...one(garden.get(m[1])) }; }],
    ['POST', /^\/api\/germogli\/([0-9a-f]+)\/nome$/, (m, b) => one(garden.rename(m[1], b.nome))],
    ['POST', /^\/api\/germogli\/([0-9a-f]+)\/luogo$/, (m, b, d) => one(garden.move(m[1], b.dove, d))],
    ['POST', /^\/api\/cura$/, (_, b) => garden.tend(b)],
    ['POST', /^\/api\/serra$/, (_, b, d) => { const r = garden.serra({ k: `serra-${b.fa}`, id: garden.newId(), chiave: b.chiave, nome: b.nome, incrocio: b.incrocio, seme: b.seme, madre: b.madre, padre: b.padre }, d.player); return b.fa === 'pianta' ? one(r) : {}; }],
    ['POST', /^\/api\/viaggi$/, (_, b, d) => garden.viaggio({ k: b.fa, id: b.id, meta: b.meta, merenda: b.merenda, sorte: b.fa === 'parti' ? randomHex(6) : b.sorte }, d)],
    ['POST', /^\/api\/desideri$/, (_, b) => garden.premio(b)],
    ['POST', /^\/api\/ospiti$/, (_, b) => garden.saluta(b)],
    ['POST', /^\/api\/guardaroba$/, (_, { fa, ...b }) => garden.armadio({ ...b, k: fa === 'compra' ? 'abito' : 'vesti' })],
    ['POST', /^\/api\/nascita$/, (_, b, d) => ({ nascita: garden.born(d, b) })],
    ['POST', /^\/api\/passi$/, (_, b, d) => garden.walk(d, b.giorni)],
    ['POST', /^\/api\/codice$/, async (_, b, d) => ({ codice: await newCode(d.player), minuti: CODE_LIFE / 60_000 })],
    ['POST', /^\/api\/dispositivi\/([0-9a-f]+)\/togli$/, (m, b, d) => {
      if (garden.state.devices[m[1]]?.player !== d.player) throw new GardenError('Dispositivo sconosciuto', 404);
      garden.removeDevice(m[1]);
      return {};
    }],
  ];

  async function readBody(req, max = 16_384) {
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new GardenError('Serve JSON', 415);
    const parts = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > max) throw new GardenError('Richiesta troppo grande', 413);
      parts.push(part);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); } catch { throw new GardenError('JSON non valido'); }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new GardenError('JSON non valido');
    return body;
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://casa');
    const path = url.pathname;
    const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-germoglio', nome);

    if (path.startsWith('/api/')) {
      const device = garden.deviceFor(/^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]);
      // Le uniche due domande che può fare chi non è ancora riconosciuto: servono a farsi riconoscere.
      if (!device && !(req.method === 'POST' && (path === '/api/abbina' || path === '/api/entra'))) return json(401, { errore: 'Dispositivo non abbinato' });
      if (req.method === 'GET' && path === '/api/stato') { garden.tick(); return json(200, garden.snapshot()); }
      if (req.method === 'GET' && path === '/api/collezione') { garden.tick(); return json(200, garden.collection()); }
      if (req.method === 'GET' && path === '/api/io') return json(200, me(device));
      // La strada da fuori casa: la chiede e la tiene la parte nativa delle app. Una pagina nel browser entra con la sua email.
      if (req.method === 'GET' && path === '/api/fuori' && req.headers['x-germoglio-app'] === '1' && device.player) return json(200, { fuori: fuori && { ...fuori, casa: nome } });
      if (req.method === 'GET' && path === '/api/eventi') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
        garden.tick();
        res.write(`retry: 3000\ndata: ${JSON.stringify(garden.snapshot())}\n\n`);
        res.chi = device.id;
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      // Il disegno pronto, per chi non può eseguire draw.js (l'app dell'orologio).
      const art = req.method === 'GET' && /^\/api\/germogli\/([0-9a-f]+)\/disegno$/.exec(path);
      if (art) {
        const c = garden.get(art[1]);
        const worn = url.searchParams.get('addosso');
        const asked = url.searchParams.get('umore');
        const mood = Object.hasOwn(MOODS, asked ?? '') ? asked : garden.moodOf(c).mood;
        res.writeHead(200, { 'content-type': TYPES['.svg'], 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'" });
        return res.end(drawGermoglio(c.genome, { stage: c.stage, axes: c.form?.axes ?? [], look: c.look, mood, wear: WEARS.includes(worn) || eAbito(worn) ? worn : null, sleep: url.searchParams.get('sonno') === '1' }));
      }
      const out = req.method === 'GET' && /^\/api\/germogli\/([0-9a-f]+)\/fuori$/.exec(path);
      if (out) { garden.tick(); return json(200, garden.outing(out[1])); }
      if (req.method === 'POST' && path === '/api/abbina') return json(200, await pair(await readBody(req)));
      if (req.method === 'POST' && path === '/api/entra') { const b = await readBody(req); return json(200, welcome(profiles.enter(b.nickname, b.password).id, b)); }
      // Il telefono torna a casa: consegna quello che ha fatto fuori e riparte dal giardino vero.
      if (req.method === 'POST' && path === '/api/ritorno') {
        if (!device.player) throw new GardenError('Scegli prima il tuo nickname, nel giardino', 403);
        const b = await readBody(req, 1_048_576);
        const actions = b.azioni ?? [];
        const skipped = garden.replay(device, actions);
        garden.discover(b.viste);
        if (actions.length || Object.keys(b.viste ?? {}).length) changed();
        const at = `${birth}.${news}`;
        return json(200, { ricevute: device.lastAction ?? 0, saltate: skipped, massimo: MAX_ACTIONS, revisione: at, io: me(device), ...(b.senzaCopia || b.revisione === at ? {} : { copia: garden.copy(device.id) }) });
      }
      if (req.method === 'POST' && path === '/api/profilo') {
        const b = await readBody(req);
        if (device.player) throw new GardenError('Questo dispositivo ha già un profilo', 409);
        device.player = profiles.create(b.nickname, b.password).id;
        changed();
        return json(200, me(device));
      }
      // I suggerimenti di chi gioca non toccano il giardino, quindi non lo salvano.
      if (req.method === 'POST' && path === '/api/idee') { if (!device.player || device.player !== padrone() || !idee.mie) throw new GardenError('Questa pagina non è per te', 403); idee.guarda(); return json(200, await idee.cambia(await readBody(req))); }
      for (const [method, pattern, run] of actions) {
        const match = pattern.exec(path);
        if (!match || method !== req.method) continue;
        const body = await readBody(req);
        if (!device.player) throw new GardenError('Scegli prima il tuo nickname, nel giardino', 403);
        const out = await run(match, body, device);
        changed();
        return json(200, out);
      }
      return json(404, { errore: 'Non trovato' });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { errore: 'Metodo non ammesso' });
    // Solo nomi semplici dentro web/ e comune/: nessun percorso può uscire da lì.
    const clean = path === '/' ? '/index.html' : path;
    const m = /^\/(?:(comune)\/)?([a-z0-9-]+\.[a-z]+)$/.exec(clean);
    if (!m || !TYPES[extname(m[2])]) return json(404, { errore: 'Non trovato' });
    let file;
    try { file = await readFile(join(ROOT, m[1] ?? 'web', m[2])); } catch { return json(404, { errore: 'Non trovato' }); }
    res.writeHead(200, { 'content-type': TYPES[extname(m[2])], 'cache-control': 'no-cache', 'content-security-policy': CSP });
    res.end(req.method === 'HEAD' ? undefined : file);
  }

  const server = http.createServer((req, res) => handle(req, res).catch((e) => {
    const known = e instanceof GardenError;
    if (!known) log(`Errore: ${e.stack ?? e}`);
    if (res.headersSent) return res.destroy();
    res.writeHead(known ? e.status : 500, { 'content-type': 'application/json; charset=utf-8', connection: 'close' });
    res.end(JSON.stringify({ errore: known ? e.message : 'Errore del server' }));
  }));
  const timer = setInterval(() => { garden.tick(); changed(); }, 5 * 60_000);
  const beat = setInterval(() => { for (const res of clients) res.write(': vivo\n\n'); }, 25_000);
  timer.unref(); beat.unref();
  save();
  const stopIdee = idee.segui();

  return {
    server, garden, newCode, idee,
    close() { stopIdee(); clearInterval(timer); clearInterval(beat); garden.tick(); save(); for (const r of clients) r.end(); return new Promise((ok) => { server.close(ok); server.closeAllConnections(); }); },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.env.DATI ?? join(ROOT, 'dati');
  const port = Number(process.env.PORTA ?? 8080);
  const posta = (await readFile(join(ROOT, 'postino', 'indirizzo.txt'), 'utf8').catch(() => '')).trim() || null;
  const app = await createApp({ dir, posta });
  // `npm run codice` manda SIGUSR2: il codice nasce solo da dentro il container.
  process.on('SIGUSR2', () => app.newCode().catch((e) => console.error(e)));
  await writeFile(join(dir, 'pid'), String(process.pid));
  app.server.listen(port, () => console.log(`Casa dei Germogli su porta ${port}, dati in ${dir}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => app.close().then(() => process.exit(0)));
}
