import { SEMI_FESTA } from '../comune/feste-semi.js';
import { AXES } from '../comune/growth.js';
import { House } from '../comune/house.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../comune/rng.js';
import { gendered } from '../comune/words.js';
import { natureOf, NATURE_GENES, FAVORITES, QUIRKS, SAYINGS } from '../comune/nature.js';
import { moodFor, walkMoods, MOODS } from '../comune/mood.js';
import { skyFor, wearFor, SKIES, WONDERS } from '../comune/sky.js';
import { say, allTexts } from '../comune/voice.js';
import { NAMES, STYLES, WEARS, colorName } from '../comune/names.js';
import { detailsOf, traitsOf } from '../comune/details.js';
import { COLLECTION, COLLECTION_SIZE, partsSeen, sampleOf, shadowOf } from '../comune/collection.js';
import { characterOf, sexOf, canCross, stylesOf, CHARACTERS, DETAILS, newGenome, crossGenomes, heritage, expressed, GENES, MUTATIONS } from '../comune/genome.js';
import * as G from '../comune/growth.js';
import { drawGermoglio, extrasFor, drawingCounts } from '../comune/draw.js';

test('la sequenza casuale è fissata: i semi non cambiano con gli aggiornamenti', () => {
  const r = new Rng(0n);
  assert.deepEqual([r.nextU64(), r.nextU64(), r.nextU64()], [0xe220a8397b1dcdafn, 0x6e789e6aa1b965f4n, 0x06c45d188009454fn]);
});

test('stesso seme, stesso Germoglio; semi diversi, disegni diversi', () => {
  assert.deepEqual(newGenome('a'), newGenome('a'));
  const seen = new Set(), tutte = [...MUTATIONS, ...Object.entries(SEMI_FESTA).flatMap(([k, l]) => l.map((_, n) => `${k}:${n + 1}`))];
  for (let i = 0; i < 3000; i++) seen.add(JSON.stringify(expressed(newGenome(i))));
  assert.equal(seen.size, 3000);
});

test('maschi e femmine a metà, dettagli tutti presenti', () => {
  const count = {}, found = new Set();
  for (let i = 0; i < 4000; i++) { const { sex, detail } = sexOf(newGenome(i)); count[sex] = (count[sex] ?? 0) + 1; found.add(detail); assert.ok(DETAILS[sex].includes(detail)); }
  assert.ok(Math.abs(count.maschio - 2000) < 150, JSON.stringify(count));
  assert.equal(found.size, DETAILS.femmina.length + DETAILS.maschio.length);
  assert.equal(gendered('Esploratore', 'femmina'), 'Esploratrice');
  assert.equal(gendered('Esploratore', 'maschio'), 'Esploratore');
});

test('le mutazioni sono circa una su 500', () => {
  let n = 0;
  for (let i = 0; i < 50000; i++) if (newGenome(`m${i}`).mutation) n++;
  assert.ok(n > 60 && n < 145, `trovate ${n}`);
});

const couple = () => { const all = Array.from({ length: 40 }, (_, i) => newGenome(`c${i}`)); return ['maschio', 'femmina'].map((s) => all.find((g) => sexOf(g).sex === s)); };

test('per un seme servono un maschio e una femmina', () => {
  const [a, b] = couple();
  assert.ok(canCross(a, b) && canCross(b, a) && !canCross(a, a));
  assert.throws(() => crossGenomes(a, a, 1), /maschio e una femmina/);
  assert.equal(crossGenomes(a, b, 1).version, a.version);
});

test('i figli prendono i geni dai genitori, con poche novità', () => {
  const [a, b] = couple();
  let fresh = 0, total = 0;
  for (let i = 0; i < 500; i++) {
    const kid = crossGenomes(a, b, i);
    for (const k of Object.keys(GENES)) {
      total++;
      if (![...a.genes[k], ...b.genes[k]].includes(kid.genes[k][0])) fresh++;
    }
    for (const v of Object.values(kid.traits)) assert.ok(v >= 0 && v <= 1);
  }
  assert.ok(fresh / total < 0.05);
});

