import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { celle, chiuso, medaglia, misure, pulisci, statuina, tavolozza, tremf, volume } from '../comune/statuina.js';

/** Un omino finto: corpo verde, due occhi scuri, una pancia gialla, due gambe; con i bordi sfumati come li fa un browser. */
function omino(w = 360, h = 480) {
  const rgba = new Uint8ClampedArray(w * h * 4), put = (x, y, c, a = 255) => rgba.set([...c, a], (y * w + x) * 4), disc = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(disc(x, y, 180, 200, 150), Math.max(Math.abs(x - 130) - 24, Math.abs(y - 390) - 70), Math.max(Math.abs(x - 230) - 24, Math.abs(y - 390) - 70));
    if (d < 1) put(x, y, disc(x, y, 120, 160, 22) < 0 || disc(x, y, 240, 160, 22) < 0 ? [24, 40, 30] : disc(x, y, 180, 260, 50) < 0 ? [255, 209, 102] : [130, 220, 170], d < 0 ? 255 : 120);
  }
  return { rgba, w, h };
}
const { rgba, w, h } = omino(), colors = tavolozza(rgba, 3), griglia = () => pulisci(celle(rgba, w, h, 3, colors, 40));

test('stampa: tre colori veri, e gli occhi scuri non si perdono', () => {
  assert.equal(colors.length, 3); for (const want of [[130, 220, 170], [255, 209, 102], [24, 40, 30]]) assert.ok(colors.some((c) => Math.hypot(...c.map((v, i) => v - want[i])) < 12), want.join());
  assert.ok(tavolozza(rgba, 2).some((c) => c[0] < 60), 'anche con due filamenti');
});
test('stampa: la medaglia è fatta di solidi chiusi, alta 2,6 mm, con l\'anello bucato', () => {
  const parts = medaglia(griglia(), colors, { mm: 0.25 }), plain = medaglia(griglia(), colors, { mm: 0.25, anello: false });
  assert.equal(parts.length, 4); for (const p of parts) { assert.ok(chiuso(p), p.nome); assert.ok(volume(p) > 0, p.nome); }
  assert.ok(Math.abs(misure(parts).lati[2] - 2.6) < 1e-6); assert.ok(misure(parts).lati[1] > misure(plain).lati[1] + 5, 'l\'anello sporge');
});
test('stampa: la statuina in due metà combacia, con i fori e il piedistallo', () => {
  for (const unico of [true, false]) {
    const r = statuina(griglia(), griglia(), colors, { mm: 0.25, unico }), all = [...r.davanti, ...r.dietro, ...r.piedistallo];
    assert.equal(r.perni, 2); assert.equal(r.davanti.length, unico ? 1 : 3); for (const p of all) { assert.ok(chiuso(p), p.nome); assert.ok(volume(p) > 0, p.nome); }
    const [a, b] = [misure(r.davanti).lati, misure(r.dietro).lati]; assert.ok(Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01); assert.ok(a[2] > 8, 'è gonfia davvero'); assert.equal(misure(r.davanti).lo[2], 0, 'il retro è piatto');
  }
});
test('stampa: il file 3MF si apre e dice i colori', async () => {
  const file = Buffer.from(await tremf('Prova <1>', [{ nome: 'Uno', parti: medaglia(griglia(), colors, {}) }])), names = []; let i = 0, model = '';
  while (file.readUInt32LE(i) === 0x04034B50) { const size = file.readUInt32LE(i + 18), n = file.readUInt16LE(i + 26), name = file.toString('utf8', i + 30, i + 30 + n); names.push(name); if (name.endsWith('.model')) model = inflateRawSync(file.subarray(i + 30 + n, i + 30 + n + size)).toString(); i += 30 + n + size; }
  assert.deepEqual(names, ['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model']); assert.match(model, /unit="millimeter"/); assert.match(model, /Prova &#60;1&#62;/);
  assert.equal(model.match(/<component /g).length, 4); assert.equal(model.match(/<base name=/g).length, 3); assert.ok(!/NaN|undefined/.test(model));
});
