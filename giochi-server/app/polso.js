// Il telefono risponde all'orologio, via Bluetooth: le stesse domande che l'orologio farebbe al server di casa
// (stato, disegni, passi, partite). L'orologio resta utile anche da solo: qui si allinea.
// Le domande arrivano da Wrist.kt; valgono solo da un orologio abbinato al telefono e con l'app firmata uguale.
import { GardenError } from '/comune/errori.js';
import { drawGermoglio } from '/comune/draw.js';
import { eAbito } from '/comune/guardaroba.js';
import { WEARS } from '/comune/names.js';
import { MOODS } from '/comune/mood.js';

/** Solo quello che l'orologio disegna o legge: via Bluetooth ogni chilobyte si sente. */
const small = ({ id, name, sex, character, characterName, stage, kind, form, look, mood, moodName, wear, points, progress, hint, place, today, sum }) => ({ id, name, sex, character, characterName, stage, kind, form: form && { name: form.name }, look, mood, moodName, wear, points, progress, hint, place, today, sum: { steps: sum.steps } });

/** casa(): { house, mia, conto, nuovo }; fai(azione, quando): applica, mette in coda e salva; salva(). */
export function polso({ casa, fai, salva, server = () => '', avvisi = null }) {
  const ROUTES = [
    ['POST', /^\/api\/abbina$/, () => { const c = casa(); c.conto.n = 0; const w = c.house.wrist(c.house.state.devices[c.mia]); salva(); return { id: w.id, token: '' }; }],
    ['GET', /^\/api\/stato$/, () => { const { house, mia } = casa(), io = house.wrist(house.state.devices[mia]).id; house.tick(); const s = house.snapshot(); return { io, now: s.now, records: s.records, creatures: s.creatures.map(small) }; }],
    ['GET', /^\/api\/germogli\/([0-9a-f]+)\/fuori$/, (m) => { const { house } = casa(); house.tick(); return house.outing(m[1]); }],
    ['GET', /^\/api\/germogli\/([0-9a-f]+)\/disegno$/, (m, _, q) => { const { house } = casa(), c = house.get(m[1]), asked = q.get('umore') ?? '', worn = q.get('addosso'); return drawGermoglio(c.genome, { luce: null, stage: c.stage, axes: c.form?.axes ?? [], look: c.look, mood: Object.hasOwn(MOODS, asked) ? asked : house.moodOf(c).mood, wear: WEARS.includes(worn) || eAbito(worn) ? worn : null, sleep: q.get('sonno') === '1' }); }],
    // Chi sceglie il giardino del server di casa: l'orologio chiede qui dov'è.
    ['GET', /^\/api\/server$/, () => ({ indirizzo: server() })],
    ['POST', /^\/api\/passi$/, (_, b) => fai({ k: 'passi', giorni: b.giorni })],
    ['POST', /^\/api\/ritorno$/, (_, b) => {
      const { conto } = casa(), saltate = [];
      for (const a of [...(b.azioni ?? [])].sort((x, y) => x.n - y.n)) {
        if (!Number.isInteger(a.n) || !Number.isFinite(a.at) || a.k !== 'gioco') throw new GardenError('Azione non valida');
        if (a.n <= conto.n) continue;
        conto.n = a.n;
        try { fai({ k: 'gioco', id: a.id, gioco: a.gioco, punti: a.punti }, a.at); } catch (e) { if (!(e instanceof GardenError)) throw e; saltate.push({ n: a.n, motivo: e.message }); }
      }
      salva(); return { ricevute: conto.n, saltate };
    }],
    ['POST', /^\/api\/semi$/, (_, b) => ({ creature: small(casa().house.view(fai({ k: 'seme', nome: b.nome }))) })],
    ['POST', /^\/api\/germogli\/([0-9a-f]+)\/luogo$/, (m, b) => { fai({ k: 'luogo', id: m[1], dove: b.dove }); return {}; }],
    // ---------- gli avvisi ad app chiusa (Calls.kt e app/richiami.js) ----------
    ['POST', /^\/api\/richiamo$/, (_, b) => avvisi.tocca(b)],
    ['POST', /^\/api\/piano$/, async () => ({ avvisi: (await avvisi.rifai()).length })],
  ];
  return {
    async rispondi(metodo, indirizzo, corpo) {
      try {
        const url = new URL(indirizzo, 'https://polso'), route = ROUTES.find(([m, r]) => m === metodo && r.test(url.pathname));
        if (!route) throw new GardenError('Non trovato', 404);
        if (casa().nuovo) throw new GardenError('Apri prima Germoglio sul telefono', 409);
        const out = await route[2](route[1].exec(url.pathname), corpo ? JSON.parse(corpo) : {}, url.searchParams);
        return { status: 200, testo: typeof out === 'string' ? out : JSON.stringify(out ?? {}) };
      } catch (e) {
        if (!(e instanceof GardenError)) console.error(e);
        return { status: e instanceof GardenError ? e.status ?? 400 : 500, testo: JSON.stringify({ errore: e instanceof GardenError ? e.message : 'Qualcosa non ha funzionato sul telefono' }) };
      }
    },
  };
}
