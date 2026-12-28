// La casa dei Germogli: tutto quello che può succedere, senza rete, file né dispositivi.
// Le stesse regole girano sul server e nell'app del telefono, che così vive anche fuori casa.
// Ogni metodo riceve già dati di dispositivi autorizzati; gli errori previsti sono GardenError.
import { newGenome, crossGenomes, characterOf, sexOf } from './genome.js';
import { gendered } from './words.js';
import * as G from './growth.js';
import { natureOf, likesOf, LIKES } from './nature.js';
import { moodFor, walkMoods, MOODS, REVEALS } from './mood.js';
import { skyFor, wearFor } from './sky.js';
import { sayings } from './voice.js';
import { partsSeen, COLLECTION, COLLECTION_SIZE } from './collection.js';
import { GAMES } from './games.js';
import { GardenError, cleanName } from './errori.js';
import { genomeOf, openEnvelope, ownerOf } from './busta.js';
import * as S from './serra.js';
import { semeFesta } from './feste-semi.js';
import * as C from './cura.js';
import * as V from './viaggi.js';
import * as D from './desideri.js';
import * as O from './ospiti.js';
import * as A from './guardaroba.js';
import * as W from './vivaio.js';
import * as T from './torneo.js';
import { compleannoDa } from './compleanno.js';

export { GardenError, cleanName };

export const GARDEN = 'giardino';
export { VIAGGIO } from './viaggi.js';
/** Quanti Germogli non ancora adulti si possono crescere insieme. */
export const MAX_GROWING = 3;
const HOUR = 3600_000;
/** Un meteo più vecchio di così non dice più niente. */
const WEATHER_LIFE = 2 * HOUR;
const TOUCH_PAUSE = 10 * 60_000;
/** Fin dove può tornare indietro un'azione arrivata in ritardo, e quante ne arrivano insieme. */
const OLDEST_ACTION = 60 * 24 * HOUR;
export const MAX_ACTIONS = 400;
const PARTS = new Set(COLLECTION.flatMap((g) => g.items.map((i) => i.id)));

/** Un nome casuale di n byte, in esadecimale: funziona uguale in Node e nel browser. */
export const randomHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const randomInt = (n) => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * n);

const pad = (n) => String(n).padStart(2, '0');
export const localDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nextMidnight = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); };
const round1 = (n) => Math.round(n * 10) / 10;

export class House {
  constructor(state, { now = Date.now, id = () => randomHex(5) } = {}) {
    this.state = state;
    this.clock = now;
    this.past = null; // l'ora di un'azione che si sta rivivendo (vedi replay)
    this.newId = id;
    this.state.lastTick ||= now();
    this.state.players ??= {};
    this.state.collection ??= {};
    this.state.records ??= {};
    this.state.donated ??= {}; // chi è andato in un altro giardino: resta la sua pagina nell'Erbario
    this.state.trades ??= {}; // gli scambi già fatti: ripeterli non cambia niente
    this.state.cura = C.apriCura(this.state.cura);
    this.state.serra = S.apriSerra(this.state.serra, randomHex(6));
    this.state.viaggi = V.apriViaggi(this.state.viaggi);
    this.state.desideri = D.apriDesideri(this.state.desideri);
    this.state.ospiti = O.apriOspiti(this.state.ospiti, randomHex(6));
    this.state.vivaio = W.apriVivaio(this.state.vivaio, randomHex(6));
    this.state.torneo = T.apriTorneo(this.state.torneo, randomHex(6));
    this.state.guardaroba = A.apriGuardaroba(this.state.guardaroba, this.state.creatures);
    // Chi risulta in viaggio e chi ha un biglietto devono essere gli stessi: nessuno resta per strada.
    for (const id of Object.keys(this.state.viaggi.via)) if (this.state.creatures[id]?.place !== V.VIAGGIO) delete this.state.viaggi.via[id];
    for (const c of this.list()) if (c.place === V.VIAGGIO && !this.state.viaggi.via[c.id]) c.place = GARDEN;
    for (const c of this.list()) if (!C.sani(c.bisogni)) { delete c.bisogni; delete c.nido; }
    for (const p of Object.values(this.state.players)) if (p.nascita) delete p.nascita.a; // fino alla 0.13 si chiedeva anche l'anno
    this.weather = null;
  }
  now() { return this.past ?? this.clock(); }

  /** Passi e sonno sono di una persona, non del giardino: chi non ha un profilo sta sotto "casa". */
  person(id) { return (this.state.people[id ?? 'casa'] ??= { steps: {}, sleep: {} }); }
  /** Di chi sono passi e sonno per un Germoglio: di chi lo porta con sé, altrimenti di chi l'ha creato. */
  personOf(c) { return this.person(this.state.devices[c.place]?.player ?? ownerOf(c)); }

  // ---------- creature ----------
  get(id) {
    const c = Object.hasOwn(this.state.creatures, id) ? this.state.creatures[id] : null;
    if (!c) throw new GardenError('Questo Germoglio non esiste', 404);
    return c;
  }
  list() { return Object.values(this.state.creatures); }
  /** Anche chi è stato donato: serve per nomi, genitori e record. */
  known(id) { return this.state.creatures[id] ?? this.state.donated[id] ?? null; }

  plant({ name, seed, by = null, id } = {}) {
    const own = seed === undefined || seed === null || seed === '' ? randomHex(6) : String(seed).slice(0, 40);
    return this.sow(newGenome(own), { name, by, id });
  }

  /** Chi può fare da genitore adesso: adulto e a casa, nel giardino. */
  parents(sex) { return this.list().filter((c) => c.stage === 3 && c.place === GARDEN && sexOf(c.genome).sex === sex); }

