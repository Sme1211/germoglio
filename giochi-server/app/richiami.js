// I Germogli che chiamano ad app chiusa: qui si prepara il piano per Android (Calls.kt) e si risponde a chi tocca un avviso.
// Le regole di quando e cosa stanno in comune/richiami.js. La stessa pagina serve il giardino aperto e quella in tasca.
import { GardenError } from '/comune/errori.js';
import { drawGermoglio } from '/comune/draw.js';
import { CIBI } from '/comune/cura.js';
import { leggi, previsto } from '/comune/previsioni.js';
import { contenti, piatto, richiami, SCELTE } from '/comune/richiami.js';
import { skyFor } from '/comune/sky.js';
import { say } from '/comune/voice.js';

const HOUR = 3600_000, SLOT = 20 * 60_000;
/** Il disegno diventa una fotografia: le notifiche di Android non sanno leggere gli SVG. */
export function fotografa(svg, lato = 288) {
  return new Promise((done) => {
    const img = new Image(); img.onerror = () => done('');
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = lato; const h = lato * 0.94, w = (h * 240) / 234; c.getContext('2d').drawImage(img, (lato - w) / 2, lato - h, w, h); done(c.toDataURL('image/png').split(',')[1] ?? ''); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', '<svg width="480" height="468" '))}`;
  });
}

/**
 * casa(): { house, mia }. fai(azione): la applica e la salva.
 * manda(piano): lo consegna ad Android. foto(nome, svg): prepara un ritratto e ne restituisce il nome.
 */
