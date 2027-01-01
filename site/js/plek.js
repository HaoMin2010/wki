// Zet een gps-punt op het toestel zelf om naar een postcode of land.
// Coordinaten verlaten deze module nooit: naar buiten gaat alleen { postcode } of { land } of { fout }.
import * as topo from './topojson.js';

// WGS84 naar Rijksdriehoek (benadering van Schreutelkamp en Strang van Hees, op ongeveer een meter nauwkeurig).
export function naarRD(lat, lon) {
  const f = .36 * (lat - 52.1551744), l = .36 * (lon - 5.38720621);
  const X = [[0, 1, 190094.945], [1, 1, -11832.228], [2, 1, -114.221], [0, 3, -32.391], [1, 0, -.705], [3, 1, -2.34], [1, 3, -.608], [0, 2, -.008], [2, 3, .148]];
  const Y = [[1, 0, 309056.544], [0, 2, 3638.893], [2, 0, 73.077], [1, 2, -157.984], [3, 0, 59.788], [0, 1, .433], [2, 2, -6.439], [1, 1, -.032], [0, 4, .092], [1, 4, -.054]];
  const som = t => t.reduce((s, [p, q, k]) => s + k * f ** p * l ** q, 0);
  return [155000 + som(X), 463000 + som(Y)];
}

const vlakken = g => !g?.coordinates ? [] : g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
function inVlak(x, y, v) {
  let b = false;
  for (const r of v) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) b = !b;
  return b;
}
function afstandTot(x, y, v, sx = 1) { // sx: schaal van x, voor graden
  let m = Infinity;
  for (const r of v) for (let i = 1; i < r.length; i++) {
    const ax = (r[i - 1][0] - x) * sx, ay = r[i - 1][1] - y, dx = (r[i][0] - r[i - 1][0]) * sx, dy = r[i][1] - r[i - 1][1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return m;
}
const metDoos = lijst => lijst.map(q => {
  const d = [Infinity, Infinity, -Infinity, -Infinity];
  for (const v of q.v) for (const [x, y] of v[0]) { if (x < d[0]) d[0] = x; if (y < d[1]) d[1] = y; if (x > d[2]) d[2] = x; if (y > d[3]) d[3] = y; }
  return { ...q, d };
});
const raakt = (q, x, y, r = 0, ry = r) => x >= q.d[0] - r && x <= q.d[2] + r && y >= q.d[1] - ry && y <= q.d[3] + ry;

// laad(naam) haalt 'plek.json', 'belgie.json' of 'landen.json' op. De landen zijn alleen nodig buiten Nederland.
export function maakZoeker(laad) {
  let nlData, landData;
  const nl = () => nlData ??= laad('plek.json').then(t => ({
    pc4: metDoos(topo.feature(t, t.objects.pc4).features.map(f => ({ p: f.properties.p, v: vlakken(f.geometry) }))),
    grens: topo.feature(t, t.objects.nl).features.flatMap(f => vlakken(f.geometry)),
  })).catch(e => { nlData = null; throw e; });
  const landen = () => landData ??= Promise.all([laad('belgie.json'), laad('landen.json')]).then(([b, t]) => metDoos([
    ...topo.feature(b, b.objects.be).features.map(f => ({ c: 'BE', v: vlakken(f.geometry) })), // nauwkeurig, dus eerst
    ...topo.feature(t, t.objects.landen).features.filter(f => f.properties.c !== 'BE').map(f => ({ c: f.properties.c, v: vlakken(f.geometry) }))])).catch(e => { landData = null; throw e; });

  async function punt(lat, lon) {
    if (lat > 50.6 && lat < 53.9 && lon > 3 && lon < 7.4) {
      const { pc4, grens } = await nl(), [x, y] = naarRD(lat, lon);
      // Eerst de officiele landsgrens: postcode 5111 loopt in de bron dwars door de Belgische stukjes van Baarle.
      if (grens.some(v => inVlak(x, y, v))) {
        const raak = pc4.find(q => raakt(q, x, y) && q.v.some(v => inVlak(x, y, v)));
        if (raak) return { postcode: raak.p };
        let beste, m = 1000; // water of net buiten een gebied, maar wel in Nederland
        for (const q of pc4) if (raakt(q, x, y, m)) for (const v of q.v) { const a = afstandTot(x, y, v); if (a <= m) { m = a; beste = q.p; } }
        return beste ? { postcode: beste } : { fout: 'water' };
      }
    }
    const lijst = await landen();
    const raak = lijst.find(q => raakt(q, lon, lat) && q.v.some(v => inVlak(lon, lat, v)));
    if (raak && raak.c !== 'NL') return { land: raak.c };
    if (raak && lon < -50) return { land: 'BQ' }; // Bonaire, Sint Eustatius en Saba horen bij Nederland
    // Vlak bij een grens of kust is het landenbestand te grof: neem het dichtstbijzijnde andere land, tot ongeveer 10 km.
    const sx = Math.cos(lat * Math.PI / 180); let beste, m = .09;
    for (const q of lijst) if (q.c !== 'NL' && raakt(q, lon, lat, m / sx, m)) for (const v of q.v) { const a = afstandTot(lon, lat, v, sx); if (a < m) { m = a; beste = q.c; } }
    return beste ? { land: beste } : { fout: 'water' };
  }

  // Is de gps onnauwkeurig, dan telt de plek alleen als het hele cirkeltje eromheen hetzelfde antwoord geeft.
  return async function zoek({ lat, lon, nauw }) {
    // Vanaf een kilometer deelt de telefoon bijna zeker alleen een geschatte locatie. De browser vertelt dat niet.
    const vaag = { fout: nauw >= 1000 ? 'geschat' : 'onnauwkeurig' };
    if (!(nauw <= 5000)) return vaag;
    const hier = await punt(lat, lon);
    if (nauw <= 100) return hier;
    for (let i = 0; i < 8; i++) {
      const h = i * Math.PI / 4, q = await punt(lat + Math.sin(h) * nauw / 111320, lon + Math.cos(h) * nauw / (111320 * Math.cos(lat * Math.PI / 180)));
      if (q.postcode !== hier.postcode || q.land !== hier.land) return vaag;
    }
    return hier;
  };
}

export function vraagGps() {
  return new Promise((goed, mis) => {
    if (!navigator.geolocation) return mis('geen_gps');
    navigator.geolocation.getCurrentPosition(
      p => goed({ lat: p.coords.latitude, lon: p.coords.longitude, nauw: p.coords.accuracy }),
      e => mis({ 1: 'geweigerd', 2: 'geen_signaal', 3: 'te_lang' }[e.code] || 'geen_signaal'),
      { enableHighAccuracy: true, accuracyMode: 'precise', timeout: 20000, maximumAge: 0 });
  });
}
