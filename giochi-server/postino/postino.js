// Il postino: fa incontrare i giardinieri che non sono nella stessa stanza. Conosce solo codici amico, nickname
// e i Germogli in viaggio; quando uno scambio è finito e tutti e due l'hanno saputo, lo dimentica.
// store: { get(k), put(k, v), delete(k) }, anche asincroni. Una richiesta alla volta: ogni scambio è tutto o niente.
import { GardenError, cleanName } from '../comune/errori.js';
import { openEnvelope } from '../comune/busta.js';

const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // senza 0, O, 1, I, L: si dettano a voce
const DAY = 864e5;
export const LIMITS = { amici: 60, aperte: 20, corpo: 120_000, scade: 14 * DAY, suggerimento: 600, stanze: 2000, attesa: DAY, fatta: 60 * DAY };
const ERR = (testo, stato = 400) => { throw new GardenError(testo, stato); };

const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)));
const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (text) => hex([...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]);
/** Otto caratteri, scritti a gruppi di quattro: ABCD-2345. */
export const cleanCode = (text) => String(text ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const newCode = (n = 8) => { let out = ''; while (out.length < n) for (const b of random(8)) if (b < 248 && out.length < n) out += LETTERS[b % 31]; return out; };

const byte = (testo) => Uint8Array.from(atob(testo), (c) => c.charCodeAt(0));
/** Quello che firma il server di casa di chi fa il gioco per leggere i suggerimenti. */
export const daFirmare = (at) => new TextEncoder().encode(`germoglio suggerimenti ${at}`);
/** Vale solo la firma fatta con la chiave gemella di "lettore" (Ed25519, pubblica, in base64), e per cinque minuti. */
async function firmato(lettore, at, firma, now) {
  if (!lettore || !Number.isInteger(at) || Math.abs(now - at) > 5 * 60_000 || typeof firma !== 'string' || firma.length > 200) return false;
  try { return await crypto.subtle.verify('Ed25519', await crypto.subtle.importKey('raw', byte(lettore), 'Ed25519', false, ['verify']), byte(firma), daFirmare(at)); } catch { return false; }
}

export class Postino {
  /** lettore: la chiave pubblica di chi può leggere i suggerimenti. Senza, non li legge nessuno. */
  constructor(store, now = Date.now, lettore = '') { this.store = store; this.now = now; this.lettore = lettore; this.last = Promise.resolve(); }

  /** Una alla volta, in ordine di arrivo. */
  ask(body) { const run = this.last.then(() => this.answer(body)); this.last = run.catch(() => {}); return run; }

  async answer(b) {
    if (typeof b !== 'object' || b === null) ERR('Richiesta non valida');
    if (b.azione === 'iscrivi') return this.join(b);
    if (b.azione === 'suggerimento') return this.suggest(b);
    if (b.azione === 'leggi-suggerimenti') return this.ideas(b);
    if (b.azione === 'stanza') return this.room(b);
    const me = cleanCode(b.codice), who = await this.store.get(`g:${me}`);
    if (!who || typeof b.segreto !== 'string' || who.segreto !== await sha(b.segreto)) ERR('Codice amico non riconosciuto', 401);
    if (!Object.hasOwn(ACTIONS, b.azione)) ERR('Azione sconosciuta');
    if (b.azione !== 'stato') await this[ACTIONS[b.azione]](me, who, b);
    return this.state(me, who);
  }

  async join({ nick }) {
    const name = cleanName(nick, ''); if (!name) ERR('Scrivi il tuo nome da giardiniere');
    let codice; do codice = newCode(); while (await this.store.get(`g:${codice}`));
    const segreto = hex(random(32));
    await this.store.put(`g:${codice}`, { nick: name, segreto: await sha(segreto), at: this.now(), amici: {}, posta: [] });
    return { codice, segreto };
  }
  /** Un'idea per chi fa il gioco. Non chiede chi sei: resta il testo, la versione e il tipo di schermo. Se ne tengono duecento. */
  async suggest({ testo, versione, schermo }) {
    const text = String(testo ?? '').replace(/[^\P{C}\n]/gu, '').trim().slice(0, LIMITS.suggerimento); if (text.length < 5) ERR('Scrivi qualche parola in più');
    const s = { id: hex(random(8)), at: this.now(), testo: text, versione: /^[\d. ]{1,20}$/.test(versione) ? versione : '', schermo: ['telefono', 'tablet', 'pc'].includes(schermo) ? schermo : '' };
    await this.store.put('suggerimenti', [...((await this.store.get('suggerimenti')) ?? []), s].slice(-200));
    return { preso: true };
  }
  /** Solo per chi fa il gioco: il suo server di casa firma la domanda. */
  async ideas({ at, firma }) {
    if (!await firmato(this.lettore, at, firma, this.now())) ERR('Questa pagina non è per te', 403);
    return { suggerimenti: (await this.store.get('suggerimenti')) ?? [] };
  }
  /**
   * Una stanza per uno scambio: chi la apre riceve sei caratteri da dettare, l'altro li scrive. Dentro passano solo i due fogli di
   * comune/scambi.js, gli stessi del tocco. Niente codice amico: ognuno ha una chiave che vale solo per quella stanza.
   * Senza codice si apre; con il codice si entra; con codice e chiave si lascia il proprio foglio e si guarda quello dell'altro.
   * visto: il numero dell'ultimo foglio dell'altro che si ha già. fatto: per me lo scambio è concluso con quel foglio; da lì in poi
   * nessuno dei due può più tirarsi indietro, così un Germoglio non resta mai a tutti e due né a nessuno.
   */
  async room({ codice, chiave, foglio, visto, fatto, esci }) {
    const now = this.now(), code = cleanCode(codice);
    if (!code) {
      const rooms = await this.rooms(now); if (Object.keys(rooms).length >= LIMITS.stanze) ERR('Ci sono troppi scambi in corso: riprova tra poco', 429);
      let nuovo; do nuovo = newCode(6); while (rooms[nuovo]);
      return this.enter(rooms, nuovo, [], now + LIMITS.attesa);
    }
    const s = await this.store.get(`i:${code}`);
    if (!s || s.scade < now) ERR('Nessuno scambio con questo codice: controllalo, o fattene dare uno nuovo', 404);
    if (!chiave) {
      if (s.chi.length > 1) ERR('In questo scambio siete già in due: chiedi un codice nuovo', 409);
      return this.enter(await this.rooms(now), code, s.chi, now + LIMITS.scade);
    }
    const firma = typeof chiave === 'string' ? await sha(chiave) : '', io = s.chi.find((x) => x.chiave === firma), altro = s.chi.find((x) => x !== io), deciso = s.chi.some((x) => x.fatto);
    if (!io) ERR('Questo scambio è di altre due persone', 403);
    if (esci) {
      if (deciso) ERR('Troppo tardi: lo scambio è già fatto', 409);
      const rooms = await this.rooms(now); delete rooms[code]; await this.store.put('stanze', rooms); await this.store.delete(`i:${code}`); return { chiusa: true };
    }
    // Si conferma solo quello che si è visto: se intanto l'altro ha cambiato foglio, prima lo si guarda.
    const conferma = fatto && !io.fatto && altro?.foglio && altro.n === visto;
    if (foglio !== undefined && foglio !== io.foglio && !io.fatto && (fatto ? conferma : !altro?.fatto)) {
      if (typeof foglio !== 'string' || !foglio || foglio.length > LIMITS.corpo) ERR('Germoglio troppo pesante', 413);
      io.foglio = foglio; io.n++; if (!conferma) await this.store.put(`i:${code}`, s);
    }
    if (conferma) {
      io.fatto = true; if (!deciso) s.scade = now + LIMITS.fatta;
      await this.store.put(`i:${code}`, s); await this.store.put('stanze', { ...await this.rooms(now), [code]: s.scade });
    }
    return { altro: Boolean(altro), n: altro?.n ?? 0, fatto: Boolean(io.fatto), ...(altro?.foglio && altro.n !== visto && { foglio: altro.foglio }) };
  }
  /** Un posto nella stanza, con la sua chiave. */
  async enter(rooms, codice, chi, scade) {
    const chiave = hex(random(16)); rooms[codice] = scade;
    await this.store.put(`i:${codice}`, { scade, chi: [...chi, { chiave: await sha(chiave), n: 0, foglio: null }] }); await this.store.put('stanze', rooms);
    return { codice, chiave };
  }
  /** Le stanze aperte, senza le scadute: un giorno se non entra nessuno, due settimane se uno scambio resta a metà, due mesi se uno solo dei due sa che è fatto. */
  async rooms(now) {
    const rooms = (await this.store.get('stanze')) ?? {};
    for (const [code, scade] of Object.entries(rooms)) if (scade < now) { delete rooms[code]; await this.store.delete(`i:${code}`); }
    return rooms;
  }
  async rename(me, who, { nick }) { const name = cleanName(nick, ''); if (!name) ERR('Scrivi il tuo nome da giardiniere'); who.nick = name; await this.store.put(`g:${me}`, who); }

  /** Chiede l'amicizia, la accetta se l'altro l'ha già chiesta, oppure la toglie. */
  async friend(me, who, { con, si }) {
    const other = cleanCode(con), them = await this.store.get(`g:${other}`);
    if (other === me) ERR('Questo è il tuo codice');
    if (!them) { if (!si && who.amici[other]) { delete who.amici[other]; return this.store.put(`g:${me}`, who); } ERR('Nessun giardiniere ha questo codice', 404); }
    if (si) {
      if (who.amici[other] === 'amici') return;
      if (!who.amici[other] && Object.keys(who.amici).length >= LIMITS.amici) ERR('Hai già molti amici: togline uno');
      if (!them.amici[me] && Object.keys(them.amici).length >= LIMITS.amici) ERR('Questo giardiniere ha già troppi amici');
      const both = who.amici[other] === 'ricevuta';
      who.amici[other] = both ? 'amici' : 'chiesta'; them.amici[me] = both ? 'amici' : 'ricevuta';
    } else { delete who.amici[other]; delete them.amici[me]; }
    await this.store.put(`g:${me}`, who); await this.store.put(`g:${other}`, them);
  }

  parcel(e) { openEnvelope(e, this.now()); if (JSON.stringify(e).length > LIMITS.corpo) ERR('Germoglio troppo pesante', 413); return e; }
  async propose(me, who, { id, a, tipo, busta }) {
    const other = cleanCode(a);
    if (!/^[0-9a-f]{32}$/.test(id) || !['dono', 'scambio'].includes(tipo)) ERR('Proposta non valida');
    const old = await this.store.get(`p:${id}`);
    if (old) { if (old.da !== me) ERR('Proposta non valida'); return; } // rimandata dopo una rete ballerina
    if (who.amici[other] !== 'amici') ERR('Prima dovete essere amici', 403);
    const them = await this.store.get(`g:${other}`); if (!them) ERR('Questo giardiniere non c\'è più', 404);
    const open = (await this.mail(me, who)).filter((p) => ['aperta', 'risposta'].includes(p.stato));
    if (open.length >= LIMITS.aperte || them.posta.length >= LIMITS.aperte * 4) ERR('Ci sono già troppe proposte in attesa');
    this.parcel(busta);
    if (open.some((p) => (p.da === me ? p.offerta : p.risposta)?.id === busta.id)) ERR('Questo Germoglio è già in una proposta', 409);
    await this.store.put(`p:${id}`, { id, da: me, a: other, tipo, offerta: busta, risposta: null, stato: 'aperta', at: this.now(), visto: [] });
    who.posta.push(id); them.posta.push(id);
    await this.store.put(`g:${me}`, who); await this.store.put(`g:${other}`, them);
  }
  async get(me, id) {
    const p = typeof id === 'string' ? await this.store.get(`p:${id}`) : null;
    if (!p || (p.da !== me && p.a !== me)) ERR('Questa proposta non c\'è più', 404);
    return p;
  }
  /** Chi riceve una proposta di scambio mette il suo Germoglio: è già un sì. */
  async reply(me, who, { id, busta }) {
    const p = await this.get(me, id);
    if (p.a !== me || p.tipo !== 'scambio' || !['aperta', 'risposta'].includes(p.stato)) ERR('Questa proposta non aspetta una risposta', 409);
    this.parcel(busta);
    if (busta.id === p.offerta.id) ERR('È lo stesso Germoglio');
    const taken = (await this.mail(me, who)).some((x) => x.id !== id && ['aperta', 'risposta'].includes(x.stato) && (x.da === me ? x.offerta : x.risposta)?.id === busta.id);
    if (taken) ERR('Questo Germoglio è già in una proposta', 409);
    await this.store.put(`p:${id}`, { ...p, risposta: busta, stato: 'risposta', at: this.now() });
  }
  /** Un dono lo accetta chi lo riceve; uno scambio si chiude quando chi ha cominciato accetta proprio quella risposta. */
  async accept(me, who, { id, vista }) {
    const p = await this.get(me, id);
    if (p.stato === 'fatta') return;
    const ready = p.tipo === 'dono' ? p.stato === 'aperta' && p.a === me : p.stato === 'risposta' && p.da === me;
    if (!ready) ERR('Questa proposta non si può accettare adesso', 409);
    if (p.tipo === 'scambio' && vista !== p.risposta.id) ERR('Nel frattempo la risposta è cambiata: guardala di nuovo', 409);
    await this.store.put(`p:${id}`, { ...p, stato: 'fatta', at: this.now() });
  }
  async cancel(me, who, { id }) {
    const p = await this.get(me, id);
    if (p.stato === 'fatta') ERR('Lo scambio è già fatto', 409);
    // Chi annulla lo sa già: resta da dirlo all'altro.
    await this.store.put(`p:${id}`, { ...p, stato: 'annullata', offerta: brief(p.offerta), risposta: null, at: this.now(), visto: [me] });
    await this.forget(who, me, id);
  }
  async seen(me, who, { id }) {
    const p = await this.get(me, id);
    if (!['fatta', 'annullata'].includes(p.stato)) ERR('Questa proposta è ancora aperta', 409);
    const visto = [...new Set([...p.visto, me])];
    await this.forget(who, me, id);
    if (visto.length === 2) await this.store.delete(`p:${id}`); else await this.store.put(`p:${id}`, { ...p, visto });
  }
  async forget(who, me, id) { who.posta = who.posta.filter((x) => x !== id); await this.store.put(`g:${me}`, who); }

  /** Le proposte di uno, scadute comprese: chi aspetta da troppo si ritrova il suo Germoglio libero. */
  async mail(me, who) {
    const out = [], gone = [];
    for (const id of who.posta) {
      let p = await this.store.get(`p:${id}`);
      if (!p) { gone.push(id); continue; }
      if (['aperta', 'risposta'].includes(p.stato) && this.now() - p.at > LIMITS.scade) { p = { ...p, stato: 'annullata', risposta: null, at: this.now() }; await this.store.put(`p:${id}`, p); }
      out.push(p);
    }
    if (gone.length) { who.posta = who.posta.filter((x) => !gone.includes(x)); await this.store.put(`g:${me}`, who); }
    return out;
  }
  async state(me, who) {
    const name = async (code) => (await this.store.get(`g:${code}`))?.nick ?? 'Giardiniere andato via';
    const amici = await Promise.all(Object.entries(who.amici).map(async ([codice, stato]) => ({ codice, stato, nick: await name(codice) })));
    const proposte = await Promise.all((await this.mail(me, who)).map(async ({ visto, ...p }) => ({ ...p, mia: p.da === me, con: await name(p.da === me ? p.a : p.da) })));
    return { codice: me, nick: who.nick, amici, proposte };
  }
}
const ACTIONS = { stato: null, nick: 'rename', amicizia: 'friend', proponi: 'propose', rispondi: 'reply', accetta: 'accept', annulla: 'cancel', visto: 'seen' };
const brief = (e) => ({ id: e.id, name: e.name });
