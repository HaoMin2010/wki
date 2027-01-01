// Maakt de bestanden waarmee de telefoon zelf bepaalt waar een munt is (alleen nodig na scannen):
//   kaart/plek.json    nauwkeurige postcodevlakken + de landsgrens van Nederland (Rijksdriehoek)
//   kaart/landen.json  grenzen van alle landen, grover (lengte- en breedtegraad)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { topology } from 'topojson-server';
import { presimplify, simplify } from 'topojson-simplify';
import { quantize, feature } from 'topojson-client';

const hier = path.dirname(fileURLToPath(import.meta.url)), bron = path.join(hier, 'bron');
await mkdir(bron, { recursive: true });
async function bewaard(naam, url) {
  const f = path.join(bron, naam);
  if (!existsSync(f)) {
    const r = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    await writeFile(f, Buffer.from(await r.arrayBuffer()));
  }
  return JSON.parse(await readFile(f, 'utf8'));
}
const [landgebied, wereld, belgie] = await Promise.all([
  bewaard('landgebied.json', 'https://service.pdok.nl/kadaster/bestuurlijkegebieden/wfs/v1_0?service=WFS&version=2.0.0&request=GetFeature&typeNames=bestuurlijkegebieden:Landgebied&outputFormat=application/json&srsName=EPSG:28992'),
  bewaard('landen.json', 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson'),
  bewaard('belgie.json', 'https://www.geoboundaries.org/data/snapshots/64c2d8ecd0fe8481558ab931dbeeb8a5f74353ee79406e3b10576d22fb4e03ed/gbOpen/BEL/ADM0/geoBoundaries-BEL-ADM0.geojson'),
]);

const meld = (naam, t) => console.log(naam, Math.round(t.length / 1024), 'kB, gezipt', Math.round(gzipSync(t).length / 1024), 'kB');

// Nederland: details kleiner dan ongeveer 400 m2 vervallen, dus de randen kloppen op een paar meter.
const pc4 = JSON.parse(gunzipSync(await readFile(path.join(hier, 'pc4.geojson.gz'))));
for (const f of pc4.features) f.properties = { p: f.properties.p };
const nl = { type: 'FeatureCollection', features: landgebied.features.map(f => ({ type: 'Feature', properties: {}, geometry: f.geometry })) };
const fijn = simplify(presimplify(topology({ pc4, nl })), 400);
const t1 = JSON.stringify(quantize(fijn, { scale: [2, 2], translate: [0, 0] }));
await writeFile(path.join(hier, 'plek.json'), t1); meld('plek.json', t1);

// Landen: twee-lettercodes zoals in ISO 3166. Gebieden zonder eigen code horen hier bij een land.
const vast = { 'N. Cyprus': 'CY', Somaliland: 'SO', Kosovo: 'XK', 'Dhekelia': 'GB', 'Akrotiri': 'GB' };
const landen = wereld.features.map(f => {
  const q = f.properties, c = /^[A-Z]{2}$/.test(q.ISO_A2_EH) ? q.ISO_A2_EH : vast[q.NAME];
  return c && { type: 'Feature', properties: { c }, geometry: f.geometry };
}).filter(Boolean);
const wt = presimplify(topology({ landen: { type: 'FeatureCollection', features: landen } }));
for (const g of wt.objects.landen.geometries) { // ministaatjes houden hun hele vorm
  const nrs = new Set(); JSON.stringify(g.arcs, (k, v) => (typeof v === 'number' && nrs.add(v < 0 ? ~v : v), v));
  const d = [Infinity, Infinity, -Infinity, -Infinity];
  for (const n of nrs) for (const [x, y] of wt.arcs[n]) { d[0] = Math.min(d[0], x); d[1] = Math.min(d[1], y); d[2] = Math.max(d[2], x); d[3] = Math.max(d[3], y); }
  if ((d[2] - d[0]) * (d[3] - d[1]) < .1) for (const n of nrs) for (const q of wt.arcs[n]) q[2] = Infinity;
}
const grof = simplify(wt, .00015);
// Het wereldbestand zit bij Aken en Kelmis kilometers naast de grens. Belgie komt daarom uit een nauwkeurige bron
// en staat apart, zodat plek.js daar eerst kijkt. Daarmee klopt ook de grens met Duitsland.
const be = simplify(presimplify(topology({ be: belgie })), 2e-7);
await writeFile(path.join(hier, 'belgie.json'), JSON.stringify(quantize(be, 1e5))); meld('belgie.json', JSON.stringify(quantize(be, 1e5)));
const t2 = JSON.stringify(quantize(grof, 1e6));
await writeFile(path.join(hier, 'landen.json'), t2); meld('landen.json', t2);
const codes = [...new Set(landen.map(l => l.properties.c))].sort();
await writeFile(path.join(hier, 'landcodes.json'), JSON.stringify(codes));
console.log('landen', codes.length, 'zonder code:', wereld.features.filter(f => !/^[A-Z]{2}$/.test(f.properties.ISO_A2_EH) && !vast[f.properties.NAME]).map(f => f.properties.NAME).join(', '));
console.log('leeg vlak:', feature(JSON.parse(t1), JSON.parse(t1).objects.pc4).features.filter(f => !f.geometry?.coordinates?.length).length);
