// Il postino su Cloudflare: la stessa logica di postino.js, con la memoria di un solo Durable Object.
// LETTORE (variabile): chiave pubblica del server di casa che può leggere i suggerimenti. EMAIL e EMAIL_A: dove mandarli; senza, restano solo qui.
// Niente registri con nomi o codici, nessun indirizzo IP conservato: serve solo in memoria, per frenare chi esagera.
import { DurableObject } from 'cloudflare:workers';
import { LIMITS, Postino } from './postino.js';

const MINUTE = 60_000, PER_MINUTE = 90, SIGNUPS = 5, ROOMS = 30, SIGNUPS_EVERY = 60 * MINUTE, IDEAS = 5;
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export class Casella extends DurableObject {
  last = Promise.resolve();
  seen = new Map();

  /** Troppe richieste dallo stesso posto: si aspetta. */
  tooMany(key, max, every) {
    const now = Date.now(), times = (this.seen.get(key) ?? []).filter((t) => now - t < every);
    times.push(now);
    this.seen.set(key, times);
    if (this.seen.size > 5000) this.seen.clear();
    return times.length > max;
  }
  /** L'ultimo suggerimento, per email. Se non parte resta comunque in memoria. Più di trenta al giorno non se ne mandano. */
  async scrivi() {
    const { EMAIL, EMAIL_A, EMAIL_DA } = this.env; if (!EMAIL || !EMAIL_A || !EMAIL_DA || this.tooMany('email', 30, 24 * 60 * MINUTE)) return;
    const s = ((await this.ctx.storage.get('suggerimenti')) ?? []).at(-1); if (!s) return;
    const quando = new Date(s.at).toLocaleString('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'long', timeStyle: 'short' });
    try { await EMAIL.send({ from: { email: EMAIL_DA, name: 'Germoglio' }, to: EMAIL_A, subject: `Germoglio, un suggerimento: ${s.testo.replace(/\s+/g, ' ').slice(0, 60)}`, text: `${s.testo}\n\n${quando}. Versione ${s.versione || 'sconosciuta'}, da ${s.schermo || 'uno schermo sconosciuto'}.\nIl testo l'ha scritto chi gioca: attenzione ai link.` }); } catch (e) { console.error('Email non partita', e.code ?? e.message); }
  }
  async chiedi(body, ip) {
    if (this.tooMany(ip, PER_MINUTE, MINUTE) || (body?.azione === 'iscrivi' && this.tooMany(`nuovi ${ip}`, SIGNUPS, SIGNUPS_EVERY)) || (body?.azione === 'suggerimento' && this.tooMany(`idee ${ip}`, IDEAS, SIGNUPS_EVERY))
      // Aprire una stanza o provare un codice: pochi l'ora, così nessuno può andare a caso.
      || (body?.azione === 'stanza' && !body.chiave && this.tooMany(`stanze ${ip}`, ROOMS, SIGNUPS_EVERY))) return [429, { errore: 'Troppe richieste: riprova tra poco' }];
    // Una alla volta, e ognuna tutto o niente: se qualcosa va storto non resta scritto a metà.
    const run = this.last.then(() => this.ctx.storage.transaction((txn) => new Postino({ get: (k) => txn.get(k), put: (k, v) => txn.put(k, v), delete: (k) => txn.delete(k) }, Date.now, this.env.LETTORE).answer(body)));
    this.last = run.catch(() => {});
    try { const data = await run; if (body?.azione === 'suggerimento') this.ctx.waitUntil(this.scrivi()); return [200, data]; } catch (e) {
      if (e.status) return [e.status, { errore: e.message }];
      console.error(e.stack);
      return [500, { errore: 'Il postino è inciampato: riprova' }];
    }
  }
}

export default {
  async fetch(req, env) {
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/') return reply({ errore: 'Qui passa solo la posta dei Germogli' }, 404);
    const max = LIMITS.corpo + 4000;
    if (Number(req.headers.get('content-length') ?? Infinity) > max) return reply({ errore: 'Germoglio troppo pesante' }, 413);
    const text = await req.text();
    if (text.length > max) return reply({ errore: 'Germoglio troppo pesante' }, 413);
    let body; try { body = JSON.parse(text); } catch { return reply({ errore: 'Richiesta non valida' }, 400); }
    const [status, data] = await env.CASELLA.get(env.CASELLA.idFromName('giardinieri')).chiedi(body, req.headers.get('cf-connecting-ip') ?? '');
    return reply(data, status);
  },
};