export function chiamate({ read, write, casa, fai, manda, foto = async () => '', now = Date.now }) {
  const m = { visita: 0, consegnati: [], piano: [], ...(read('richiami') ?? {}) };
  // Fino alla 0.13 erano accesi per tutti senza chiederlo: da qui in poi li accende solo chi li vuole.
  m.scelte = { ...SCELTE, ...m.scelte, ...(m.v !== 2 && { attivi: false }) }; m.v = 2;
  let timer = null;
  const qui = () => { const { house, mia } = casa(); return house.list().filter((c) => c.place === 'giardino' || c.place === mia); };
  const ritratto = (c, umore) => foto(`${c.id}-${c.stage}-${c.look}-${umore}`, () => drawGermoglio(c.genome, { stage: c.stage, axes: c.form?.axes ?? [], look: c.look, mood: umore }));

  /** Il temporale di quel momento: da previsioni vere se ci sono, altrimenti quello di stagione del giardino. Le sorprese di venti minuti no: l'avviso arriverebbe a cose finite. */
  function tuona() {
    const p = leggi(read('meteo')), cielo = (t) => { const v = previsto(p, t); if (!v && p) return null; const s = skyFor(v, new Date(t)); return s.condition === 'temporale' && (s.wonder || !s.surprise) ? { vero: Boolean(v) } : null; };
    return (t) => { const c = cielo(t); if (!c) return null; let fino = t; while (fino - t < 6 * HOUR && cielo(fino)) fino += SLOT; return { ...c, fino }; };
  }
  /** Rifà il piano. visita: la persona è qui adesso, quindi prima di due ore nessuno chiama. */
  async function rifai(visita = false) {
    const t = now(); clearTimeout(timer); timer = null;
    const passati = m.piano.filter((x) => x.at <= t); m.consegnati = [...m.consegnati, ...passati].filter((x) => x.at > t - 48 * HOUR); m.piano = m.piano.filter((x) => x.at > t);
    if (visita || !m.visita) m.visita = t;
    const { house } = casa(), creature = qui(), list = richiami({ creature, cura: house.state.cura, visita: m.visita, consegnati: m.consegnati, tuona: tuona(), scelte: m.scelte }).filter((x) => x.at > t);
    m.piano = list.map(({ at, tipo, chi }) => ({ at, tipo, chi })); write('richiami', m);
    const pronto = [];
    for (const x of list) { const c = creature.find((y) => y.id === x.chi[0]) ?? creature[0]; pronto.push({ ...x, azioni: tasti(x.azioni), ritratto: c ? await ritratto(c, x.umore) : '' }); }
    manda(pronto); return pronto;
  }
  const tasti = (azioni) => azioni.map(([k, t]) => ({ k, t }));
  /** Poco dopo l'ultima cosa fatta: durante una partita non si rifà il piano a ogni tocco. */
  const presto = (visita, ms = 3000) => { clearTimeout(timer); timer = setTimeout(() => rifai(visita).catch((e) => console.warn(`Richiami: ${e.message}`)), ms); };

  const GESTI = {
    acqua: (c) => { fai({ k: 'cura', id: c.id, tipo: 'acqua' }); return 'acqua'; },
    carezza: (c) => { fai({ k: 'cura', id: c.id, tipo: 'carezza' }); return 'carezza'; },
    bagno: (c) => { fai({ k: 'bagno', id: c.id }); return 'bagno'; },
    nanna: (c) => { fai({ k: 'nanna', id: c.id, si: true }); return 'nanna'; },
    cibo: (c) => { const k = piatto(c, casa().house.state.cura.dispensa); if (!k) throw new GardenError('La dispensa è vuota: si riempie dall\'orto'); const { gusto } = fai({ k: 'cibo', id: c.id, cibo: k }); return [{ 1: 'adorato', 0: 'pasto', '-1': 'boccaccia' }[gusto], CIBI[k].nome]; },
  };
  const UMORE = { nanna: 'assonnato', carezza: 'innamorato', boccaccia: 'imbronciato' };
  async function gesto({ azione, tipo, chi }) {
    const presenti = qui().filter((c) => chi.includes(c.id)).sort((a, b) => chi.indexOf(a.id) - chi.indexOf(b.id)), fatti = []; let guaio = null;
    if (!presenti.length) throw new GardenError('Adesso non è nel giardino');
    for (const c of presenti) try { const r = [].concat(GESTI[azione](c)); fatti.push({ c, evento: r[0], cosa: r[1] }); } catch (e) { if (!(e instanceof GardenError)) throw e; guaio ??= e.message; }
    if (!fatti.length) return { titolo: presenti[0].name, testo: guaio, azioni: [{ k: 'apri', t: 'Apri il giardino' }], ritratto: await ritratto(presenti[0], 'curioso') };
    const { c, evento, cosa } = fatti[0], frase = say(c, tipo === 'paura' && azione === 'carezza' ? 'consolato' : evento);
    return {
      titolo: azione === 'nanna' ? `Buonanotte, ${c.name}` : contenti(fatti.map((x) => x.c)), testo: `${cosa ? `${cosa}: ` : ''}${frase}${guaio && fatti.length < presenti.length ? `. ${guaio}` : ''}`,
      azioni: azione === 'nanna' ? [] : tasti(azione === 'carezza' ? [] : [['carezza', 'Coccola']]), ritratto: await ritratto(c, UMORE[evento] ?? 'felice'),
    };
  }
  return {
    scelte: () => ({ ...m.scelte }), cambia(x) { Object.assign(m.scelte, x); write('richiami', m); presto(true, 200); },
    rifai, presto,
    /** Un tasto toccato in un avviso. */
    async tocca({ azione, tipo, chi = [] }) {
      if (!Array.isArray(chi) || chi.length > 20) throw new GardenError('Avviso non valido');
      let r;
      if (azione === 'raccogli') {
        const { orto } = casa().house.state.cura, presi = []; for (let i = 0; i < orto.length; i++) if (orto[i]) try { const x = fai({ k: 'raccogli', posto: i }); presi.push(`${x.frutti} ${CIBI[x.cibo].tanti}`); } catch (e) { if (!(e instanceof GardenError)) throw e; }
        r = { titolo: presi.length ? 'Raccolto' : 'Niente da raccogliere', testo: presi.length ? `In dispensa: ${presi.join(', ')}. L'orto è pronto per altri semi` : 'Forse l\'hai già fatto tu', azioni: [{ k: 'apri', t: 'Semina' }], ritratto: qui()[0] ? await ritratto(qui()[0], 'felice') : '' };
      } else if (Object.hasOwn(GESTI, azione)) r = await gesto({ azione, tipo, chi });
      else throw new GardenError('Tasto sconosciuto', 404);
      presto(true, 100); // chi risponde a un avviso è passato a trovarli
      return r;
    },
    /** Un avviso di prova, subito: serve a vedere se le notifiche arrivano. */
    async prova() {
      const c = qui()[0]; if (!c) throw new GardenError('Prima pianta un seme: ci vuole qualcuno che ti chiami');
      return { id: `prova-${now()}`, at: now(), fino: now() + HOUR, tipo: 'aspetta', chi: [c.id], titolo: `${c.name} fa una prova`, testo: 'Mi senti? Puoi coccolarmi da qui, senza aprire l\'app', azioni: tasti([['carezza', 'Coccola']]), ritratto: await ritratto(c, 'curioso') };
    },
  };
}
