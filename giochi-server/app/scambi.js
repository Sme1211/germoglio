// Gli scambi nell'app: con un codice da dettare o con un tocco NFC (le stesse regole, comune/scambi.js: cambia solo la strada
// dei due fogli), oppure con un amico lontano e il suo codice (il postino, postino/postino.js).
// Qui c'è la memoria di quello che è in corso; le finestre stanno in web/scambi.js.
import { accept, answerWith, checkRoom, deedsOf, meet, openTouch, sheetOf } from '/comune/scambi.js';
import { makeEnvelope, openEnvelope } from '/comune/busta.js';

const EVERY = 5 * 60_000, OPEN_EVERY = 8000, WAIT = 7 * 24 * 3600_000;
/** Con il codice: ogni quanto si guarda se l'altro ha risposto, e dopo quanto silenzio si smette. */
const STANZA_OGNI = 3000, STANZA_ZITTA = 10 * 60_000, OFFLINE = 'Serve Internet: riprova tra poco';

/** @param d quello che serve da casa.js: N (il ponte), ask, read, write, nick, house(), act(azione), canGive(id), room(), notice(testo), randomHex */
export function exchanges(d) {
  const { N } = d;
  let mem = d.read('scambi') ?? {}, listener = () => {}, told = new Set(), timer = null, watching = false, busy = false, touching = false;
  const keep = () => d.write('scambi', mem);
  const changed = () => listener();
  const internet = () => JSON.parse(N.versione()).posta === true;
  const needName = () => { if (!d.nick()) throw new Error('Prima scrivi il tuo nome da giardiniere'); };

  /** Chi è già promesso a qualcuno: finché non si chiude non si può offrire di nuovo. */
  function taken() {
    const out = new Map(), t = mem.tocco;
    if (t?.busta && (t.stanza ? aperto() : !t.fatto && Date.now() - t.at < WAIT && (t.ok || t.loro))) out.set(t.busta.id, `In uno scambio${t.stanza ? '' : ' con un tocco'}${t.loro ? ` con ${t.loro.nick}` : ''}`);
    for (const p of mem.stato?.proposte ?? []) { const mine = p.mia ? p.offerta : p.risposta; if (mine && ['aperta', 'risposta'].includes(p.stato)) out.set(mine.id, `In una proposta a ${p.con}`); }
    return out;
  }
  function envelope(id) {
    const why = taken().get(id); if (why) throw new Error(why);
    d.canGive(id);
    const e = JSON.parse(JSON.stringify(makeEnvelope(d.house(), id)));
    openEnvelope(e); // quello che non saprei aprire io non lo mando
    return e;
  }

  /** Uno scambio deciso si applica pezzo per pezzo: se uno non vale più, gli altri valgono lo stesso. */
  function perform(a) { try { d.act(a); return true; } catch (e) { d.notice(e.message); return false; } }

  // ---------- uno scambio in due: con un codice o con un tocco ----------
  // Con il codice i due fogli passano da una stanza del postino, che fa anche da arbitro: qui il giardino cambia solo dopo
  // che il postino ha preso la conferma, e da quel momento nemmeno l'altro può annullare.
  let step = null, problem = '', timerStanza = null, attivo = 0, inVisita = false;
  /** Con il codice: finito davvero, o ancora in corso anche a finestra chiusa. */
  const finito = (s) => Boolean(s?.stanza ? s.confermato : s?.fatto), aperto = () => Boolean(mem.tocco?.stanza && !mem.tocco.confermato && !mem.tocco.stanza.persa);
  const toccaAMe = () => aperto() && ['guarda', 'scegli'].includes(step);
  function libero() { needName(); if (aperto()) throw new Error(`Hai già uno scambio in corso con il codice ${mem.tocco.stanza.codice}: finiscilo o annullalo`); }
  function show(session) { mem.tocco = { ...session, at: Date.now() }; step = null; problem = ''; keep(); start(); changed(); }
  function start() { touching = true; if (mem.tocco.stanza) { attivo = Date.now(); passa(0); } else N.tocca(mem.tocco.ruolo, JSON.stringify(sheetOf(mem.tocco))); }
  function refresh() { mem.tocco.at = Date.now(); keep(); if (mem.tocco.stanza) passa(0); else if (touching) N.foglio(JSON.stringify(sheetOf(mem.tocco))); changed(); }
  const nuovo = (ruolo, più) => openTouch({ sid: d.randomHex(8), nick: d.nick(), ruolo, ...più });
  /** Apre una stanza dal postino, o entra in quella di chi ha dettato il codice. */
  async function stanza(codice = '') {
    if (!internet()) throw new Error('Il postino non è acceso: usate un tocco');
    const r = await post({ azione: 'stanza', ...(codice && { codice }) }, false);
    return { codice: r.codice, chiave: r.chiave, visto: 0, ultimo: null };
  }
  const passa = (ms) => { clearTimeout(timerStanza); timerStanza = setTimeout(visita, ms); };
  /** Lascia il proprio foglio, prende quello dell'altro se è cambiato e, quando i due fogli dicono la stessa cosa, conferma. */
  async function visita() {
    const s = mem.tocco, st = s?.stanza; if (!st || s.confermato || st.persa || (document.hidden && !s.fatto)) return; if (inVisita) return passa(300);
    inVisita = true; let inciampo = false;
    try {
      const mio = JSON.stringify(sheetOf(s)), prima = `${problem}${st.altro}`, chiede = Boolean(s.fatto);
      const r = await post({ azione: 'stanza', codice: st.codice, chiave: st.chiave, visto: st.visto, ...((chiede || st.mandato !== mio) && { foglio: mio }), ...(chiede && { fatto: true }) }, false);
      if (mem.tocco !== s) return;
      if (problem === OFFLINE) problem = ''; if (r.altro !== st.altro || r.foglio) attivo = Date.now();
      st.altro = r.altro; if (st.mandato !== mio) st.mandato = mio;
      if (chiede && r.fatto) { s.confermato = true; keep(); deedsOf(s).forEach(perform); step = 'fatto'; problem = ''; if (!touching) d.notice(s.loro.busta ? `${s.loro.nick} ti ha mandato ${s.loro.busta.name}` : `${s.busta.name} adesso vive da ${s.loro.nick}`); keep(); return changed(); }
      if (chiede) { s.fatto = null; step = null; } // l'altro ha cambiato foglio proprio adesso: si guarda di nuovo
      if (r.foglio) { st.visto = r.n; st.ultimo = r.foglio; arrived(r.foglio); if (!touching && toccaAMe()) d.notice(`${s.loro.nick} ha risposto: riprendi lo scambio da Sposta, Scambi`); } else if (prima !== `${problem}${st.altro}`) changed();
      keep();
    } catch (e) {
      if (mem.tocco !== s) return;
      // La stanza non c'è più, e qui non era confermato niente: nessuno dei due ha dato o ricevuto.
      if (e.status === 404 || e.status === 403) { st.persa = true; s.fatto = null; step = null; problem = 'L\'altro giardiniere ha annullato, o il codice è scaduto. Nel tuo giardino non è cambiato niente'; if (!touching) { mem.tocco = null; d.notice(problem); } keep(); return changed(); }
      inciampo = true; if (problem !== e.message) { problem = e.message; changed(); }
    } finally { inVisita = false; }
    if (!touching && !s.fatto) return; // a finestra chiusa si guarda ogni tanto (vedi look)
    if (Date.now() - attivo > STANZA_ZITTA && !s.fatto) { problem = 'L\'altro giardiniere non risponde da un po\'. Puoi chiudere: il codice resta valido e lo scambio ti aspetta qui'; st.ferma = true; return changed(); }
    st.ferma = false; passa(!inciampo && (s.fatto || JSON.stringify(sheetOf(s)) !== st.mandato) ? 0 : STANZA_OGNI);
  }
  const touch = {
    stato: () => (touching && mem.tocco ? { ...mem.tocco, passo: step, problema: problem } : null),
    /** Uno rimasto a metà, o appena finito: si può riprendere, con lo stesso telefono o con lo stesso codice. */
    sospeso: () => (!touching && (aperto() || (mem.tocco?.loro && !mem.tocco.stanza && Date.now() - mem.tocco.at < WAIT)) ? mem.tocco : null),
    offri(id, tipo) { libero(); show(nuovo('offre', { tipo, busta: envelope(id) })); },
    ricevi() { libero(); show(nuovo('riceve', { pieno: !d.room() })); },
    /** Lo stesso con un codice: chi offre lo riceve e lo detta, chi riceve lo scrive. */
    async offriCodice(id, tipo) { libero(); const busta = envelope(id), st = await stanza(); show({ ...nuovo('offre', { tipo, busta }), stanza: st }); await visita(); },
    async riceviCodice(codice) { libero(); if (!/[a-z0-9]/i.test(codice ?? '')) throw new Error('Scrivi il codice che ti hanno dettato'); const st = await stanza(codice); show({ ...nuovo('riceve', { pieno: !d.room() }), stanza: st }); },
    scegli(id) {
      const busta = envelope(id);
      checkRoom(d.house().list(), d.house().snapshot().maxGrowing, mem.tocco.loro.busta, id);
      answerWith(mem.tocco, busta, d.randomHex(8)); step = 'aspetta'; refresh();
    },
    accetta() {
      checkRoom(d.house().list(), d.house().snapshot().maxGrowing, mem.tocco.loro.busta, mem.tocco.busta.id); accept(mem.tocco); step = 'aspetta';
      // Con il codice la risposta dell'altro è già qui: si rilegge, e da lì si conferma.
      if (mem.tocco.stanza) arrived(mem.tocco.stanza.ultimo); else refresh();
    },
    riprendi() { step = finito(mem.tocco) ? 'fatto' : null; problem = ''; if (mem.tocco.stanza?.ultimo && !mem.tocco.fatto) try { step = meet(mem.tocco, JSON.parse(mem.tocco.stanza.ultimo)); } catch (e) { problem = e.message; } if (mem.tocco.fatto && !finito(mem.tocco)) step = 'aspetta'; start(); changed(); },
    /** Un tocco non riuscito: il motivo, se si sa. */
    staccati(why) { if (touching && !mem.tocco?.stanza) { problem = why || 'Vi siete staccati troppo presto: avvicinateli ancora e teneteli fermi'; changed(); } },
    riprova() { problem = ''; attivo = Date.now(); passa(0); changed(); },
    /** Chiude la finestra. Se si annulla, quello che era in corso si dimentica; con il codice lo decide il postino. */
    async ferma(annulla = false) {
      const s = mem.tocco, st = s?.stanza;
      if (st && annulla && aperto()) {
        try { await post({ azione: 'stanza', codice: st.codice, chiave: st.chiave, esci: true }, false); } catch (e) { if (e.status === 409) { attivo = Date.now(); passa(0); } if (e.status !== 404 && e.status !== 403) throw e; }
      }
      if (!st) N.finetocco(); // con il codice, quello che c'è ancora da mandare parte lo stesso
      touching = false; if (annulla || (st ? !aperto() : !s?.loro)) mem.tocco = null; keep(); changed();
    },
  };
  function arrived(text) {
    if (!mem.tocco || !(touching || mem.tocco.stanza)) return;
    try {
      const was = mem.tocco.fatto;
      step = meet(mem.tocco, JSON.parse(text)); problem = '';
      if (step === 'fatto' && !was) { if (mem.tocco.stanza) step = 'aspetta'; else deedsOf(mem.tocco).forEach(perform); }
    } catch (e) { problem = e instanceof SyntaxError ? 'Tocco interrotto: avvicinateli di nuovo' : e.message; }
    refresh();
  }

  // ---------- il postino ----------
  async function post(body, mine = true) {
    const { status, testo } = await d.ask((id) => N.posta(id, JSON.stringify(mine && mem.posta ? { ...mem.posta, ...body } : body)));
    if (!status) throw new Error(OFFLINE);
    let r; try { r = JSON.parse(testo); } catch { throw new Error('Il postino non risponde bene: riprova tra poco'); }
    if (status !== 200) throw Object.assign(new Error(r.errore ?? 'Il postino non ha capito'), { status });
    return r;
  }
  async function send(body) {
    needName();
    if (!mem.posta) { const { codice, segreto } = await post({ azione: 'iscrivi', nick: d.nick() }); mem.posta = { codice, segreto }; keep(); }
    const state = await post(body);
    await absorb(state);
  }
  /** Prende quello che è successo mentre non c'eri: chi è arrivato, chi è partito, chi ha detto di no. */
  async function absorb(state) {
    mem.stato = state;
    for (const p of [...state.proposte]) {
      if (!['fatta', 'annullata'].includes(p.stato)) continue;
      if (p.stato === 'fatta') {
        const [mine, theirs] = p.mia ? [p.offerta, p.risposta] : [p.risposta, p.offerta], scambio = p.tipo === 'scambio';
        if (theirs) perform({ k: 'ricevi', id: theirs.id, busta: theirs, da: p.con, tx: p.id, scambio });
        if (mine) perform({ k: 'dona', id: mine.id, a: p.con, tx: p.id, scambio });
        d.notice(theirs ? `${p.con} ti ha mandato ${theirs.name}` : `${mine.name} adesso vive da ${p.con}`);
      } else d.notice(`Lo scambio con ${p.con} non si fa: ${p.mia ? `${p.offerta.name} resta con te` : 'proposta ritirata'}`);
      keep();
      mem.stato = await post({ azione: 'visto', id: p.id });
    }
    for (const x of waiting()) { const key = x.id ?? x.codice; if (!told.has(key)) { told.add(key); d.notice(x.codice ? `${x.nick} vuole essere tuo amico` : `${x.con} ti propone ${x.tipo === 'dono' ? 'un dono' : 'uno scambio'}`); } }
    if (mem.stato.nick !== d.nick() && d.nick()) mem.stato = await post({ azione: 'nick', nick: d.nick() });
    keep(); changed();
  }
  /** Quello che aspetta una tua risposta. */
  const waiting = () => [...(mem.stato?.amici ?? []).filter((a) => a.stato === 'ricevuta'), ...(mem.stato?.proposte ?? []).filter((p) => (p.mia ? p.stato === 'risposta' : p.stato === 'aperta'))];
  async function look() {
    clearTimeout(timer);
    if (aperto() && internet() && !document.hidden) passa(0);
    if (!(mem.posta || aperto()) || !internet() || document.hidden) return;
    if (mem.posta && !busy) { busy = true; try { await send({ azione: 'stato' }); } catch (e) { if (watching) { problem = e.message; changed(); } } finally { busy = false; } }
    timer = setTimeout(look, watching ? OPEN_EVERY : EVERY);
  }
  const mail = {
    stato: () => mem.stato ?? null,
    codice: () => mem.posta?.codice ?? null,
    apri: () => send({ azione: 'stato' }),
    amico: (con, si = true) => send({ azione: 'amicizia', con, si }),
    proponi: (a, id, tipo) => { const busta = envelope(id); return send({ azione: 'proponi', id: d.randomHex(16), a, tipo, busta }); },
    rispondi(p, id) { const busta = envelope(id); checkRoom(d.house().list(), d.house().snapshot().maxGrowing, p.offerta, id); return send({ azione: 'rispondi', id: p.id, busta }); },
    accetta(p) { const [mine, theirs] = p.mia ? [p.offerta, p.risposta] : [null, p.offerta]; checkRoom(d.house().list(), d.house().snapshot().maxGrowing, theirs, mine?.id); return send({ azione: 'accetta', id: p.id, vista: p.risposta?.id }); },
    annulla: (p) => send({ azione: 'annulla', id: p.id }),
  };

  return {
    nome: d.nick, chiamami: d.callMe, nfc: () => N.nfc(), diario: () => N.diarioNfc?.() ?? '', internet, impegnati: taken, attese: () => waiting().length + (!touching && toccaAMe() ? 1 : 0), puoDare: (id) => { try { envelope(id); return ''; } catch (e) { return e.message; } },
    condividi: (testo) => N.condividi(testo), accendiNfc: () => N.accendiNfc(),
    tocco: touch, posta: mail, arrivato: (testo) => { if (!mem.tocco?.stanza) arrived(testo); },
    segui(run) { listener = run; },
    /** Con la finestra aperta si guarda spesso, altrimenti ogni cinque minuti. */
    guarda(yes) { watching = yes; look(); },
    sveglia: look,
    memoria: () => mem,
    riapri(copy) { touching = false; clearTimeout(timerStanza); mem = copy ?? {}; told = new Set(); keep(); changed(); },
  };
}