const day = (o) => ({ ...G.emptyDay(), usual: 5000, ...o });
const run = (n, o) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2026-01-${String(i + 1).padStart(2, '0')}`, day(o)]));

test('tempi di crescita con giornate normali', () => {
  const normal = { steps: 5000, floors: 3, acqua: 1, carezza: 1, games: 1 };
  const first = (stage) => { for (let n = 1; n < 60; n++) if (G.stageFor(G.totals(run(n, normal)).points) >= stage) return n; };
  assert.deepEqual([first(1), first(2), first(3)], [3, 14, 45]);
});

test('fermi tutto il giorno si cresce comunque', () => {
  assert.equal(G.dayPoints(day({}), 5000), 20);
});

test('le 22 forme si possono raggiungere tutte', () => {
  const found = new Set([G.formFor(Object.fromEntries(G.AXES.map((a) => [a, 10]))).name]);
  for (const a of G.AXES) for (const b of G.AXES) {
    found.add(G.formFor(Object.fromEntries(G.AXES.map((x) => [x, x === a || x === b ? 10 : 1]))).name);
  }
  assert.deepEqual([...found].sort(), [...G.FORMS].sort());
  assert.equal(found.size, 22);
});

test('gli aspetti seguono le abitudini', () => {
  const look = (o) => G.lookFor(run(7, o), '2026-02-01');
  assert.equal(look({ steps: 5000, acqua: 1, carezza: 1, games: 1 }), 'normale');
  assert.equal(look({ steps: 9000, acqua: 1 }), 'spettinato');
  assert.equal(look({ steps: 1000, acqua: 2, carezza: 2 }), 'morbidone');
  assert.equal(look({ steps: 500 }), 'bonsai');
  assert.equal(look({ steps: 5000 }), 'fogliasecca');
  assert.equal(look({ steps: 3000, acqua: 1 }), 'dormiglione');
});

test('ogni Germoglio si disegna senza valori rotti', () => {
  for (const [k, n] of Object.entries(drawingCounts)) assert.equal(n, GENES[k] ?? NATURE_GENES[k], k);
  for (let i = 0; i < 400; i++) {
    const g = { ...newGenome(i), mutation: i % 3 ? null : MUTATIONS[i % MUTATIONS.length] };
    for (const stage of [0, 1, 2, 3]) for (const look of Object.keys(G.LOOKS)) {
      assert.doesNotMatch(drawGermoglio(g, { stage, look, axes: G.AXES }), /NaN|undefined|Infinity/);
    }
  }
});

test('l\'indole nasce dal seme e i figli la ereditano dai genitori', () => {
  const [a, b] = couple();
  assert.deepEqual(natureOf(a), natureOf(newGenome(a.seed)));
  let fromParents = 0, total = 0;
  for (let i = 0; i < 200; i++) {
    const child = crossGenomes(a, b, i);
    for (const k of Object.keys(NATURE_GENES)) {
      total++;
      if ([...a.nature.genes[k], ...b.nature.genes[k]].includes(child.nature.genes[k][0])) fromParents++;
    }
    for (const v of Object.values(child.nature.traits)) assert.ok(v >= 0 && v <= 1);
  }
  assert.ok(fromParents / total > 0.95);
});

const calm = { date: '2026-12-22', hour: 14, minutesAgo: {}, touches: 0, waters: 0, steps: 0, usual: 5000, cared: true, weather: null, sleepHours: 0, friends: 0 };
const many = Array.from({ length: 900 }, (_, i) => ({ genome: newGenome(`u${i}`), stage: 2 }));

test('stesso momento, reazioni diverse; ogni umore esiste davvero', () => {
  const seen = new Set(), tutte = [...MUTATIONS, ...Object.entries(SEMI_FESTA).flatMap(([k, l]) => l.map((_, n) => `${k}:${n + 1}`))];
  for (const c of many) for (const extra of [{}, { weather: { condition: 'pioggia', temp: 9 } }, { weather: { condition: 'temporale', temp: 34 } }, { steps: 14000 }, { steps: 7000 }, { minutesAgo: { carezza: 1 }, touches: 1 }, { weather: { condition: 'nuvole', temp: -4 } }, { hour: 9, sleepHours: 11 }, { hour: 8, sleepHours: 4 }, { minutesAgo: { carezza: 1 }, touches: 12 }, { hour: 19, cared: false }]) seen.add(moodFor(c, { ...calm, ...extra }).mood);
  assert.deepEqual([...seen].sort(), Object.keys(MOODS).sort());
});

test('i gusti contano: chi adora la pioggia balla, chi la detesta no', () => {
  const rain = { ...calm, weather: { condition: 'pioggia', temp: null } };
  const share = (like, mood) => { const g = many.filter((c) => natureOf(c.genome).rain === like); return g.filter((c) => mood.includes(moodFor(c, rain).mood)).length / g.length; };
  assert.ok(share(2, ['scatenato']) > 0.8);
  assert.ok(share(-2, ['triste', 'imbronciato']) > 0.8);
});

test('i pigri si stancano prima, gli sportivi vogliono camminare', () => {
  const lazy = many.filter((c) => natureOf(c.genome).lazy), sporty = many.filter((c) => natureOf(c.genome).sporty);
  const tired = (list) => list.filter((c) => ['stanco', 'accaldato', 'imbronciato'].includes(moodFor(c, { ...calm, steps: 6500 }).mood)).length / list.length;
  assert.ok(tired(lazy) > 0.8 && tired(sporty) < 0.3, `${tired(lazy)} ${tired(sporty)}`);
  for (const c of many) { const w = walkMoods(natureOf(c.genome), 5000); assert.ok(w.every((x, i) => !i || x.steps >= w[i - 1].steps)); }
});

test('frasi: tante, corte, senza buchi e concordate', () => {
  const texts = new Set();
  for (const c of many.slice(0, 300)) for (let i = 0; i < 12; i++) {
    const { mood, reason } = moodFor(c, { ...calm, hour: i + 8, weather: { condition: 'vento', temp: 20 } });
    texts.add(say({ ...c, character: characterOf(c.genome), mood, reason }));
  }
  for (const t of texts) assert.ok(t.length <= 58 && !/undefined|\{|null/.test(t), t);
  assert.ok(texts.size > 350, `solo ${texts.size}`);
  for (const [k, list] of Object.entries(allTexts)) assert.equal(new Set(list).size, list.length, k);
});

test('ogni umore si disegna in ogni fase senza numeri rotti', () => {
  for (const mood of Object.keys(MOODS)) for (let stage = 0; stage < 4; stage++) for (let i = 0; i < 12; i++) assert.doesNotMatch(drawGermoglio(newGenome(`d${i}`), { stage, mood }), /NaN|undefined/);
});

test('il cielo di casa comanda e le sorprese rispettano la stagione', () => {
  let surprises = 0, total = 0;
  const seen = new Set(), tutte = [...MUTATIONS, ...Object.entries(SEMI_FESTA).flatMap(([k, l]) => l.map((_, n) => `${k}:${n + 1}`))];
  for (let month = 0; month < 12; month++) for (let day = 1; day < 29; day++) for (let slot = 0; slot < 72; slot++) {
    const at = new Date(2026, month, day, Math.floor(slot / 3), (slot % 3) * 20);
    const free = skyFor(null, at);
    seen.add(free.condition); if (free.wonder) seen.add(free.wonder);
    assert.ok(free.name && !(free.condition === 'neve' && month > 2 && month < 11), `${at}`);
    if (free.wonder === 'lucciole') assert.ok(month >= 5 && month <= 7);
    const warm = skyFor({ condition: 'sole', temp: 31 }, at);
    assert.notEqual(warm.condition, 'neve');
    assert.equal(skyFor({ condition: 'pioggia', temp: 12 }, at).condition, 'pioggia');
    total++; if (warm.surprise) surprises++;
  }
  assert.ok(Math.abs(surprises / total - 1 / 6) < 0.02, `${surprises / total}`);
  for (const k of [...Object.keys(SKIES), ...Object.keys(WONDERS)]) assert.ok(seen.has(k), `mai visto: ${k}`);
});

test('tetto agli extra: mai troppi, con qualsiasi forma e meteo', () => {
  const pairs = [[], ...AXES.map((a) => [a]), ...AXES.flatMap((a, i) => AXES.slice(i + 1).map((b) => [a, b])), AXES];
  for (let i = 0; i < 400; i++) for (const wear of [null, ...WEARS]) for (const axes of pairs) for (const stage of [1, 2, 3]) {
    const e = extrasFor(newGenome(`e${i}`), { stage, axes, wear });
    assert.ok(e.count <= (stage === 3 ? 4 : 3), JSON.stringify(e));
    if (wear === 'ombrello') assert.ok(!e.memories.includes('altitudine') && !e.memories.includes('casa'));
    if (wear === 'sciarpa') assert.ok(!e.memories.includes('calma') && e.detail !== 'papillon' && e.detail !== 'collana');
    if (wear === 'cappello') assert.ok(!e.ears && !e.memories.includes('compagnia'));
  }
  const g = newGenome('8750');
  for (const wear of WEARS) for (let stage = 0; stage < 4; stage++) assert.doesNotMatch(drawGermoglio(g, { stage, wear, axes: ['casa', 'calma'] }), /NaN|undefined/);
});

test('accessori per il meteo: ognuno decide secondo la sua indole', () => {
  const at = (h) => new Date(2026, 11, 22, h);
  const sky = (condition, temp = 20) => ({ condition, temp, hot: false });
  const who = many.map((c) => ({ nature: natureOf(c.genome), seed: c.genome.seed }));
  const share = (list, s, h = 12) => list.filter((w) => wearFor(s, at(h), w)).length / list.length;
  const rain = (like) => who.filter((w) => w.nature.rain === like);
  assert.equal(share(rain(2), sky('pioggia')), 0);
  assert.equal(share(rain(-2), sky('pioggia')), 1);
  assert.ok(share(rain(0), sky('pioggia')) > 0.5 && share(rain(0), sky('pioggia')) < 0.9);
  assert.ok(share(who, sky('nuvole', 4)) > 0.5 && share(who, sky('nuvole', 4)) < 0.95);
  const hot = new Set(who.map((w) => wearFor(sky('nuvole', 28), at(12), w)));
  assert.deepEqual([...hot].sort(), [null, 'ventaglio'].sort()); // con il caldo niente berretti
  assert.ok(who.some((w) => wearFor(sky('vento', 14), at(12), w) === 'sciarpa'));
  assert.ok(share(who, sky('sole', 26)) > 0.3 && share(who, sky('sole', 26)) < 0.8);
  assert.ok(who.every((w) => wearFor(sky('sole', 26), at(20), w) !== 'occhiali'));
});

test('ogni variante ha un nome e un disegno suo', () => {
  const [a] = couple();
  for (const [key, list] of Object.entries(NAMES)) {
    assert.equal(list.length, GENES[key] ?? NATURE_GENES[key], key);
    assert.equal(new Set(list.filter(Boolean)).size, list.filter(Boolean).length, `nomi doppi in ${key}`);
    const seen = new Set();
    list.forEach((name, i) => {
      if (!name) return;
      const g = structuredClone(a);
      (key in g.genes ? g.genes : g.nature.genes)[key] = [i, i];
      const svg = drawGermoglio(g, { stage: 3, focus: key }).replace(/g\d+c/g, '');
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${key} ${name}`);
      seen.add(svg);
    });
    assert.equal(seen.size, list.filter(Boolean).length, `disegni uguali in ${key}`);
  }
  assert.equal(new Set(Array.from({ length: GENES.palette }, (_, i) => colorName(i))).size, GENES.palette);
  assert.deepEqual([CHARACTERS.length, FAVORITES.length, QUIRKS.length, SAYINGS.length], [GENES.character, NATURE_GENES.favorite, NATURE_GENES.quirk, NATURE_GENES.saying]);
  for (const c of CHARACTERS) assert.ok(allTexts[c]?.length, c);
});

