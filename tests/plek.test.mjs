import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { maakZoeker, naarRD } from '../site/js/plek.js';

const geladen = [];
const zoek = maakZoeker(async n => { geladen.push(n); return JSON.parse(await readFile(new URL('../kaart/' + n, import.meta.url), 'utf8')); });
const op = (lat, lon, nauw = 15) => zoek({ lat, lon, nauw });

test('omrekening naar Rijksdriehoek klopt (Onze Lieve Vrouwetoren en Westertoren)', () => {
  const [x, y] = naarRD(52.1551744, 5.38720621); assert.ok(Math.hypot(x - 155000, y - 463000) < 1);
  const [a, b] = naarRD(52.37453253, 4.88352559); assert.ok(Math.hypot(a - 120700.723, b - 487525.501) < 2, `${a} ${b}`);
});
test('in de stad', async () => {
  assert.deepEqual(await op(52.0907, 5.1214), { postcode: '3512' }); // Domtoren
  assert.deepEqual(await op(52.3731, 4.8926), { postcode: '1012' }); // Dam
  assert.deepEqual(await op(51.9249, 4.4690), { postcode: '3013' }); // Rotterdam Centraal
  assert.ok(!geladen.includes('landen.json'), 'landenbestand is in Nederland niet nodig');
});
test('Waddeneilanden', async () => {
  assert.deepEqual(await op(53.0547, 4.7977), { postcode: '1791' }); // Den Burg
  assert.deepEqual(await op(53.4794, 6.1617), { postcode: '9166' }); // Schiermonnikoog
  assert.deepEqual(await op(53.2960, 5.0720), { postcode: '8899' }); // Oost-Vlieland
});
test('op water: dichtbij de kant wel, midden op het water niet', async () => {
  const maas = await op(51.9090, 4.4880); assert.match(maas.postcode, /^30/);
  assert.deepEqual(await op(52.75, 5.35), { fout: 'water' }); // midden op het IJsselmeer
  assert.deepEqual(await op(54.5, 4.0), { fout: 'water' }); // Noordzee
});
test('vlak bij de grens', async () => {
  assert.deepEqual(await op(50.7547, 6.0207), { postcode: '6291' }); // net onder het Drielandenpunt, Nederlandse kant
  assert.deepEqual(await op(50.7440, 6.0050), { land: 'BE' }); // Gemmenich
  assert.deepEqual(await op(50.7170, 6.0120), { land: 'BE' }); // Kelmis
  assert.deepEqual(await op(50.7760, 6.0840), { land: 'DE' }); // Aken
  assert.deepEqual(await op(51.3200, 4.9400), { land: 'BE' }); // Turnhout
  assert.deepEqual(await op(50.8690, 6.0950), { land: 'DE' }); // Herzogenrath
  assert.deepEqual(await op(51.4400, 4.9280), { postcode: '5111' }); // Baarle-Nassau
  assert.deepEqual(await op(51.4460, 4.9260), { land: 'BE' }); // Baarle-Hertog, paar honderd meter verder
});
test('buitenland', async () => {
  for (const [lat, lon, c] of [[50.9413, 6.9583, 'DE'], [51.2194, 4.4025, 'BE'], [48.8584, 2.2945, 'FR'], [41.3874, 2.1686, 'ES'], [51.5007, -.1246, 'GB'], [49.6116, 6.1319, 'LU'], [45.4375, 12.3358, 'IT'], [12.1500, -68.2700, 'BQ'], [12.11, -68.93, 'CW'], [59.9139, 10.7522, 'NO'], [41.9033, 12.4534, 'VA'], [42.6629, 21.1655, 'XK']])
    assert.deepEqual(await op(lat, lon), { land: c });
});
test('onnauwkeurige gps', async () => {
  assert.deepEqual(await op(52.0907, 5.1214, 900), { fout: 'onnauwkeurig' });
  assert.deepEqual(await op(50.9413, 6.9583, 2000), { land: 'DE' });
  assert.deepEqual(await op(48.85, 2.29, 20000), { fout: 'onnauwkeurig' });
  assert.deepEqual(await op(52.0907, 5.1214, NaN), { fout: 'onnauwkeurig' });
});
test('elk middelpunt van alle 4071 postcodes komt op zichzelf uit', async () => {
  const t = JSON.parse(await readFile(new URL('../kaart/nl.json', import.meta.url), 'utf8')), fout = [];
  // RD terug naar graden met een paar stappen Newton
  for (const { properties: q } of t.objects.pc4.geometries) {
    let lat = 52.155, lon = 5.387;
    for (let i = 0; i < 6; i++) { const [x, y] = naarRD(lat, lon); lat += (q.y - y) / 111250; lon += (q.x - x) / (111320 * Math.cos(lat * Math.PI / 180)); }
    const r = await op(lat, lon); if (q.p === '5111') assert.deepEqual(r, { land: 'BE' }); // dit punt ligt in een Belgische enclave van Baarle-Hertog
    else if (r.postcode !== q.p) fout.push([q.p, r]);
  }
  assert.deepEqual(fout, []);
});