  /** Un seme da due genitori. Chi non è indicato si sceglie a caso. */
  cross({ mother, father, name, seed, by = null, id } = {}) {
    this.tick();
    const { genome, parents } = this.couple(mother, father, seed);
    return this.sow(genome, { name, by, id, parents });
  }
  couple(mother, father, seed) {
    const choose = (id, sex, title) => {
      const ready = this.parents(sex);
      if (id) {
        const c = this.get(id);
        if (sexOf(c.genome).sex !== sex) throw new GardenError('Servono una femmina e un maschio');
        if (c.stage < 3) throw new GardenError(`${c.name} deve ancora diventare adult${sex === 'femmina' ? 'a' : 'o'}`, 409);
        if (c.place !== GARDEN) throw new GardenError(`${c.name} è in giro: aspetta che torni nel giardino`, 409);
        return c;
      }
      if (!ready.length) throw new GardenError(`Nel giardino manca ${title}`, 409);
      return ready[randomInt(ready.length)];
    };
    const m = choose(mother, 'femmina', 'una femmina adulta'), f = choose(father, 'maschio', 'un maschio adulto');
    return { genome: crossGenomes(m.genome, f.genome, seed ? String(seed).slice(0, 40) : randomHex(6)), parents: [m.id, f.id] };
  }

  // ---------- i viaggi (regole in viaggi.js) ----------
  /** parti: un adulto va in un posto della mappa. torna: lo si richiama prima. zaino: si apre quello che ha portato. */
  viaggio(a, device) {
    this.tick();
    const { viaggi: v, cura } = this.state, now = this.now();
    if (a.k === 'zaino') return this.apriZaino(a);
    const c = this.get(a.id);
    if (a.k === 'torna') {
      const x = v.via[c.id]; if (!x) throw new GardenError(`${c.name} non è in viaggio`, 409);
      this.arriva(c, x, now, true); return { creature: this.view(c) };
    }
    if (!/^[0-9a-f]{12}$/.test(a.sorte)) throw new GardenError('Viaggio non valido');
    const { dorme, ...bisogni } = C.adesso(c, now);
    V.controlla(v, c, a.meta, { qui: c.place === GARDEN || c.place === device?.id, dorme, bisogni, poco: C.POCO });
    let merenda = 0; if (a.merenda) { C.prendi(cura, a.merenda); merenda = V.merendaDi(c.genome, a.merenda); if (merenda === 2) (c.assaggi ??= {})[a.merenda] = 1; }
    if (c.place === GARDEN) this.homeTime(c, now, this.state.lastTick, -1);
    c.place = V.VIAGGIO; v.via[c.id] = { meta: a.meta, da: now, a: now + V.durata(c.genome, a.meta), sorte: a.sorte, ...(merenda && { merenda }) };
    this.segna('viaggio', { id: c.id, cosa: a.meta });
    return { creature: this.view(c), torna: v.via[c.id].a };
  }
  /** Chi ha finito il giro rientra da solo, all'ora giusta anche se il gioco era chiuso. */
  rientri() {
    const now = this.now();
    for (const [id, x] of Object.entries(this.state.viaggi.via)) if (x.a <= now && this.state.creatures[id]) this.arriva(this.state.creatures[id], x, x.a);
  }
  arriva(c, { meta, sorte, merenda }, at, presto = false) {
    const v = this.state.viaggi, b = C.adesso(c, at); delete v.via[c.id];
    c.place = GARDEN; this.homeTime(c, at, this.state.lastTick, 1);
    // Per strada ha mangiato bacche e dormito sotto un cespuglio: si torna sempre contenti.
    c.bisogni = { at: Math.max(at, c.bisogni?.at ?? 0), linfa: Math.max(b.linfa, 60), freschezza: Math.max(b.freschezza, 40), riposo: Math.max(b.riposo, 55), allegria: Math.max(b.allegria, 90) };
    v.zaini.push({ id: c.id, meta, at, sorte, ...(merenda && { merenda }), ...(presto && { presto }) });
    if (!presto) v.fatti[meta] = (v.fatti[meta] ?? 0) + 1;
  }
  apriZaino({ id, sorte }) {
    const { viaggi: v, cura, serra } = this.state, i = v.zaini.findIndex((x) => x.id === id && (!sorte || x.sorte === sorte)), x = v.zaini[i], c = this.known(id);
    if (!x || !c) throw new GardenError('Questo zaino è già stato aperto', 409);
    const r = V.zaino(x, c.genome, c.name, v.ricordi, this.state.guardaroba.miei), seme = r.cose.some((y) => y.tipo === 'germoglio');
    if (seme && S.occupati(serra) >= S.POSTI_SERRA) throw new GardenError('Nello zaino c\'è un seme di Germoglio, ma la serra è piena: piantane uno, poi aprilo', 409);
    v.zaini.splice(i, 1);
    for (const y of r.cose) {
      if (y.tipo === 'ricordo') { const q = (v.ricordi[y.cosa] ??= { at: x.at, da: c.name, n: 0 }); q.n++; cura.rugiada += y.n; }
      if (y.tipo === 'semi') cura.semi[y.cosa] = (cura.semi[y.cosa] ?? 0) + y.n;
      if (y.tipo === 'cibo') cura.dispensa[y.cosa] = (cura.dispensa[y.cosa] ?? 0) + y.n;
      if (y.tipo === 'rugiada') cura.rugiada += y.n;
      if (y.tipo === 'abito') A.riponi(this.state.guardaroba, y.cosa, x.at);
      if (y.tipo === 'germoglio') { const nome = S.nome10(`viaggio:${x.sorte}`); y.cosa = `viaggio-${nome}`; S.posa(serra, { id: nome, chiave: y.cosa, at: x.at, parents: [], genome: newGenome(`viaggio-${x.sorte}`) }); }
    }
    V.scrivi(v, { at: x.at, id, nome: c.name, meta: x.meta, storia: r.storia, ricordi: r.cose.filter((y) => y.tipo === 'ricordo').map((y) => y.cosa) });
    return { ...r, meta: x.meta, nome: c.name };
  }
  /** Con chi è via non si può fare niente finché non torna. */
  presente(c) { if (c.place === V.VIAGGIO) throw new GardenError(`${c.name} è in viaggio: aspetta che torni, o richiamalo`, 409); return c; }
  viaggiView() {
    const v = this.state.viaggi, fatti = V.quanti(v);
    return { fatti, massimo: V.MAX_VIA, mete: Object.keys(V.METE).map((k) => ({ k, mancano: V.mancano(v, k), fatti: v.fatti[k] ?? 0 })), ricordi: v.ricordi, diario: v.diario,
      via: Object.entries(v.via).map(([id, { meta, da, a }]) => ({ id, meta, da, a })), zaini: v.zaini.map(({ id, meta, at, sorte }) => ({ id, meta, at, sorte, nome: this.known(id)?.name ?? '' })) };
  }