test('dettagli dell\'Erbario: niente anticipazioni, poi tutto', () => {
  const styles = new Set();
  for (let i = 0; i < 400; i++) {
    const g = newGenome(`q${i}`), axes = AXES.slice(i % 5, i % 5 + 2);
    for (const [k, n] of Object.entries(stylesOf(g))) styles.add(STYLES[k][n]);
    const at = (stage) => detailsOf(g, { stage, axes: stage === 3 ? axes : [] });
    assert.deepEqual(at(0).body.filter((p) => p.known).map((p) => p.key), ['color', 'mutation']);
    const adult = at(3);
    assert.ok(adult.body.every((p) => p.known && p.name && p.title));
    assert.equal(adult.memories.length, 2);
    for (const p of [...adult.body, ...adult.memories, ...adult.wardrobe]) if (!p.colors) assert.doesNotMatch(drawGermoglio(g, { stage: 3, axes, focus: p.key }), /NaN|undefined/, p.key);
  }
  assert.equal(styles.size, Object.values(STYLES).flat().length);
});

test('collezione: ogni parte ha un esempio e una sagoma, e tutte si possono sbloccare', () => {
  const items = COLLECTION.flatMap((g) => g.items);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  for (const [i, { id, name }] of items.entries()) {
    assert.ok(name, id);
    const s = sampleOf(id, i);
    assert.ok(s.colors?.length === 6 || /^<svg/.test(s.svg), id);
    assert.doesNotMatch(`${s.svg ?? s.colors.join()}${shadowOf(id)}`, /NaN|undefined/, id);
  }
  const seen = new Set(), tutte = [...MUTATIONS, ...Object.entries(SEMI_FESTA).flatMap(([k, l]) => l.map((_, n) => `${k}:${n + 1}`))];
  for (let i = 0; i < 6000; i++) {
    const g = newGenome(`col${i}`);
    if (i < tutte.length) g.mutation = tutte[i];
    for (const id of partsSeen(g, { stage: 3, axes: i % 9 ? AXES.slice(i % 5, i % 5 + 2) : AXES, wear: WEARS[i % 5], look: Object.keys(G.LOOKS)[i % 6], mood: Object.keys(MOODS)[i % 16], form: G.FORMS[i % 22] })) seen.add(id);
  }
  assert.equal(seen.size, COLLECTION_SIZE);
  const seed = partsSeen(newGenome('col20'), { stage: 0 });
  assert.deepEqual(seed.map((id) => id.split(':')[0]), ['color']);
});

