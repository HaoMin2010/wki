// Maakt van de PDOK-bronnen twee bestanden:
//   kaart/pc4.geojson.gz  onvereenvoudigd (op 1 meter afgerond)
//   kaart/nl.json         vereenvoudigde TopoJSON voor de website
// Coordinaten: Rijksdriehoek (EPSG:28992), meters.
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { topology } from 'topojson-server';
import { presimplify, simplify, planarRingArea } from 'topojson-simplify';
import { feature } from 'topojson-client';

const hier = path.dirname(fileURLToPath(import.meta.url));
const lees = async n => JSON.parse(await readFile(path.join(hier, 'bron', n + '.json'), 'utf8')).features;
const SNEL = process.argv.includes('--snel'); // hergebruikt pc4.geojson.gz, slaat plaats en provincie bepalen over
const MIN_OPPERVLAK = Number(process.argv.find(a => /^\d+$/.test(a)) || 60000); // m2: detail kleiner dan dit vervalt

const vlakken = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
const ringOpp = r => Math.abs(planarRingArea(r));
const opp = g => vlakken(g).reduce((s, v) => s + ringOpp(v[0]) - v.slice(1).reduce((t, r) => t + ringOpp(r), 0), 0);

function doos(g) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const v of vlakken(g)) for (const [x, y] of v[0]) {
    if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y;
  }
  return [a, b, c, d];
}
function inVlak(x, y, v) {
  let binnen = false;
  for (const r of v) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) binnen = !binnen;
  }
  return binnen;
}
function randAfstand(x, y, v) {
  let m = Infinity;
  for (const r of v) for (let i = 1; i < r.length; i++) {
    const [ax, ay] = r[i - 1], dx = r[i][0] - ax, dy = r[i][1] - ay, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
    m = Math.min(m, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return m;
}
const maakZoeker = lijst => {
  const l = lijst.map(f => ({ f, d: doos(f.geometry) }));
  return (x, y) => l.find(({ f, d }) => x >= d[0] && x <= d[2] && y >= d[1] && y <= d[3] &&
    vlakken(f.geometry).some(v => inVlak(x, y, v)))?.f;
};
function dichtstbij(x, y, lijst) {
  let beste, m = Infinity;
  for (const f of lijst) for (const v of vlakken(f.geometry)) {
    const a = randAfstand(x, y, v);
    if (a < m) { m = a; beste = f; }
  }
  return beste;
}

const geenProvincie = [];
async function bewerk() {
const [pc4, woonplaatsen, provincies] = await Promise.all([lees('pc4'), lees('woonplaats'), lees('provincie')]);
const plaatsBij = maakZoeker(woonplaatsen), provincieBij = maakZoeker(provincies);

const features = pc4.map(f => {
  const g = f.geometry;
  const grootste = vlakken(g).reduce((a, b) => ringOpp(b[0]) > ringOpp(a[0]) ? b : a);
  const [a, b, c, d] = doos({ type: 'Polygon', coordinates: grootste });
  // Raster van punten: het punt het verst van de rand wordt x,y; de meeste stemmen bepalen de plaats.
  let punt = null, verst = -1;
  const stemmen = new Map();
  for (let n = 14; !punt && n <= 224; n *= 2) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = a + (i + .5) * (c - a) / n, y = b + (j + .5) * (d - b) / n;
    if (!inVlak(x, y, grootste)) continue;
    const r = randAfstand(x, y, grootste);
    if (r > verst) { verst = r; punt = [Math.round(x), Math.round(y)]; }
    const naam = plaatsBij(x, y)?.properties.woonplaats;
    if (naam) stemmen.set(naam, (stemmen.get(naam) || 0) + 1);
  }
  if (!punt) throw new Error('geen punt in ' + JSON.stringify(f.properties).slice(0, 80));
  const officieel = [...stemmen].sort((p, q) => q[1] - p[1])[0]?.[0] ?? dichtstbij(...punt, woonplaatsen).properties.woonplaats;
  const plaats = officieel === "'s-Gravenhage" ? 'Den Haag' : officieel; // gangbare naam
  let prov = provincieBij(...punt);
  if (!prov) { prov = dichtstbij(...punt, provincies); geenProvincie.push(f.properties.postcode); }
  const inw = Number(f.properties.aantalInwoners ?? f.properties.aantal_inwoners);
  return {
    type: 'Feature',
    properties: {
      p: String(f.properties.postcode), l: plaats, v: prov.properties.statnaam,
      x: punt[0], y: punt[1], i: inw > 0 ? inw : 0,
    },
    geometry: { type: g.type, coordinates: JSON.parse(JSON.stringify(g.coordinates), (k, v) => typeof v === 'number' ? Math.round(v) : v) },
  };
}).sort((a, b) => a.properties.p < b.properties.p ? -1 : 1);

return features;
}
const features = SNEL
  ? JSON.parse(gunzipSync(await readFile(path.join(hier, 'pc4.geojson.gz')))).features
  : await bewerk();

// Fout in de bron: bij 5121 staat een buitenrand die kleiner is dan zijn eigen gat, waardoor het 5122 overlapt.
for (const f of features) {
  const schoon = vlakken(f.geometry).map(v => [v[0], ...v.slice(1).filter(r => ringOpp(r) < ringOpp(v[0]))]);
  f.geometry = { type: 'MultiPolygon', coordinates: schoon };
}
await writeFile(path.join(hier, 'pc4.geojson.gz'), gzipSync(JSON.stringify({ type: 'FeatureCollection', features }), { level: 9 }));

// Vereenvoudigen. Gebieden die daarbij hun vlak zouden verliezen houden hun volledige vorm.
const topo = presimplify(topology({ pc4: { type: 'FeatureCollection', features } }));
const ids = g => { const s = new Set(); JSON.stringify(g.arcs, (k, v) => (typeof v === 'number' && s.add(v < 0 ? ~v : v), v)); return s; };
const beschermd = new Set();
let klein;
for (let ronde = 0; ronde < 10; ronde++) {
  klein = simplify(topo, MIN_OPPERVLAK);
  const kapot = klein.objects.pc4.geometries.filter((g, i) => {
    const o = opp(feature(klein, g).geometry), echt = opp(features[i].geometry);
    return !(o > echt * .5 && o > 0);
  });
  if (!kapot.length) break;
  for (const g of kapot) {
    beschermd.add(g.properties.p);
    for (const id of ids(g)) for (const q of topo.arcs[id]) q[2] = Infinity;
  }
}
// Losse snippers (kleine eilandjes) die tot niets zijn vereenvoudigd weghalen.
for (const g of klein.objects.pc4.geometries) if (g.type === 'MultiPolygon') {
  const over = g.arcs.filter(v => ringOpp(feature(klein, { type: 'Polygon', arcs: v }).geometry.coordinates[0]) > 0);
  if (over.length) g.arcs = over;
}
// Ook kleine losse ringen weg, behalve als een ander gebied die rand deelt.
const deelt = new Map();
for (const g of klein.objects.pc4.geometries) for (const id of ids(g)) deelt.set(id, (deelt.get(id) || 0) + 1);
for (const g of klein.objects.pc4.geometries) {
  const mini = r => r.every(a => deelt.get(a < 0 ? ~a : a) === 1) && ringOpp(feature(klein, { type: 'Polygon', arcs: [r] }).geometry.coordinates[0]) < 40000;
  if (g.type === 'Polygon') g.arcs = g.arcs.filter((r, i) => !i || !mini(r));
  else {
    const groot = g.arcs.filter(v => !mini(v[0]));
    g.arcs = (groot.length ? groot : g.arcs).map(v => v.filter((r, i) => !i || !mini(r)));
  }
}
// Ongebruikte lijnen weg, rest op 10 meter afronden met verschilcodering.
const gebruikt = new Map(), arcs = [];
const her = a => typeof a === 'number'
  ? (() => { const i = a < 0 ? ~a : a; if (!gebruikt.has(i)) { gebruikt.set(i, arcs.length); arcs.push(klein.arcs[i]); } const n = gebruikt.get(i); return a < 0 ? ~n : n; })()
  : a.map(her);
for (const g of klein.objects.pc4.geometries) g.arcs = her(g.arcs);
const S = 10;
const uit = {
  type: 'Topology', bbox: klein.bbox, transform: { scale: [S, S], translate: [0, 0] },
  objects: { pc4: { type: 'GeometryCollection', geometries: klein.objects.pc4.geometries } },
  arcs: arcs.map(l => {
    let px = 0, py = 0; const r = [];
    for (const q of l) {
      const x = Math.round(q[0] / S), y = Math.round(q[1] / S);
      if (r.length && x === px && y === py) continue;
      r.push([x - px, y - py]); px = x; py = y;
    }
    if (r.length === 1) r.push([0, 0]);
    return r;
  }),
};
const tekst = JSON.stringify(uit);
await writeFile(path.join(hier, 'nl.json'), tekst);

const na = feature(uit, uit.objects.pc4).features;
const leeg = na.filter(f => !(opp(f.geometry) > 0)).map(f => f.properties.p);
console.log({
  postcodes: features.length, uniek: new Set(features.map(f => f.properties.p)).size,
  provincies: [...new Set(features.map(f => f.properties.v))].sort(),
  kb: Math.round(tekst.length / 1024), kbGzip: Math.round(gzipSync(tekst).length / 1024),
  punten: uit.arcs.reduce((s, a) => s + a.length, 0),
  beschermd: [...beschermd], zonderVlak: leeg, provincieViaDichtstbij: geenProvincie,
  steekproef: ['3511', '1012', '1623', '4196', '1791', '8881', '9166', '6211', '9711']
    .map(p => { const q = features.find(f => f.properties.p === p)?.properties; return q ? `${p} ${q.l}, ${q.v} (${q.i})` : p + ' ontbreekt'; }),
});