  // ---------- ospiti e guardaroba (regole in ospiti.js e guardaroba.js) ----------
  /** Gli oggetti che sono davvero nel prato, non quelli riposti. */
  inMostra() { return Object.fromEntries(Object.entries(this.state.cura.arredi).filter(([, si]) => si)); }
  /** L'ospite di adesso. Un giardino ancora vuoto non ha niente da guardare. */
  ospite() { return this.list().length ? O.chiCe(this.state.ospiti, { at: this.now(), arredi: this.inMostra(), tempo: this.currentWeather().condition }) : null; }
  saluta({ ospite }) {
    this.tick();
    const { ospiti, cura, guardaroba } = this.state;
    if (!Object.hasOwn(O.OSPITI, ospite ?? '')) throw new GardenError('Questo ospite non c\'è');
    // Un saluto che arriva in ritardo vale: chi c'era lo sapeva il telefono.
    if (this.past === null && this.ospite() !== ospite) throw new GardenError(`${O.OSPITI[ospite].nome}: è già andato per la sua strada`, 409);
    const r = O.saluta(ospiti, ospite, this.now()), abito = r.abito && A.riponi(guardaroba, r.abito, this.now()) ? r.abito : null;
    cura.rugiada += r.dai; if (r.semi) cura.semi[r.semi] = (cura.semi[r.semi] ?? 0) + 1;
    return { ...r, abito, ospite, volte: ospiti.visti[ospite].n };
  }
  ospitiView() {
    const o = this.state.ospiti, qui = this.ospite(), t = O.turnoDi(this.now());
    return { qui: qui && { k: qui, fino: t.a, salutato: o.visti[qui]?.turno === t.n }, visti: Object.fromEntries(Object.entries(o.visti).map(([k, { at, n }]) => [k, { at, n }])), tracce: o.tracce };
  }
  /** abito: si compra un accessorio. vesti: lo si mette a qualcuno, glielo si toglie o lo si lascia scegliere. */
  armadio(a) {
    this.tick();
    if (a.k === 'abito') { A.compra(this.state.guardaroba, this.state.cura, a.cosa, this.now()); return {}; }
    const c = this.presente(this.get(a.id)); A.vesti(this.state.guardaroba, c.id, a.cosa); this.settle(c); return { creature: this.view(c) };
  }

  // ---------- desideri e traguardi (regole in desideri.js) ----------
  /** I desideri di oggi, o del giorno in cui è successa un'azione che arriva in ritardo. */
  desideri() { const oggi = localDay(this.now()); return D.lista(this.state.desideri, oggi, this.state.serra.sale, this.list().filter((c) => c.place !== V.VIAGGIO && localDay(c.plantedAt) <= oggi), this.state); }
  segna(tipo, evento = {}) {
    const d = this.state.desideri; if (tipo === 'raccolto') d.conti.raccolti++;
    this.state.cura.rugiada += D.segna(d, this.desideri(), { ...evento, tipo }, this.now());
  }
  premio(a) { this.tick(); const dai = D.premio(this.state, a); this.state.cura.rugiada += dai; return { dai }; }
  desideriView() {
    // Chi nel frattempo è andato in un altro giardino non chiede più niente.
    const oggi = this.desideri().filter((x) => this.state.creatures[x.id]);
    return { giorno: localDay(this.now()), oggi: oggi.map(D.mostra), tutti: D.PREMIO_TUTTI, traguardi: D.traguardi(this.state) };
  }

  // ---------- il vivaio (regole in vivaio.js) ----------
  /** prova: un vassoio di semi da due adulti. scegli: uno va in serra. mostra: il cucciolo giusto davanti al vicino. passa: un altro vicino. */
  vivaio(a, by) {
    this.tick();
    const { vivaio: s, cura, serra } = this.state, now = this.now(), oggi = localDay(now);
    if (a.k === 'vivaio-scegli') return W.scegli(s, serra, a.quale, now, by);
    if (a.k === 'vivaio-passa') { W.passa(s, a.n, oggi, this.list(), now); W.bussano(s, serra, this.adulti(), now); return {}; }
    if (a.k === 'vivaio-prova') {
      if (!/^[0-9a-f]{12}$/.test(a.seme)) throw new GardenError('Seme non valido');
      if (!a.madre || !a.padre) throw new GardenError('Scegli una femmina e un maschio');
      const quanto = W.costo(s, oggi), { parents } = this.couple(a.madre, a.padre, a.seme);
      if (cura.rugiada < quanto) throw new GardenError(`Un altro vassoio costa ${quanto} gocce: ne hai ${cura.rugiada}. Domani il primo è di nuovo gratis`, 409);
      cura.rugiada -= quanto; W.prova(s, ...parents.map((p) => this.get(p)), a.seme, oggi); return { costo: quanto };
    }
    if (a.k !== 'vivaio-mostra') throw new GardenError('Azione sconosciuta');
    const c = this.presente(this.get(a.id)), r = W.mostra(s, c, a.n, now); cura.rugiada += r.dai; W.bussano(s, serra, this.adulti(), now);
    return { ...r, creature: this.view(c) };
  }
  adulti() { return this.list().filter((c) => c.stage === 3).sort((a, b) => (a.id < b.id ? -1 : 1)); }