test('info: corporatura e misure rare si scoprono con la fase giusta', () => {
  const g = newGenome('misure');
  Object.assign(g.traits, { height: 0.99, topSize: 0.01, width: 0.5 });
  g.nature.traits.talk = 0.8;
  const word = sexOf(g).sex === 'femmina' ? ['Altissima', 'Chiacchierona'] : ['Altissimo', 'Chiacchierone'];
  assert.ok(!traitsOf(g, 0).rare.includes(word[0]));
  assert.ok(traitsOf(g, 1).rare.includes(word[0]) && !traitsOf(g, 1).rare.includes('Ciuffo minuscolo'));
  assert.ok(traitsOf(g, 2).rare.includes('Ciuffo minuscolo'));
  assert.ok(traitsOf(g, 0).temper.includes(word[1]));
});

test('eredità: ogni parte dice da chi arriva', () => {
  const [a, b] = [newGenome('mamma'), newGenome('papà')];
  Object.assign(a.genes, { body: [1, 2], eyes: [3, 4], top: [5, 6] });
  Object.assign(b.genes, { body: [7, 8], eyes: [3, 9], top: [5, 5] });
  const child = structuredClone(a);
  Object.assign(child.genes, { body: [8, 1], eyes: [3, 9], top: [30, 5] });
  const h = heritage(child, a, b);
  assert.deepEqual([h.body, h.eyes, h.top], [{ from: 'padre', hidden: true }, { from: 'entrambi', hidden: false }, { from: 'nuova', hidden: false }]);
  // Nei figli veri le novità sono rare: circa tre su cento.
  let fresh = 0, all = 0;
  for (let i = 0; i < 6000 && all < 12000; i++) { const [x, y] = [newGenome(`x${i}`), newGenome(`y${i}`)]; if (!canCross(x, y)) continue; for (const v of Object.values(heritage(crossGenomes(x, y, i), x, y))) { all++; if (v.from === 'nuova') fresh++; } }
  assert.ok(fresh / all > 0.015 && fresh / all < 0.045, String(fresh / all));
});

