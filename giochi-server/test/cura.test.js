// La cura completa: orto, stagno, nido, serra, mercatino e rugiada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { House } from '../comune/house.js';
import { emptyState } from '../src/store.js';
import * as C from '../comune/cura.js';
import { GAMES } from '../comune/games.js';
import { MOODS } from '../comune/mood.js';
import { say } from '../comune/voice.js';

const ORA = 3600_000, inizio = new Date(2026, 5, 10, 9).getTime();
function mondo(state = emptyState()) {
  let t = inizio; const h = new House(state, { now: () => t }); h.state.devices.d ??= { id: 'd', name: 'Telefono', kind: 'telefono', player: null, days: {} };
  return { h, passa: (ore) => { t += ore * ORA; h.tick(); }, ora: () => t, d: h.state.devices.d, vista: (id) => h.view(h.get(id)) };
}

test('orto: si semina, si annaffia, si raccoglie quando è ora e si mangia', () => {
  const { h, passa, vista } = mondo(), c = h.plant({ name: 'Pina', seed: 'orto' });
  h.tend({ k: 'semina', posto: 0, seme: 'carota' }); assert.equal(h.state.cura.semi.carota, 2);
  assert.throws(() => h.tend({ k: 'semina', posto: 0, seme: 'carota' }), /già una pianta/); assert.throws(() => h.tend({ k: 'semina', posto: 9, seme: 'carota' })); assert.throws(() => h.tend({ k: 'semina', posto: 1, seme: 'zucca' }), /lumaca/); assert.throws(() => h.tend({ k: 'semina', posto: 1, seme: 'constructor' }));
  assert.throws(() => h.tend({ k: 'raccogli', posto: 0 }), /matura/);
  h.tend({ k: 'irriga', posto: 0 }); assert.throws(() => h.tend({ k: 'irriga', posto: 0 }), /già bevuto/);
  passa(1.4); assert.throws(() => h.tend({ k: 'raccogli', posto: 0 }), /matura/); passa(0.2);
  assert.deepEqual(h.tend({ k: 'raccogli', posto: 0 }), { cibo: 'carota', frutti: 3 }); assert.equal(h.state.cura.orto[0], null); assert.equal(h.state.cura.dispensa.carota, 5);
  const prima = vista(c.id).bisogni.linfa; const r = h.tend({ k: 'cibo', id: c.id, cibo: 'carota' }); assert.ok(r.creature.bisogni.linfa > prima); assert.equal(h.state.cura.dispensa.carota, 4); assert.deepEqual(Object.keys(r.creature.assaggi), ['carota']);
  h.state.creatures[c.id].bisogni.linfa = 99; assert.throws(() => h.tend({ k: 'cibo', id: c.id, cibo: 'carota' }), /a posto/); assert.equal(h.state.cura.dispensa.carota, 4, 'chi è sazio non consuma');
});
test('gusti a tavola: uno adorato e uno no, sempre gli stessi', () => {
  const { h } = mondo(), c = h.plant({ name: 'Pina', seed: 'gusti' }), { piace, no } = C.gustiCibo(c.genome); assert.notEqual(piace, no); assert.deepEqual(C.gustiCibo(c.genome), { piace, no });
  Object.assign(h.state.cura.dispensa, { [piace]: 1, [no]: 1 }); c.bisogni = { ...C.pieni(inizio), linfa: 20, allegria: 40 };
  const buono = h.tend({ k: 'cibo', id: c.id, cibo: piace }), su = buono.creature.bisogni.allegria; assert.equal(buono.gusto, 1); assert.ok(su >= 48); c.bisogni.linfa = 20;
  const cattivo = h.tend({ k: 'cibo', id: c.id, cibo: no }); assert.equal(cattivo.gusto, -1); assert.ok(cattivo.creature.bisogni.allegria < su); assert.deepEqual(cattivo.creature.assaggi, { [piace]: 1, [no]: -1 });
});
test('bisogni: calano piano, non finiscono mai, e la crescita non cambia', () => {
  const a = mondo(), b = mondo(), x = a.h.plant({ name: 'Curata', seed: 'uguale' }), y = b.h.plant({ name: 'Trascurata', seed: 'uguale' });
  for (let g = 0; g < 10; g++) { a.passa(24); b.passa(24); a.h.tend({ k: 'bagno', id: x.id }); }
  const v = b.vista(y.id); for (const k of C.BISOGNI) assert.ok(v.bisogni[k] >= 10 && v.bisogni[k] <= 100, `${k} ${v.bisogni[k]}`); assert.equal(v.bisogni.linfa, 10);
  assert.equal(a.vista(x.id).points, v.points, 'trascurare non rallenta e non toglie niente'); assert.equal(v.stage, a.vista(x.id).stage); assert.ok(Object.hasOwn(MOODS, v.mood));
});
test('nido: si dorme, il riposo sale, ci si sveglia da soli', () => {
  const { h, passa, vista } = mondo(), c = h.plant({ name: 'Pina', seed: 'nido' }); passa(6);
  const stanca = vista(c.id).bisogni.riposo; h.tend({ k: 'nanna', id: c.id, si: true }); assert.equal(vista(c.id).dorme, true); passa(1); assert.ok(vista(c.id).bisogni.riposo > stanca + 10);
  assert.throws(() => h.tend({ k: 'bagno', id: c.id }), /dormendo/); h.tend({ k: 'nanna', id: c.id, si: false }); assert.equal(vista(c.id).dorme, false);
  h.tend({ k: 'nanna', id: c.id, si: true }); passa(5); assert.equal(vista(c.id).dorme, false, 'di giorno, riposata, si alza da sola'); assert.ok(vista(c.id).bisogni.riposo > 80);
  h.get(c.id).bisogni.riposo = 40; h.tend({ k: 'nanna', id: c.id, si: true }); h.play(c.id, 'talpe', 84); assert.equal(vista(c.id).dorme, false, 'per giocare ci si alza');
});
test('rugiada: si vince giocando, si spende alla serra e al mercatino, mai sotto zero', () => {
  const { h, vista } = mondo(), c = h.plant({ name: 'Pina', seed: 'soldi' }), { cura } = h.state; assert.equal(cura.rugiada, 15);
  for (const g of GAMES) { assert.equal(C.gocce(g.key, 0), 0); for (const n of [1, 5, 50, 5000, 100000]) assert.ok(C.gocce(g.key, n) >= 3 && C.gocce(g.key, n) <= 30); }
  assert.equal(h.play(c.id, 'talpe', 84).rugiada, 12); assert.equal(cura.rugiada, 27);
  h.tend({ k: 'compra', cosa: 'carota', quanti: 2 }); assert.deepEqual([cura.rugiada, cura.semi.carota], [19, 5]); c.bisogni.riposo = 30; h.tend({ k: 'tisana', id: c.id, tisana: 'menta' }); assert.deepEqual([cura.rugiada, vista(c.id).bisogni.riposo], [5, 75]);
  assert.throws(() => h.tend({ k: 'tisana', id: c.id, tisana: 'dorata' }), /28 gocce/); assert.equal(cura.rugiada, 5); assert.throws(() => h.tend({ k: 'arredo', cosa: 'funghi', si: true }), /tuo/);
  cura.rugiada = 20; h.tend({ k: 'compra', cosa: 'funghi' }); assert.deepEqual([cura.rugiada, cura.arredi], [0, { funghi: true }]); assert.throws(() => h.tend({ k: 'compra', cosa: 'funghi' }), /già tuo/); h.tend({ k: 'arredo', cosa: 'funghi', si: false }); assert.equal(cura.arredi.funghi, false);
});
test('Merenda sfama davvero, gli altri giochi no', () => {
  const { h, vista } = mondo(), c = h.plant({ name: 'Pina', seed: 'fame' }), linfa = () => vista(c.id).bisogni.linfa, metti = (n) => { c.bisogni.linfa = n; };
  metti(20); assert.equal(h.play(c.id, 'talpe', 84).pasto, undefined); assert.equal(Math.round(linfa()), 20);
  metti(20); assert.equal(h.play(c.id, 'merenda', 30).pasto, 14); assert.equal(Math.round(linfa()), 34);
  metti(20); assert.equal(h.play(c.id, 'merenda', 5000).pasto, 45); metti(95); assert.equal(h.play(c.id, 'merenda', 60).pasto, 5); assert.equal(Math.round(linfa()), 100); assert.equal(h.play(c.id, 'merenda', 60).pasto, 0);
  assert.equal(C.pasto('merenda', 0), 0);
});
test('gli oggetti si spostano: solo i propri, dentro il giardino, e il posto resta salvato', () => {
  const { h } = mondo(), { cura } = h.state, sposta = (cosa, x, y) => h.tend({ k: 'sposta', cosa, x, y });
  assert.throws(() => sposta('panchina', 0.5, 0.5), /tuo/); assert.throws(() => sposta('__proto__', 0.5, 0.5)); cura.arredi.panchina = true; cura.arredi.mongolfiera = true;
  const casa = C.dovArredo(cura, 'panchina'); assert.deepEqual(casa, [C.ARREDI.panchina.x, C.ARREDI.panchina.y]);
  sposta('panchina', 0.12345, 0.9); assert.deepEqual(C.dovArredo(h.curaView(), 'panchina'), [0.123, 0.9]);
  sposta('panchina', 7, -3); assert.deepEqual(cura.posti.panchina, [1, 0]); sposta('mongolfiera', 0.2, 0.8); assert.deepEqual(cura.posti.mongolfiera, [0.2, -0.9], 'in cielo resta in cielo');
  assert.deepEqual(mondo(JSON.parse(JSON.stringify(h.state))).h.state.cura.posti, { panchina: [1, 0], mongolfiera: [0.2, -0.9] });
  sposta('panchina', 'x', null); assert.deepEqual(C.dovArredo(cura, 'panchina'), casa); sposta('mongolfiera'); assert.equal('posti' in cura, false);
  const s = emptyState(); s.cura = { arredi: { arco: true }, posti: { arco: ['a', 2], altro: [1, 1], funghi: [0.5, 9], panchina: 3 } }; assert.deepEqual(mondo(s).h.state.cura.posti, { funghi: [0.5, 1] });
});
test('ritorno a casa: la cura fatta fuori vale con la sua ora e una volta sola', () => {
  const tel = mondo(), casa = mondo(), azioni = []; let n = 0;
  const fai = (a) => { const z = { ...a, at: tel.ora(), n: ++n }; tel.h.act(tel.d, z, null); tel.h.past = null; azioni.push(z); };
  fai({ k: 'seme', id: '0123456789', seme: 'viaggio', nome: 'Pina' }); fai({ k: 'semina', posto: 2, seme: 'ravanello' }); tel.passa(1); fai({ k: 'raccogli', posto: 2 }); fai({ k: 'cibo', id: '0123456789', cibo: 'ravanello' }); fai({ k: 'gioco', id: '0123456789', gioco: 'talpe', punti: 84 }); tel.passa(2); casa.passa(3);
  assert.deepEqual(casa.h.replay(casa.d, azioni), []); assert.deepEqual(casa.h.replay(casa.d, azioni), []); assert.deepEqual(casa.h.curaView(), tel.h.curaView()); assert.deepEqual(casa.vista('0123456789').bisogni, tel.vista('0123456789').bisogni);
});
test('un file toccato a mano non rompe niente', () => {
  const s = emptyState(); s.cura = { rugiada: -5, semi: { carota: '<b>', __proto__: 1, zucca: 1e12 }, dispensa: null, orto: [{ seme: 'x', at: 1 }, { seme: 'mais', at: 'ieri' }, { seme: 'mais', at: 5 }], arredi: { funghi: 'si', altro: true, arco: true } };
  const { h } = mondo(s); assert.deepEqual(h.state.cura, { rugiada: 0, semi: { zucca: 9999 }, dispensa: {}, orto: [null, null, { seme: 'mais', at: 5 }, null, null, null], arredi: { arco: true } });
  const c = h.plant({ name: 'Pina' }); c.bisogni = { at: 'x' }; const again = mondo(h.state); again.h.tick(); assert.ok(C.sani(again.h.get(c.id).bisogni) || again.vista(c.id).bisogni.linfa === 75);
});
test('ogni gesto ha le sue parole', () => {
  const { h } = mondo(), c = h.plant({ name: 'Pina', seed: 'parole' }); for (const e of ['pasto', 'adorato', 'boccaccia', 'bagno', 'nanna', 'sveglia', 'tisana']) assert.ok(!/\{o\}|undefined/.test(say(h.view(c), e)));
});
