// I suggerimenti di chi gioca, per chi fa il gioco: il server li prende dal postino e li tiene qui, oltre gli ultimi duecento.
// Il postino li dà solo a chi firma con la chiave gemella di quella pubblica che conosce (variabile LETTORE). La chiave privata
// nasce qui e non esce mai. Se il postino non riconosce questo server, per la casa è come se la pagina non esistesse.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { daFirmare } from '../postino/postino.js';

const OGNI = 15 * 60_000, PRESTO = 60_000, TANTI = 1000, ID = /^[0-9a-f]{16}$/;

export class Idee {
  constructor({ dir, posta = null, log = () => {}, fetcher = fetch, now = Date.now }) { Object.assign(this, { dir, posta, log, fetcher, now }); this.voci = []; this.tolte = []; this.mie = false; this.at = -Infinity; this.corsa = null; }
  async apri() {
    if (!this.posta) return this;
    const file = join(this.dir, 'chiave-suggerimenti.pem'); let pem;
    try { pem = await readFile(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; pem = generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' }); await writeFile(file, pem, { mode: 0o600 }); }
    this.chiave = createPrivateKey(pem);
    try { const d = JSON.parse(await readFile(join(this.dir, 'suggerimenti.json'), 'utf8')); this.voci = d.voci.filter((v) => ID.test(v.id)); this.tolte = d.tolte ?? []; this.mie = true; } catch (e) { if (e.code !== 'ENOENT') this.log('suggerimenti.json non leggibile'); }
    this.log(`Suggerimenti, chiave pubblica: ${this.pubblica}`); return this;
  }
  /** I 32 byte della chiave pubblica, in base64: si scrivono nella variabile LETTORE del postino. */
  get pubblica() { return createPublicKey(this.chiave).export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64'); }
  salva() { const testo = JSON.stringify({ voci: this.voci, tolte: this.tolte }), file = join(this.dir, 'suggerimenti.json'); this.scrive = (this.scrive ?? Promise.resolve()).then(async () => { await writeFile(`${file}.nuovo`, testo, { mode: 0o600 }); await rename(`${file}.nuovo`, file); }).catch((e) => this.log(`Suggerimenti non salvati: ${e.code}`)); return this.scrive; }
  dillo(t) { if (t !== this.detto) this.log(t); this.detto = t; }

  /** Una passata dal postino, al massimo una al minuto. */
  guarda() { if (!this.posta || this.now() - this.at < PRESTO) return this.corsa ?? Promise.resolve(); this.at = this.now(); return (this.corsa = this.prendi().catch((e) => this.dillo(`Suggerimenti: il postino non risponde (${e.cause?.code ?? e.name})`)).finally(() => { this.corsa = null; })); }
  async prendi() {
    const at = this.now(), firma = sign(null, daFirmare(at), this.chiave).toString('base64');
    const res = await this.fetcher(this.posta, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ azione: 'leggi-suggerimenti', at, firma }) });
    if (res.status === 403) { this.mie = false; return this.dillo('Suggerimenti: il postino non riconosce questo server'); }
    if (!res.ok) return this.dillo(`Suggerimenti: il postino risponde ${res.status}`);
    const { suggerimenti } = await res.json(), note = new Set([...this.voci.map((v) => v.id), ...this.tolte]), prima = !this.mie; this.mie = true; this.dillo('Suggerimenti: collegati');
    const nuove = suggerimenti.filter((s) => ID.test(s?.id) && !note.has(s.id)).map((s) => ({ id: s.id, at: Number(s.at) || at, testo: String(s.testo).slice(0, 600), versione: String(s.versione ?? '').slice(0, 20), schermo: String(s.schermo ?? '').slice(0, 12), letto: false }));
    if (nuove.length) this.voci = [...this.voci, ...nuove].sort((a, b) => a.at - b.at).slice(-TANTI);
    if (nuove.length || prima) await this.salva();
  }
  /** Quello che vede chi fa il gioco; null se questo server non è il suo. */
  vista() { return this.mie ? { nuove: this.voci.filter((v) => !v.letto).length, voci: this.voci.slice(-200).reverse() } : null; }
  async cambia({ letti, via }) {
    if (letti === true) this.voci = this.voci.map((v) => ({ ...v, letto: true }));
    else if (ID.test(via)) { this.voci = this.voci.filter((v) => v.id !== via); this.tolte = [...new Set([...this.tolte, via])].slice(-400); }
    if (letti || via) await this.salva(); return { idee: this.vista() };
  }
  segui() { if (!this.posta) return () => {}; this.guarda(); const t = setInterval(() => this.guarda(), OGNI); t.unref(); return () => clearInterval(t); }
}