test('disegno: ogni corpo regge le misure estreme e le guance restano dentro al contorno', () => {
  const g0 = newGenome('posa');
  for (let body = 0; body < NAMES.body.length; body++) for (const [height, width, faceY] of [[0, 1, 0], [1, 0, 1], [.5, .5, .5]]) for (const look of ['normale', 'bonsai', 'morbidone']) {
    const g = structuredClone(g0);
    g.genes.body = [body, body];
    g.nature.genes.cheeks = [9, 9]; // ad anello: si riconoscono nel disegno
    Object.assign(g.traits, { height, width, faceY, eyeGap: 1, eyeSize: 1 });
    const svg = drawGermoglio(g, { stage: 3, look, axes: ['casa', 'altitudine'] });
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    // Le guance stanno nel gruppo ritagliato dal contorno: non possono uscire.
    const clip = svg.indexOf('<g clip-path="url(#'), cheek = svg.indexOf('r="4.6" fill="none"'), eyes = svg.indexOf('class="occhio"');
    assert.ok(clip > 0 && clip < cheek && cheek < eyes, NAMES.body[body]);
  }
});

test('nell\'app ogni cosa vale per il giorno in cui succede, non per quello del seme', () => {
  const G = 864e5; let t = new Date(2026, 5, 10, 9).getTime();
  const h = new House({ version: 2, devices: { io: { id: 'io', name: 'T', kind: 'telefono', player: null, days: {} } }, players: {}, people: {}, creatures: {}, lastTick: t }, { now: () => t });
  const act = (a) => h.act(h.state.devices.io, { at: t, ...a }, null); // come app/casa.js, senza "past"
  const { id } = act({ k: 'seme', id: 'aaaaaaaaaa', nome: 'X', seme: 'x' });
  for (let g = 0; g < 3; g++) { t += G; h.tick(); assert.equal(act({ k: 'gioco', id, gioco: 'zen', punti: 5 }).left, 2); assert.equal(act({ k: 'cura', id, tipo: 'acqua' }).left, 1); assert.equal(h.past, null); assert.equal(h.get(id).touch.acqua.at, t); }
  assert.deepEqual(Object.values(h.get(id).days).map((d) => [d.games, d.acqua]), [[0, 0], [1, 1], [1, 1], [1, 1]]);
  const ore = () => Object.values(h.get(id).days).reduce((s, d) => s + d.gardenHours, 0), prima = ore(); act({ k: 'luogo', id, dove: 'con-me' }); assert.equal(ore(), prima, 'portarlo con sé non cancella le ore di prima');
});

