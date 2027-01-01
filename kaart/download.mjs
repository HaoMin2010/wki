// Haalt de officiele brondata op bij PDOK en bewaart die in kaart/bron/.
// Postcodes en provincies: CBS (CC BY 4.0). Woonplaatsen: BAG, Kadaster.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const map = path.join(path.dirname(fileURLToPath(import.meta.url)), 'bron');
await mkdir(map, { recursive: true });

async function haal(url) {
  for (let poging = 1; ; poging++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
      return await r.json();
    } catch (e) {
      if (poging === 3) throw new Error(`${url}\n${e.message}`);
    }
  }
}

async function laag(naam, basis, type, extra = '') {
  const alles = [];
  for (let start = 0; ; start += 1000) {
    const fc = await haal(`${basis}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${type}` +
      `&outputFormat=${encodeURIComponent('application/json')}&srsName=EPSG:28992&count=1000&startIndex=${start}${extra}`);
    alles.push(...fc.features);
    if (fc.features.length < 1000) break;
  }
  await writeFile(path.join(map, naam + '.json'), JSON.stringify({ type: 'FeatureCollection', features: alles }));
  const { geometry, properties } = alles[0];
  console.log(naam, alles.length, geometry?.type, JSON.stringify(properties).slice(0, 500));
}

const uitslag = await Promise.allSettled([
  laag('pc4', 'https://service.pdok.nl/cbs/postcode4/2024/wfs/v1_0', 'postcode4:postcode4'),
  laag('woonplaats', 'https://service.pdok.nl/lv/bag/wfs/v2_0', 'bag:woonplaats'),
  laag('provincie', 'https://service.pdok.nl/cbs/gebiedsindelingen/2024/wfs/v1_0', 'gebiedsindelingen:provincie_gegeneraliseerd'),
]);
for (const u of uitslag) if (u.status === 'rejected') { console.error(u.reason.message); process.exitCode = 1; }
