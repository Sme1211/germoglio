// Il postino sul proprio computer, senza Cloudflare: serve alle prove delle app. La memoria sparisce alla chiusura.
import http from 'node:http';
import { Postino } from './postino.js';

export function startPostino(port = 0, host = '127.0.0.1', lettore = '') {
  const kept = new Map();
  const post = new Postino({ get: (k) => structuredClone(kept.get(k)), put: (k, v) => { kept.set(k, structuredClone(v)); }, delete: (k) => { kept.delete(k); } }, Date.now, lettore);
  const server = http.createServer(async (req, res) => {
    let text = ''; for await (const part of req) text += part;
    let status = 200, data;
    try { data = await post.ask(JSON.parse(text)); } catch (e) { status = e.status ?? 500; data = { errore: e.message }; }
    res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data));
  });
  return new Promise((ok) => server.listen(port, host, () => ok({ url: `http://127.0.0.1:${server.address().port}/`, post, kept, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) })));
}