test('trasloco: il giardino resta su un dispositivo solo, e nessuno si perde', () => {
  const h = new House({ version: 2, devices: { io: { id: 'io', name: 'Telefono', kind: 'telefono', player: 'p', days: {}, lastAction: 9 }, altro: { id: 'altro', name: 'PC', kind: 'pc', player: 'p', days: {} } }, players: { p: { id: 'p', nick: 'Anna' } }, people: {}, creatures: {}, lastTick: Date.now() });
  const d = h.state.devices, polso = h.wrist?.(d.io) ?? (d.polso = { id: 'polso', name: 'Orologio', kind: 'orologio', player: 'p', di: 'io', days: {} });
  const [a, b, c] = ['A', 'B', 'C'].map((name) => h.plant({ name })); h.move(a.id, 'con-me', d.io); h.move(b.id, 'con-me', d.altro); h.move(c.id, 'con-me', polso);
  for (let i = 0; i < 2; i++) {
    h.soloQui('io');
    assert.deepEqual(Object.keys(h.state.devices).sort(), ['io', polso.id].sort()); assert.equal(d.io.lastAction, undefined);
    assert.deepEqual([a, b, c].map((x) => h.get(x.id).place), ['io', 'giardino', polso.id]); assert.equal(h.snapshot().creatures.length, 3);
  }
  assert.throws(() => h.soloQui('nessuno'), /sconosciuto/);
});
