// Gli scambi nell'app: con un tocco (NFC, comune/scambi.js) o con il codice amico (il postino, postino/postino.js).
// Qui c'è la memoria di quello che è in corso; le finestre stanno in web/scambi.js.
import { accept, answerWith, checkRoom, deedsOf, meet, openTouch, sheetOf } from '/comune/scambi.js';
import { makeEnvelope, openEnvelope } from '/comune/busta.js';

const EVERY = 5 * 60_000, OPEN_EVERY = 8000, WAIT = 7 * 24 * 3600_000;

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
    if (t?.busta && !t.fatto && Date.now() - t.at < WAIT && (t.ok || t.loro)) out.set(t.busta.id, `In uno scambio con un tocco${t.loro ? ` con ${t.loro.nick}` : ''}`);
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

  // ---------- un tocco ----------
  let step = null, problem = '';
  function show(session) { mem.tocco = session; step = null; problem = ''; keep(); start(); changed(); }
  function start() { touching = true; N.tocca(mem.tocco.ruolo, JSON.stringify(sheetOf(mem.tocco))); }
  function refresh() { mem.tocco.at = Date.now(); keep(); if (touching) N.foglio(JSON.stringify(sheetOf(mem.tocco))); changed(); }
  const touch = {
    stato: () => (touching && mem.tocco ? { ...mem.tocco, passo: step, problema: problem } : null),
    /** Uno rimasto a metà, o appena finito: si può riprendere con lo stesso telefono. */
    sospeso: () => (!touching && mem.tocco?.loro && Date.now() - mem.tocco.at < WAIT ? mem.tocco : null),
    offri(id, tipo) { needName(); show({ ...openTouch({ sid: d.randomHex(8), nick: d.nick(), ruolo: 'offre', tipo, busta: envelope(id) }), at: Date.now() }); },
    ricevi() { needName(); show({ ...openTouch({ sid: d.randomHex(8), nick: d.nick(), ruolo: 'riceve', pieno: !d.room() }), at: Date.now() }); },
    scegli(id) {
      const busta = envelope(id);
      checkRoom(d.house().list(), d.house().snapshot().maxGrowing, mem.tocco.loro.busta, id);
      answerWith(mem.tocco, busta, d.randomHex(8)); step = 'aspetta'; refresh();
    },
    accetta() { checkRoom(d.house().list(), d.house().snapshot().maxGrowing, mem.tocco.loro.busta, mem.tocco.busta.id); accept(mem.tocco); step = 'aspetta'; refresh(); },
    riprendi() { step = mem.tocco.fatto ? 'fatto' : null; problem = ''; start(); changed(); },
    /** Chiude la finestra del tocco. Se si annulla, quello che era in corso si dimentica. */
    /** Un tocco non riuscito: il motivo, se si sa. */
    staccati(why) { if (touching) { problem = why || 'Vi siete staccati troppo presto: avvicinateli ancora e teneteli fermi'; changed(); } },
    ferma(annulla = false) { touching = false; N.finetocco(); if (annulla || !mem.tocco?.loro) mem.tocco = null; keep(); changed(); },
  };
  function arrived(text) {
    if (!touching || !mem.tocco) return;
    try {
      const was = mem.tocco.fatto;
      step = meet(mem.tocco, JSON.parse(text)); problem = '';
      if (step === 'fatto' && !was) deedsOf(mem.tocco).forEach(perform);
    } catch (e) { problem = e instanceof SyntaxError ? 'Tocco interrotto: avvicinateli di nuovo' : e.message; }
    refresh();
  }

  // ---------- il postino ----------
  async function post(body) {
    const { status, testo } = await d.ask((id) => N.posta(id, JSON.stringify(mem.posta ? { ...mem.posta, ...body } : body)));
    if (!status) throw new Error('Serve Internet: riprova tra poco');
    let r; try { r = JSON.parse(testo); } catch { throw new Error('Il postino non risponde bene: riprova tra poco'); }
    if (status !== 200) throw new Error(r.errore ?? 'Il postino non ha capito');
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
    if (!mem.posta || !internet() || document.hidden) return;
    if (!busy) { busy = true; try { await send({ azione: 'stato' }); } catch (e) { if (watching) { problem = e.message; changed(); } } finally { busy = false; } }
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
    nome: d.nick, chiamami: d.callMe, nfc: () => N.nfc(), diario: () => N.diarioNfc?.() ?? '', internet, impegnati: taken, attese: () => waiting().length, puoDare: (id) => { try { envelope(id); return ''; } catch (e) { return e.message; } },
    condividi: (testo) => N.condividi(testo), accendiNfc: () => N.accendiNfc(),
    tocco: touch, posta: mail, arrivato: arrived,
    segui(run) { listener = run; },
    /** Con la finestra aperta si guarda spesso, altrimenti ogni cinque minuti. */
    guarda(yes) { watching = yes; look(); },
    sveglia: look,
    memoria: () => mem,
    riapri(copy) { touching = false; mem = copy ?? {}; told = new Set(); keep(); changed(); },
  };
}