  // ---------- la serra dei semi (regole in serra.js) ----------
  /** I semi che nascono da soli: il regalo di una festa e, ogni due mesi, quello di due genitori. */
  germoglia() {
    const avute = new Set(Object.keys(this.state.collection).filter((k) => k.startsWith('festa:')).map((k) => k.slice(6)));
    S.germoglia(this.state.serra, this.clock(), this.list().filter((c) => c.stage === 3), avute, Object.values(this.state.players).filter((p) => p.nascita).map((p) => ({ id: p.id, ...p.nascita })));
  }
  /**
   * serra-metti: un seme nuovo, selvatico o da due genitori, che si pianterà più avanti. serra-pianta: quel seme va nel prato.
   * serra-visto: il regalo è stato aperto. Un telefono fuori casa manda anche il DNA: se il server non ha quel seme, vale il suo.
   */
  serra(a, by) {
    this.tick();
    const s = this.state.serra;
    if (a.k === 'serra-metti') {
      if (!/^[0-9a-f]{10}$/.test(a.id)) throw new GardenError('Seme non valido');
      const { genome, parents } = a.incrocio ? this.couple(a.madre, a.padre, a.seme) : { genome: newGenome(String(a.seme || randomHex(6)).slice(0, 40)), parents: [] };
      return S.posa(s, { id: a.id, chiave: `messo-${a.id}`, at: this.now(), by, parents, genome });
    }
    const i = s.semi.findIndex((x) => x.chiave === a.chiave), mio = s.semi[i];
    if (a.k === 'serra-visto') { if (mio) mio.visto = true; return {}; }
    if (a.k !== 'serra-pianta') throw new GardenError('Azione sconosciuta');
    const fuori = this.past !== null && a.dna && /^[0-9a-f]{10}$/.test(a.id) && /^[a-z]+-[0-9a-f]{1,10}$/.test(a.chiave) ? { id: a.id, genome: genomeOf(a.dna), parents: (Array.isArray(a.genitori) ? a.genitori : []).filter((p) => this.known(p)) } : null;
    if (!mio && (!fuori || Object.hasOwn(s.presi, a.chiave))) throw new GardenError('Questo seme è già stato piantato', 409);
    const seme = fuori ?? mio, c = this.sow(seme.genome, { name: a.nome, by, id: seme.id, parents: seme.parents.length === 2 ? seme.parents : [] });
    if (mio) s.semi.splice(i, 1);
    const f = /^(\w+):(\d)$/.exec(seme.genome.mutation ?? ''); if (f) s.presi[a.chiave] = Number(f[2]);
    return c;
  }
  serraView() {
    const s = this.state.serra;
    return { posti: S.POSTI_SERRA, occupati: S.occupati(s), prossimo: s.prossimo, semi: s.semi.map(({ id, chiave, festa, anno, at, genome, parents, visto }) => ({ id, chiave, festa: festa ?? null, anno, at, genome, nome: semeFesta(genome.mutation)?.nome ?? null, visto: Boolean(visto), genitori: parents.map((p) => this.known(p)?.name).filter(Boolean), parents })) };
  }

  sow(genome, { name, by, parents = [], id = this.newId() }) {
    this.tick();
    if (Object.hasOwn(this.state.creatures, id)) throw new GardenError('Questo seme è già nel giardino', 409);
    // Un seme piantato fuori casa è già nato: il tetto l'ha controllato il telefono.
    if (this.past === null && this.list().filter((c) => c.stage < 3).length >= MAX_GROWING) throw new GardenError(`Stai già crescendo ${MAX_GROWING} Germogli: aspetta che uno diventi adulto`, 409);
    const now = this.now();
    this.state.creatures[id] = {
      id, name: cleanName(name, 'Senza nome'), genome, by, parents, plantedAt: now, place: GARDEN, days: {},
      stage: 0, form: null, look: 'normale', looks: [],
      phases: [{ stage: 0, at: now, points: 0, look: 'normale', sum: G.emptyDay(), axes: G.totals({}).axes }],
    };
    const c = this.state.creatures[id];
    this.day(c, localDay(now));
    this.homeTime(c, now, this.state.lastTick, 1);
    this.settle(c);
    return c;
  }

  rename(id, name) {
    const c = this.get(id);
    const clean = cleanName(name, '');
    if (!clean) throw new GardenError('Scrivi un nome');
    c.name = clean;
    return c;
  }

  day(c, date) {
    // "usual" si fissa quel giorno: così la crescita passata non cambia mai dopo.
    c.days[date] ??= { ...G.emptyDay(), usual: Math.round(G.usualSteps(this.stepDays(c), date)) };
    return c.days[date];
  }
  stepDays(c) { return Object.fromEntries(Object.entries(this.personOf(c).steps).map(([d, steps]) => [d, { steps }])); }

  care(id, type) {
    this.tick();
    const c = this.presente(this.get(id));
    if (!Object.hasOwn(G.CARE_LIMIT, type)) throw new GardenError('Cura sconosciuta');
    const day = this.day(c, localDay(this.now()));
    const counted = day[type] < G.CARE_LIMIT[type];
    if (counted) day[type]++;
    this.touch(c, type);
    this.segna(type, { id });
    this.settle(c);
    return { counted, left: G.CARE_LIMIT[type] - day[type] };
  }

  /** Conta anche i tocchi oltre il limite: troppe coccole di fila fanno venire il broncio (buffo). */
  touch(c, type, cibo = 0) {
    const now = this.now();
    const last = (c.touch ??= {})[type];
    C.anche(c, type, now, cibo);
    if (last && last.at > now) return; // qualcuno l'ha toccato dopo
    c.touch[type] = { at: now, n: last && now - last.at < TOUCH_PAUSE ? last.n + 1 : 1 };
  }

  // ---------- cura: orto, stagno, nido, serra e mercatino (regole in cura.js) ----------
  tend(a) {
    this.tick();
    const now = this.now(), { cura } = this.state, thing = C.cose(cura, a, now);
    if (thing) { if (a.k === 'raccogli') this.segna('raccolto'); return thing; }
    if (!['cibo', 'bagno', 'nanna', 'tisana'].includes(a.k)) throw new GardenError('Cura sconosciuta');
    const c = this.presente(this.get(a.id)), r = C.gesto(cura, c, a, now);
    if (a.k !== 'nanna' || a.si) this.segna(a.k, { id: c.id, cosa: a.cibo ?? a.tisana ?? '' });
    this.settle(c);
    return { ...r, creature: this.view(c) };
  }
  /** Quello che serve agli schermi: l'orto dice da solo quando è pronto. */
  curaView() { const { cura } = this.state; return { ...cura, orto: cura.orto.map((p) => p && { ...p, pronta: C.pronta(p) }) }; }

