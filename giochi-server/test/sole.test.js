import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chiaro, momento, sole } from '../comune/sole.js';

const ROMA = { lat: 41.9, lon: 12.5 }, MIN = 60_000;
const vicino = (a, b, minuti, che) => assert.ok(Math.abs(a - b) <= minuti * MIN, `${che}: ${new Date(a).toISOString()} invece di ${new Date(b).toISOString()}`);

test('alba e tramonto tornano con gli almanacchi, a Roma, a Oslo e a Sydney', () => {
  const casi = [
    [ROMA, Date.UTC(2026, 5, 21, 10), Date.UTC(2026, 5, 21, 3, 35), Date.UTC(2026, 5, 21, 18, 49)],
    [ROMA, Date.UTC(2026, 11, 21, 10), Date.UTC(2026, 11, 21, 6, 34), Date.UTC(2026, 11, 21, 15, 42)],
    [ROMA, Date.UTC(2026, 2, 20, 10), Date.UTC(2026, 2, 20, 5, 14), Date.UTC(2026, 2, 20, 17, 23)],
    [{ lat: 59.9, lon: 10.75 }, Date.UTC(2026, 5, 21, 10), Date.UTC(2026, 5, 21, 1, 54), Date.UTC(2026, 5, 21, 20, 44)],
  ];
  for (const [dove, at, su, giu] of casi) { const s = sole(at, dove); vicino(s.sorge, su, 5, 'alba'); vicino(s.tramonta, giu, 5, 'tramonto'); }
  const s = sole(Date.UTC(2026, 11, 21, 2), { lat: -33.87, lon: 151.2 }); assert.ok((s.tramonta - s.sorge) / 3600_000 > 14, 'a Sydney a dicembre è estate');
});

test('le ore del giardino si susseguono in ordine, ogni giorno dell\'anno', () => {
  for (let g = 0; g < 365; g += 5) {
    const inizio = new Date(2026, 0, 1 + g).getTime(), viste = [];
    for (let m = 0; m < 1440; m += 10) { const at = inizio + m * MIN, ora = momento(at); if (viste.at(-1) !== ora) viste.push(ora); if (ora === 'giorno') assert.ok(chiaro(at)); if (ora === 'notte') assert.ok(!chiaro(at)); }
    assert.deepEqual(viste.filter((x, i) => i || x !== 'notte').join(), 'alba,giorno,sera,notte', new Date(inizio).toDateString());
  }
});

test('dove il sole non sorge o non tramonta mai non si rompe niente', () => {
  const nord = { lat: 78, lon: 15 };
  assert.equal(momento(Date.UTC(2026, 11, 21, 3), nord), 'notte'); assert.ok(chiaro(Date.UTC(2026, 5, 21, 12), nord));
  assert.equal(typeof momento(new Date(2026, 5, 1), { lat: NaN, lon: 3 }), 'string');
});
