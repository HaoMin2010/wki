// Maakt van nl.json tekenbare vlakken en lijsten. Coordinaten zijn Rijksdriehoek in meters.
import * as topojson from './topojson.js';

export let geo = null;
export function zetGeo(topo) {
  const obj = topo.objects.pc4;
  const lijnpad = (pad, lijnen, dicht) => { for (const l of lijnen) { l.forEach(([x, y], i) => i ? pad.lineTo(x, -y) : pad.moveTo(x, -y)); if (dicht) pad.closePath(); } return pad; };
  const gebieden = new Map();
  for (const g of obj.geometries) {
    const f = topojson.feature(topo, g), vl = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const d = [Infinity, Infinity, -Infinity, -Infinity];
    for (const v of vl) for (const [x, y] of v[0]) { d[0] = Math.min(d[0], x); d[1] = Math.min(d[1], y); d[2] = Math.max(d[2], x); d[3] = Math.max(d[3], y); }
    let pad;
    gebieden.set(g.properties.p, { ...g.properties, vl, d, get pad() { return pad ??= vl.reduce((p, v) => lijnpad(p, v, true), new Path2D()); } });
  }
  const plaatsen = new Map(), provs = new Map();
  for (const g of gebieden.values()) {
    const s = g.l + '|' + g.v, q = plaatsen.get(s) || { naam: g.l, n: 0, top: g };
    q.n += g.i; if (g.i > q.top.i) q.top = g; plaatsen.set(s, q);
    const r = provs.get(g.v) || { naam: g.v, a: [Infinity, Infinity, -Infinity, -Infinity] };
    r.a = [Math.min(r.a[0], g.x), Math.min(r.a[1], g.y), Math.max(r.a[2], g.x), Math.max(r.a[3], g.y)]; provs.set(g.v, r);
  }
  const mesh = f => lijnpad(new Path2D(), topojson.mesh(topo, obj, f).coordinates);
  geo = {
    gebieden, doos: topo.bbox,
    land: topojson.merge(topo, obj.geometries).coordinates.reduce((p, v) => lijnpad(p, v, true), new Path2D()),
    pcLijn: mesh((a, b) => a !== b), provLijn: mesh((a, b) => a.properties.v !== b.properties.v),
    plaatsen: [...plaatsen.values()].sort((a, b) => b.n - a.n), provs: [...provs.values()],
  };
  return geo;
}
export function gebiedOp(x, y) {
  for (const g of geo.gebieden.values()) {
    if (x < g.d[0] || x > g.d[2] || y < g.d[1] || y > g.d[3]) continue;
    for (const v of g.vl) {
      let b = false;
      for (const r of v) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
        if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) b = !b;
      if (b) return g;
    }
  }
}
