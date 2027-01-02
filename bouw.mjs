// Bouwt de site naar dist/. Gebruikt alleen wat in Node zit, zodat GitHub niets hoeft te installeren.
//   node bouw.mjs           echte site, met instellingen.json
//   (de testserver roept bouw() zelf aan met testinstellingen)
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const wortel = path.dirname(fileURLToPath(import.meta.url)), BASIS = '/wki/';
const lees = async p => JSON.parse(await readFile(path.join(wortel, p), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export async function bouw({ uit, site, supabaseUrl, supabaseSleutel, contact }) {
  const munten = await lees('munten.json'), map = path.join(wortel, uit);
  await rm(map, { recursive: true, force: true }); await mkdir(path.join(map, 'data'), { recursive: true });
  for (const f of ['css', 'js', 'gabarito.woff2', 'deel.png', 'icoon.svg']) await cp(path.join(wortel, 'site', f), path.join(map, f), { recursive: true });
  for (const f of ['nl.json', 'plek.json', 'belgie.json', 'landen.json']) await cp(path.join(wortel, 'kaart', f), path.join(map, 'data', f));
  await cp(path.join(wortel, 'bron', 'gabarito-LICENSE.txt'), path.join(map, 'gabarito-LICENSE.txt'));
  await writeFile(path.join(map, '.nojekyll'), '');
  await writeFile(path.join(map, 'js', 'instellingen.js'), '// Gemaakt door bouw.mjs. Alles hierin is openbaar.\n' +
    Object.entries({ BASIS, SITE: site, SUPABASE_URL: supabaseUrl, SUPABASE_SLEUTEL: supabaseSleutel, CONTACT: contact }).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};\n`).join('') +
    "export const adres = code => BASIS + code + '/';\n");

  const OMS = 'Munten reizen heel ver door Europa. Maar hoe ver? Vind je een munt met een QR-sticker? Scan hem en zet hem op de kaart!';
  const html = ({ pagina, munt = '', titel = 'Waar kom ik?', pad = '', zoekbaar = true }) => `<!DOCTYPE html>
<html lang="nl" data-pagina="${pagina}" data-munt="${munt}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; connect-src 'self' ${esc(new URL(supabaseUrl).origin)}; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
${pagina === 'munt' ? `<script src="${BASIS}js/sleutel.js"></script>\n` : ''}<title>${esc(titel)}</title>
<meta name="description" content="${esc(OMS)}">
${zoekbaar ? '' : '<meta name="robots" content="noindex">\n'}<meta property="og:title" content="Waar kom ik?">
<meta property="og:description" content="${esc(OMS)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(site + pad)}">
<meta property="og:image" content="${esc(site)}deel.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${BASIS}icoon.svg" type="image/svg+xml">
<link rel="preload" href="${BASIS}gabarito.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${BASIS}css/stijl.css">
<script type="module" src="${BASIS}js/app.js"></script>
</head>
<body>
<header class="boven" id="boven"></header>
<main id="main"><div class="intro"><h1>Waar kom ik?</h1>${pagina === 'thuis' ? `<p>Munten reizen heel ver door Europa. Maar hoe ver? Benieuwd? Doe mee! Vind je een munt met een QR-sticker? Scan hem en zet hem op de kaart!</p>` : ''}<noscript><p>Zet JavaScript aan om de kaart te zien. / Turn on JavaScript to see the map.</p></noscript></div></main>
<footer id="voet"></footer>
</body>
</html>
`;
  const zet = async (pad, h) => { await mkdir(path.dirname(path.join(map, pad)), { recursive: true }); await writeFile(path.join(map, pad), h); };
  await zet('index.html', html({ pagina: 'thuis' }));
  await zet('404.html', html({ pagina: 'weg', zoekbaar: false }));
  await zet('beheer/index.html', html({ pagina: 'beheer', pad: 'beheer/', zoekbaar: false }));
  await zet('privacy/index.html', html({ pagina: 'privacy', pad: 'privacy/' }));
  for (const m of munten) await zet(`${m.code}/index.html`, html({ pagina: 'munt', munt: m.code, pad: m.code + '/', zoekbaar: false }));
  return munten.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = await lees('instellingen.json'), mist = Object.keys(i).filter(k => !i[k]);
  if (mist.length) { console.error('Vul eerst in instellingen.json in:', mist.join(', ')); process.exit(1); }
  if (/service_role|sb_secret/.test(i.supabaseSleutel) || (i.supabaseSleutel.startsWith('eyJ') && JSON.parse(Buffer.from(i.supabaseSleutel.split('.')[1], 'base64url')).role !== 'anon')) {
    console.error('STOP: dit is een geheime Supabase-sleutel. Gebruik de publieke (publishable of anon) sleutel.'); process.exit(1);
  }
  const n = await bouw({ uit: 'dist', site: `https://${i.gebruikersnaam.toLowerCase()}.github.io${BASIS}`, supabaseUrl: i.supabaseUrl.replace(/\/$/, ''), supabaseSleutel: i.supabaseSleutel, contact: i.contact });
  console.log(`dist/ klaar met ${n} muntpagina's`);
}
