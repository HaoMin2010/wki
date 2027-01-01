import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { zetGeo, geo } from '../site/js/geo.js';
import { reken, bezocht, plaatsenVan, provinciesVan, dagenSinds } from '../site/js/reken.js';

let nr = 0;
const munt = (reeks, ...plekken) => ({ reeks, vondsten: plekken.map((plek, i) => ({ nr: ++nr, plek, dag: '2027-01-01', start: !i })) });
const d = (a, b) => { const p = geo.gebieden.get(a), q = geo.gebieden.get(b); return Math.hypot(p.x - q.x, p.y - q.y); };
const bijna = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`);

before(async () => {
  globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} }; // bestaat alleen in de browser
  zetGeo(JSON.parse(await readFile(new URL('../kaart/nl.json', import.meta.url), 'utf8')));
});
test('alleen een start: geen vinder, geen kilometers', () => { const r = reken(munt(1, '3262')); assert.deepEqual([r.vinders, r.gereisd, r.verst, r.sprong], [0, 0, 0, 0]); });
test('afstand is hemelsbreed: Utrecht naar Amsterdam is ongeveer 35 km', () => { assert.ok(d('3511', '1012') > 33000 && d('3511', '1012') < 37000); });
test('heen en weer reizen telt voor gereisd, niet voor de strijd', () => {
  const r = reken(munt(1, '3511', '1012', '3511', '1012', '3511')), s = d('3511', '1012');
  bijna(r.gereisd, 4 * s); bijna(r.verst, s); bijna(r.sprong, s); assert.equal(r.vinders, 4);
});
test('buitenland ertussen: wel vinder, sprong telt niet, verste punt wel', () => {
  const r = reken(munt(1, '3511', '1012', 'DE', '9711', '9401'));
  bijna(r.gereisd, d('3511', '1012') + d('9711', '9401')); bijna(r.verst, d('3511', '9711')); assert.equal(r.vinders, 4);
  assert.ok(r.sprong < d('1012', '9711'));
});
test('kleur is die van het laatste bezoek, over de munten heen', () => {
  const a = munt(1, '3262', '3511'), b = munt(2, '3262', '3511'), c = munt(1, '1012', '3262'), q = bezocht([c, b, a]);
  assert.equal(q.get('3511').reeks, 2); assert.equal(q.get('3262').reeks, 1); assert.equal(q.get('3511').munten.size, 2);
  assert.deepEqual([q.size, plaatsenVan(q), provinciesVan(q)], [3, 3, 3]);
  assert.equal(plaatsenVan(bezocht([munt(1, '3511', '3512')])), 1);
});
test('langste stilte in hele dagen', () => { assert.equal(dagenSinds('2026-12-02', new Date(2027, 0, 1, 23, 59)), 30); assert.equal(dagenSinds('2027-01-01', new Date(2027, 0, 1, 0, 1)), 0); });
test('1623 en 4196 hebben een vlak', () => { for (const p of ['1623', '4196']) assert.ok(geo.gebieden.get(p).vl.length && geo.gebieden.get(p).pad); });