  /** Il cielo di adesso: quello di casa se è recente, altrimenti di stagione, con le sue sorprese. */
  currentWeather() {
    const now = this.now();
    return skyFor(this.weather && now - this.weather.at < WEATHER_LIFE ? this.weather : null, new Date(now));
  }

  wearOf(c) {
    const g = this.state.guardaroba, giorno = localDay(this.now()), ids = this.list().map((x) => x.id), chiave = [giorno, ids, Object.keys(g.miei), Object.entries(g.addosso)].join();
    if (this.pescato?.chiave !== chiave) this.pescato = { chiave, oggi: A.spontanei(g, giorno, ids) };
    return A.addossoA(g, c.id, wearFor(this.currentWeather(), new Date(this.now()), { nature: natureOf(c.genome), seed: c.genome.seed }), this.pescato.oggi);
  }

  moodOf(c) {
    const now = this.now(), date = localDay(now);
    const d = c.days[date];
    const ago = (type) => (c.touch?.[type] ? (now - c.touch[type].at) / 60_000 : Infinity);
    return moodFor(c, {
      date, hour: new Date(now).getHours(), weather: this.currentWeather(),
      minutesAgo: { acqua: ago('acqua'), carezza: ago('carezza'), gioco: ago('gioco') }, touches: c.touch?.carezza?.n ?? 0, waters: c.touch?.acqua?.n ?? 0,
      steps: d?.steps ?? 0, usual: d?.usual ?? G.DEFAULT_STEPS, cared: Boolean(d && d.acqua + d.carezza),
      sleepHours: (this.personOf(c).sleep[date] ?? 0) / 60,
      bisogni: c.bisogni ? C.adesso(c, now) : null,
      friends: c.place === GARDEN ? this.list().filter((x) => x !== c && x.place === GARDEN).length : 0,
    });
  }

  /** Una partita: le prime del giorno fanno crescere, le altre sono solo divertimento. Il record è di tutto il giardino. */
  play(id, game, points = 0, by = null) {
    this.tick();
    const c = this.presente(this.get(id));
    const rules = GAMES.find((x) => x.key === game);
    if (!rules) throw new GardenError('Gioco sconosciuto');
    if (!Number.isFinite(points) || points < 0 || points > 100_000) throw new GardenError('Punteggio non valido');
    const day = this.day(c, localDay(this.now()));
    const counted = day.games < G.GAME_LIMIT;
    if (counted) { day.games++; if (rules.calm) day.calmGames++; }
    const prima = C.adesso(c, this.now()).linfa;
    this.touch(c, 'gioco', C.pasto(game, points));
    const pasto = C.pasto(game, points) ? Math.max(0, Math.round(C.adesso(c, this.now()).linfa - prima)) : null;
    const rugiada = C.gocce(game, points);
    this.state.cura.rugiada += rugiada;
    this.segna('gioco', { id, cosa: game, punti: points });
    const torneo = T.segna(this.state.torneo, game, points, this.now());
    const best = this.state.records[game];
    const record = points > (best?.points ?? 0);
    if (record) this.state.records[game] = { points: Math.floor(points), at: this.now(), by, who: c.id };
    this.settle(c);
    return { counted, left: G.GAME_LIMIT - day.games, record, rugiada, ...(torneo && { torneo }), ...(pasto !== null && { pasto }) };
  }

  /** Un Germoglio sta in un posto solo; un dispositivo ne porta uno solo. */
  move(id, place, device) {
    this.tick();
    const c = this.get(id);
    if (place === GARDEN) { this.presente(c); this.goHome(c); return c; }
    if (place !== 'con-me') throw new GardenError('Destinazione sconosciuta');
    this.presente(c);
    if (c.place !== GARDEN && c.place !== device.id) throw new GardenError(`${c.name} è già in giro con un altro dispositivo`, 409);
    if (c.place === device.id) return c;
    for (const other of this.list()) if (other.place === device.id) this.goHome(other);
    c.place = device.id;
    this.homeTime(c, this.now(), this.state.lastTick, -1);
    return c;
  }
  goHome(c) {
    if (c.place === GARDEN) return;
    c.place = GARDEN;
    delete this.state.viaggi.via[c.id]; // uno scambio già deciso lo fa rientrare
    this.homeTime(c, this.now(), this.state.lastTick, 1);
  }
  /** Le ore nel giardino tra due momenti già passati: servono quando un'azione arriva in ritardo. */
  homeTime(c, from, to, sign) {
    const company = this.list().some((x) => x !== c && x.place === GARDEN);
    while (from < to) {
      const end = Math.min(to, nextMidnight(from));
      const day = this.day(c, localDay(from)), hours = ((end - from) / HOUR) * sign;
      day.gardenHours = Math.max(0, day.gardenHours + hours);
      if (company) day.friendHours = Math.max(0, day.friendHours + hours);
      from = end;
    }
  }

