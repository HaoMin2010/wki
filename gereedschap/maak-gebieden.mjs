// Maakt supabase/migrations/02_gebieden.sql: alle geldige postcodes en landcodes.
import { readFile, writeFile } from 'node:fs/promises';
const wortel = new URL('../', import.meta.url);
const kaart = JSON.parse(await readFile(new URL('kaart/nl.json', wortel), 'utf8'));
const pcs = kaart.objects.pc4.geometries.map(g => g.properties.p).sort();
const landen = JSON.parse(await readFile(new URL('kaart/landcodes.json', wortel), 'utf8'));
const codes = [...new Set([...landen, 'BQ'])].filter(c => c !== 'NL').sort(); // BQ: Bonaire, Sint Eustatius en Saba
await writeFile(new URL('supabase/migrations/02_gebieden.sql', wortel),
  `-- Gemaakt door gereedschap/maak-gebieden.mjs\n` +
  `insert into prive.postcodes (pc) select unnest(string_to_array('${pcs.join(',')}', ','));\n` +
  `insert into prive.landen (code) select unnest(string_to_array('${codes.join(',')}', ','));\n`);
console.log(pcs.length, 'postcodes,', codes.length, 'landen');
