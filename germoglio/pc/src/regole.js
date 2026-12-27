// Le regole di sicurezza dell'app per PC: le stesse di Safe.kt su Android (germoglio/core).

const FILE = /^(?:comune\/)?[a-z0-9-]+\.[a-z0-9]+$/;
export const API = /^\/api\/[a-z0-9/-]+$/;
/** Da "0.9.0" a 900: per sapere quale versione è più nuova. 0 se non è una versione. */
export const codice = (nome) => { const m = /^(\d{1,3})\.(\d{1,2})\.(\d{1,2})$/.exec(nome ?? ''); return m ? m[1] * 10_000 + m[2] * 100 + Number(m[3]) : 0; };
/** La versione per PC pubblicata, se è più nuova di questa: { codice, nome, novita }. */
export function nuova(foglio, qui) { const pc = foglio?.pc, c = codice(pc?.nome); return c > codice(qui) ? { codice: c, nome: pc.nome, novita: (Array.isArray(pc.novita) ? pc.novita : []).map(String).slice(0, 20) } : null; }
/** I soli file che la pagina può leggere e scrivere. */
export const PAGE_FILES = new Set(['giardino', 'coda', 'visto', 'aggiornamento', 'scambi']);

/** Un file del gioco: solo nomi semplici, così nessun indirizzo porta fuori dalla cartella. */
export const safeFile = (path) => FILE.test(path);

function local(host) {
  if (!host.includes('.') || /\.(local|lan|fritz\.box)$/.test(host)) return !host.startsWith('[');
  const p = host.split('.').map(Number);
  return p.length === 4 && p.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
    && (p[0] === 10 || p[0] === 127 || (p[0] === 192 && p[1] === 168) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31));
}

/** L'indirizzo del server ripulito, null se non va bene. In chiaro (http) solo verso la rete di casa. */
export function safeHome(text) {
  const t = String(text ?? '').trim();
  let u;
  try { u = new URL(t.includes('://') ? t : `http://${t}`); } catch { return null; }
  if (!u.hostname || u.username || u.password || u.pathname !== '/' || u.search || u.hash) return null;
  if (u.protocol === 'https:') return `https://${u.host}`;
  return u.protocol === 'http:' && local(u.hostname) ? `http://${u.host}` : null;
}

/** La strada da fuori casa, come la dà il server: { url, id, segreto, casa }. Null se manca o non va bene. */
export function fuoriDa(body) {
  let f; try { f = JSON.parse(body).fuori; } catch { return null; }
  if (!f || !String(f.url).startsWith('https://') || safeHome(f.url) !== f.url) return null;
  return /^[0-9a-f]{32}\.access$/.test(f.id) && /^[A-Za-z0-9_-]{32,128}$/.test(f.segreto) && /^[0-9a-f]{24}$/.test(f.casa) ? { url: f.url, id: f.id, segreto: f.segreto, casa: f.casa } : null;
}
/**
 * Casa o fuori? Prima di mandare la propria chiave si guarda chi risponde all'indirizzo di casa: in una rete d'altri
 * lo stesso numero è un altro apparecchio. La scelta vale un minuto. probe(indirizzo) dà il nome del server che risponde, o null.
 */
export class Strada {
  constructor(probe, now = Date.now, dura = 60_000) { Object.assign(this, { probe, now, dura }); this.dimentica(); }
  dimentica() { this.at = -Infinity; this.via = ''; }
  async lontano(home, fuori) {
    if (this.via && this.now() - this.at < this.dura) return this.via === 'fuori';
    this.via = (await this.probe(home)) === fuori.casa ? 'casa' : 'fuori'; this.at = this.now();
    return this.via === 'fuori';
  }
}

/** Separa il token dalla risposta di accesso: resta nell'app, la pagina non lo vede mai. */
export function splitToken(body) {
  let o;
  try { o = JSON.parse(body); } catch { return [null, body]; }
  if (typeof o?.token !== 'string') return [null, body];
  const { token, ...rest } = o;
  return [token, JSON.stringify(rest)];
}