  /**
   * Il dispositivo manda i totali del giorno, non le aggiunte: ripetere l'invio non raddoppia
   * niente e chi resta senza rete recupera al ritorno. I progressi vanno a chi ha con sé.
   */
  walk(device, entries) {
    this.tick();
    if (!Array.isArray(entries) || !entries.length || entries.length > 14) throw new GardenError('Servono da 1 a 14 giorni');
    const today = localDay(this.now());
    const oldest = localDay(this.now() - 14 * 24 * HOUR);
    // Le cure fatte fuori casa arrivano insieme ai passi, con la stessa regola dei totali.
    const limits = { steps: 100_000, floors: 500, nightSteps: 100_000, walkMinutes: 1440, acqua: 99, carezza: 99, games: 99, calmGames: 99, sleepMinutes: 1440 };
    const caps = { acqua: G.CARE_LIMIT.acqua, carezza: G.CARE_LIMIT.carezza, games: G.GAME_LIMIT, calmGames: G.GAME_LIMIT };
    const clean = entries.map((e) => {
      const date = String(e?.date);
      if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > today || date < oldest) throw new GardenError(`Data non valida: ${date.slice(0, 20)}`);
      const out = { date };
      for (const [k, max] of Object.entries(limits)) {
        const v = e[k] ?? 0;
        if (!Number.isFinite(v) || v < 0 || v > max) throw new GardenError(`Valore non valido: ${k}`);
        out[k] = Math.floor(v);
      }
      return out;
    });
    const c = this.list().find((x) => x.place === device.id);
    for (const { date, ...now } of clean) {
      const before = device.days[date] ?? {};
      const born = c && localDay(c.plantedAt) <= date;
      const day = born ? this.day(c, date) : null;
      const saved = {};
      for (const k of Object.keys(limits)) {
        const was = before[k] ?? 0;
        saved[k] = Math.max(was, now[k]);
        // Il sonno è tuo, non di un Germoglio: lo sanno tutti, e non fa crescere nessuno.
        if (day && k !== 'sleepMinutes') day[k] = Math.min(caps[k] ?? Infinity, day[k] + saved[k] - was);
      }
      for (const k of ['acqua', 'carezza']) if (day && date === today && saved[k] > (before[k] ?? 0)) { this.touch(c, k); for (let i = Math.min(3, saved[k] - (before[k] ?? 0)); i > 0; i--) this.segna(k, { id: c.id }); }
      device.days[date] = saved;
      // Orologio e telefono della stessa persona contano la stessa passeggiata: per la media vale il più alto.
      const who = this.person(device.player);
      who.sleep[date] = Math.max(who.sleep[date] ?? 0, saved.sleepMinutes);
      who.steps[date] = Math.max(who.steps[date] ?? 0, saved.steps);
    }
    this.prune(today);
    if (c) this.settle(c);
    return { creature: c?.id ?? null };
  }

  // ---------- scambi con altri giardini ----------
  /** Si dona solo chi è nel giardino o con questo dispositivo, e solo chi è tuo. */
  canGive(id, by, device) {
    const c = this.get(id), owner = ownerOf(c);
    if (owner && this.state.players[owner] && owner !== by) throw new GardenError(`${c.name} è di ${this.state.players[owner].nick}`, 403);
    if (c.place !== GARDEN && c.place !== device?.id) throw new GardenError(`${c.name} è in giro: prima deve tornare nel giardino`, 409);
    return c;
  }
  /** Se ne va in un altro giardino. Qui restano la sua pagina e il nome di chi lo ha adesso. */
  give({ id, a, tx, scambio }, device, by) {
    this.tick();
    checkTrade(tx);
    // Stesso scambio già visto, oppure in questa casa l'ha già ricevuto un altro giardiniere.
    if (this.state.trades[tx]?.out.includes(id) || this.state.trades[tx]?.in.includes(id)) return this.known(id);
    // Lo scambio è già deciso: se nel frattempo era in giro, parte lo stesso.
    this.goHome(this.get(id));
    const c = this.canGive(id, by, device);
    this.remember(tx, id);
    delete this.state.creatures[id]; delete this.state.guardaroba.addosso[id];
    this.state.donated[id] = { ...c, place: GARDEN, given: { to: cleanName(a, 'un altro giardiniere'), at: this.now(), swap: Boolean(scambio) } };
    return this.state.donated[id];
  }
  /** Arriva da un altro giardino, con la sua storia. Chi torna a casa ritrova la sua pagina. */
  receive({ busta, da, tx, scambio }, by) {
    this.tick();
    checkTrade(tx);
    const c = openEnvelope(busta), origin = { from: cleanName(da, 'un altro giardiniere'), at: this.now(), swap: Boolean(scambio) };
    if (this.state.trades[tx]?.in.includes(c.id)) return this.known(c.id);
    this.remember(tx, c.id, true);
    // Due giardinieri della stessa casa: il Germoglio è già qui, cambia solo di chi è.
    const here = this.state.creatures[c.id];
    if (here) { this.goHome(here); here.owner = by; here.origin = origin; return here; }
    const before = this.state.donated[c.id];
    delete this.state.donated[c.id];
    this.state.creatures[c.id] = { ...c, by: before?.by ?? null, owner: by, origin, place: GARDEN };
    this.day(this.state.creatures[c.id], localDay(this.now()));
    this.settle(this.state.creatures[c.id]);
    return this.state.creatures[c.id];
  }
  /** Un nome da giardiniere senza server: quello che c'era già diventa suo. */
  nameGardener(device, nick) {
    const name = cleanName(nick, ''); if (!name) throw new GardenError('Scrivi il tuo nome da giardiniere');
    const id = device.player ?? 'io';
    this.state.players[id] = { createdAt: this.now(), ...this.state.players[id], id, nick: name };
    if (device.player) return name;
    device.player = id;
    for (const c of [...this.list(), ...Object.values(this.state.donated)]) if (!c.byName) c.by ??= id;
    if (this.state.people.casa) { this.state.people[id] = this.state.people.casa; delete this.state.people.casa; }
    return name;
  }
  /** Il compleanno di chi gioca. "cambia": lo sta correggendo; altrimenti vale il primo detto. */
  born(device, a) {
    const p = this.state.players[device.player]; if (!p) throw new GardenError('Scrivi prima il tuo nome da giardiniere');
    const n = compleannoDa(a); if (p.nascita && !a.cambia) return p.nascita;
    p.nascita = n; this.germoglia(); return n;
  }
  remember(tx, id, incoming = false) {
    const t = (this.state.trades[tx] ??= { at: this.now(), out: [], in: [] });
    t[incoming ? 'in' : 'out'].push(id);
    for (const old of Object.keys(this.state.trades).sort((a, b) => this.state.trades[b].at - this.state.trades[a].at).slice(500)) delete this.state.trades[old];
  }

  // ---------- il ritorno a casa ----------
  /**
   * Rivive le azioni fatte da un dispositivo mentre era fuori, ognuna con la sua ora. Sono numerate:
   * quelle già ricevute si saltano, quindi rimandare tutto dopo una rete ballerina non raddoppia niente.
   */
  replay(device, actions, by = device.player ?? null) {
    if (!Array.isArray(actions) || actions.length > MAX_ACTIONS) throw new GardenError('Troppe azioni insieme');
    this.tick();
    const skipped = [];
    const now = this.clock();
    for (const a of [...actions].sort((x, y) => x?.n - y?.n)) {
      if (!Number.isInteger(a?.n) || !Number.isFinite(a.at)) throw new GardenError('Azione non valida');
      if (a.n <= (device.lastAction ?? 0)) continue;
      device.lastAction = a.n;
      this.past = Math.min(now, Math.max(now - OLDEST_ACTION, a.at));
      try { this.act(device, a, by); } catch (e) {
        if (!(e instanceof GardenError)) throw e;
        skipped.push({ n: a.n, motivo: e.message });
      } finally { this.past = null; }
    }
    return skipped;
  }
  /**
   * Il trasloco dal server di casa: il giardino resta tutto su questo dispositivo. Chi era in giro con un altro schermo
   * torna nel prato, chi è in viaggio continua, l'orologio di questo telefono resta al polso. Ripeterlo non cambia niente.
   */
  soloQui(id) {
    const { devices } = this.state;
    if (!devices[id]) throw new GardenError('Dispositivo sconosciuto');
    const miei = (d) => d.id === id || d.di === id;
    for (const c of this.list()) if (c.place !== GARDEN && c.place !== V.VIAGGIO && !(devices[c.place] && miei(devices[c.place]))) this.goHome(c);
    this.state.devices = Object.fromEntries(Object.entries(devices).filter(([, d]) => miei(d)));
    delete devices[id].lastAction;
  }
  /**
   * L'orologio che parla solo con il telefono: sta sul polso della stessa persona, ma ha i suoi passi e il suo
   * compagno. Il telefono manda le sue azioni con "polso", e il server le rivive allo stesso modo.
   */
  wrist(device) {
    const id = `${device.id}-polso`;
    return (this.state.devices[id] ??= { id, name: 'Orologio', kind: 'orologio', player: device.player ?? null, di: device.id, createdAt: this.now(), days: {} });
  }
  act(device, a, by) {
    if (a.polso) device = this.wrist(device);
    if (a.k === 'passi') return this.walk(device, a.giorni);
    if (a.k === 'nascita') return this.born(device, a);
    if (C.CURE.includes(a.k)) return this.tend(a);
    if (a.k === 'premio') return this.premio(a);
    if (a.k === 'saluta') return this.saluta(a);
    if (a.k === 'abito') return this.armadio(a);
    if (a.k === 'torneo-visto') { this.tick(); if (this.state.torneo.esito) this.state.torneo.esito.visto = true; return {}; }
    if (String(a.k).startsWith('vivaio-')) return this.vivaio(a, by);
    if (String(a.k).startsWith('serra-')) return this.serra(a, by);
    if (!/^[0-9a-f]{10}$/.test(a.id)) throw new GardenError('Germoglio non valido');
    if (a.k === 'seme') return this.plant({ id: a.id, name: a.nome, seed: a.seme, by });
    if (a.k === 'incrocio') return this.cross({ id: a.id, name: a.nome, seed: a.seme, mother: a.madre, father: a.padre, by });
    if (a.k === 'dona') return this.give(a, device, by);
    if (a.k === 'ricevi') return this.receive(a, by);
    // Lo zaino di chi nel frattempo è stato donato resta qui.
    if (a.k === 'zaino') return this.viaggio(a, device);
    const c = this.get(a.id);
    // Solo per le azioni che arrivano in ritardo: da vuoto, "past" vale adesso.
    if (this.past !== null && this.past < c.plantedAt) this.past = c.plantedAt;
    if (a.k === 'parti' || a.k === 'torna') return this.viaggio(a, device);
    if (a.k === 'vesti') return this.armadio(a);
    if (a.k === 'cura') return this.care(a.id, a.tipo);
    if (a.k === 'gioco') return this.play(a.id, a.gioco, a.punti, by);
    if (a.k === 'nome') return this.rename(a.id, a.nome);
    if (a.k === 'luogo') return this.move(a.id, a.dove, device);
    throw new GardenError('Azione sconosciuta');
  }
  /** Le parti viste per la prima volta fuori casa entrano nella Collezione di tutti. */
  discover(seen) {
    for (const [id, f] of Object.entries(seen ?? {}).slice(0, COLLECTION_SIZE)) {
      if (!PARTS.has(id) || !Number.isFinite(f?.at) || !this.known(f.by)) continue;
      this.state.collection[id] ??= { at: Math.min(f.at, this.clock()), by: f.by };
    }
  }

  prune(today) {
    const keep = (days, n) => { for (const d of Object.keys(days).filter((k) => k < today).sort().slice(0, -n)) delete days[d]; };
    for (const p of Object.values(this.state.people)) { keep(p.steps, 60); keep(p.sleep, 20); }
    for (const d of Object.values(this.state.devices)) keep(d.days, 20);
  }

  /** Fa passare il tempo, anche quello trascorso a server spento. */
  tick() {
    const now = this.clock();
    let from = this.state.lastTick;
    if (this.past !== null || now <= from) { this.rientri(); return false; }
    let crossed = false;
    while (from < now) {
      const to = Math.min(now, nextMidnight(from));
      const date = localDay(from);
      const home = this.list().filter((c) => c.place === GARDEN && c.plantedAt < to);
      for (const c of this.list()) {
        if (c.plantedAt >= to) continue;
        const day = this.day(c, date);
        if (c.place !== GARDEN) continue;
        const hours = (to - Math.max(from, c.plantedAt)) / HOUR;
        day.gardenHours += hours;
        if (home.length > 1) day.friendHours += hours;
      }
      if (to < now || localDay(to) !== date) crossed = true;
      from = to;
    }
    this.state.lastTick = now;
    this.rientri();
    for (const c of this.list()) this.settle(c);
    this.germoglia();
    O.impronte(this.state.ospiti, now, this.inMostra());
    W.bussano(this.state.vivaio, this.state.serra, this.adulti(), now);
    this.state.cura.rugiada += T.gira(this.state.torneo, now);
    return crossed;
  }

  settle(c) {
    const now = this.now();
    c.bisogni ??= C.pieni(now);
    const today = localDay(now);
    const t = G.totals(c.days);
    c.look = G.lookFor(c.days, today);
    if (c.look !== 'normale' && !c.looks.some((l) => l.look === c.look)) c.looks.push({ look: c.look, at: now });
    const target = G.stageFor(t.points);
    while (c.stage < target) {
      c.stage++;
      if (c.stage === 3) c.form = G.formFor(t.axes);
      // La "foto" dell'Erbario: con DNA, fase, forma e aspetto il disegno si rifà identico.
      c.phases.push({ stage: c.stage, at: now, points: t.points, look: c.look, sum: t.sum, axes: t.axes });
    }
    // I gusti si scoprono vivendo: ognuno entra nell'Erbario la prima volta che si fa sentire.
    const { mood, reason } = this.moodOf(c);
    const taste = REVEALS[reason];
    if (taste) (c.known ??= {})[taste] ??= now;
    // La Collezione è di tutto il giardino: conta la prima volta, e non si perde più.
    for (const id of partsSeen(c.genome, { stage: c.stage, axes: c.form?.axes, form: c.form?.name, look: c.look, wear: this.wearOf(c), mood })) this.state.collection[id] ??= { at: now, by: c.id };
  }

  // ---------- quello che vedono gli schermi ----------
  view(c) {
    const today = localDay(this.now());
    const t = G.totals(c.days);
    const d = c.days[today] ?? G.emptyDay();
    const device = this.state.devices[c.place];
    const { sex, detail } = sexOf(c.genome);
    const character = characterOf(c.genome);
    const { mood, reason } = this.moodOf(c);
    const n = natureOf(c.genome), likes = likesOf(n, sex);
    const { dorme, ...needs } = C.adesso(c, this.now());
    const tidy = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round1(v)]));
    return {
      id: c.id, name: c.name, genome: c.genome, sex, detail, character, characterName: gendered(character, sex),
      by: this.state.players[c.by]?.nick ?? c.byName ?? null, owner: this.state.players[ownerOf(c)]?.nick ?? null,
      origin: c.origin ?? null, given: c.given ?? null,
      // Un genitore rimasto in un altro giardino ha solo il nome.
      parents: c.parents.map((id, i) => ({ id: this.known(id) ? id : null, name: this.known(id)?.name ?? c.parentNames?.[i] })).filter((p) => p.name),
      plantedAt: c.plantedAt, stage: c.stage, stageName: G.STAGES[c.stage], form: c.form,
      kind: gendered(c.form?.name ?? capital(G.STAGES[c.stage]), sex), look: c.look, lookName: gendered(G.LOOKS[c.look], sex),
      wear: this.wearOf(c), mood, reason, moodName: gendered(MOODS[mood], sex),
      quirk: n.quirk, saying: n.saying, likes: LIKES.map((k) => ({ key: k, text: c.known?.[k] ? likes[k] : null })),
      looks: c.looks, points: t.points, progress: round2(G.stageProgress(t.points, c.stage)),
      hint: c.stage < 3 ? G.hintFor(t.axes) : null, axes: tidy(t.axes), sum: tidy(t.sum),
      place: c.place === GARDEN ? { id: GARDEN, name: 'Giardino' } : { id: c.place, name: V.METE[this.state.viaggi.via[c.id]?.meta]?.nome ?? device?.name ?? 'In viaggio' },
      bisogni: Object.fromEntries(Object.entries(needs).map(([k, v]) => [k, Math.round(v)])), dorme, assaggi: C.assaggi(c),
      today: { steps: d.steps, water: G.CARE_LIMIT.acqua - d.acqua, pets: G.CARE_LIMIT.carezza - d.carezza, games: G.GAME_LIMIT - d.games },
      phases: c.phases.map((p) => ({ ...p, sum: tidy(p.sum), axes: tidy(p.axes) })),
    };
  }
  /** Tutto quello che serve a un orologio per far vivere il suo compagno anche senza rete. */
  outing(id) {
    const c = this.view(this.get(id));
    const usual = this.get(id).days[localDay(this.now())]?.usual ?? G.DEFAULT_STEPS;
    return {
      id: c.id, says: sayings(c, null, 8), water: sayings(c, 'acqua', 4), pets: sayings(c, 'carezza', 4),
      tooMuchWater: sayings(c, 'acquaTroppa', 3), tooManyPets: sayings(c, 'carezzaTroppa', 3), night: sayings(c, null, 4, { night: true }), games: sayings(c, 'gioco', 4),
      walk: walkMoods(natureOf(c.genome), usual).map((w) => ({ steps: w.steps, mood: w.mood, moodName: gendered(MOODS[w.mood], c.sex), says: sayings({ ...c, mood: w.mood, reason: w.reason }, null, 6) })),
    };
  }
  /** Le parti già viste, con chi le ha mostrate per primo. */
  collection() {
    const found = Object.entries(this.state.collection).map(([id, { at, by }]) => [id, { at, by: this.known(by)?.name ?? null, id: by }]);
    return { size: COLLECTION_SIZE, found: Object.fromEntries(found) };
  }
  /** Il primato di ogni minigioco, con chi l'ha fatto e insieme a quale Germoglio. */
  records() {
    return Object.fromEntries(Object.entries(this.state.records).map(([game, r]) => [game, { points: r.points, at: r.at, by: this.state.players[r.by]?.nick ?? null, who: this.known(r.who)?.name ?? null }]));
  }
  snapshot() {
    return { now: this.now(), weather: this.currentWeather(), records: this.records(), cura: this.curaView(), serra: this.serraView(), viaggi: this.viaggiView(), desideri: this.desideriView(), ospiti: this.ospitiView(), guardaroba: this.state.guardaroba, vivaio: W.vista(this.state.vivaio, this.list(), localDay(this.now()), this.now()), torneo: T.vista(this.state.torneo, this.now()), maxGrowing: MAX_GROWING, players: Object.keys(this.state.players).length, creatures: this.list().sort((a, b) => a.plantedAt - b.plantedAt).map((c) => this.view(c)),
      donated: Object.values(this.state.donated).sort((a, b) => b.given.at - a.given.at).map((c) => ({ ...this.view(c), mood: 'felice', wear: null, place: { id: 'donato', name: c.given.to } })) };
  }
}
/** Il numero dello scambio, uguale per tutti e due i giardini. */
function checkTrade(tx) { if (!/^[0-9a-f]{20,64}$/.test(tx)) throw new GardenError('Scambio non valido'); }
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const round2 = (n) => Math.round(n * 100) / 100;
