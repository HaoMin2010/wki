// Maakt eenmalig de 10 munten en 1 testmunt, met willekeurige codes en sleutels.
//   munten.json            openbaar: code, waarde, reeks
//   geheim/munten.json     GEHEIM: ook de sleutels. Nooit delen of in Git zetten.
//   geheim/munten.sql      voor Supabase: bevat alleen gehashte sleutels
// Weigert als er al munten zijn: geprinte stickers zouden anders niet meer werken.
import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const u = p => new URL('../' + p, import.meta.url);
if (existsSync(u('geheim/munten.json')) || existsSync(u('munten.json'))) {
  console.error('Er zijn al munten. Dit script overschrijft ze niet.');
  process.exit(1);
}
const TEKENS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', VOORBEELD = ['4827', '1593', '7046', '2318', '9460', '3175', '6802', '5239', '8714', '4091'];
const sleutel = () => Array.from({ length: 6 }, () => TEKENS[randomInt(TEKENS.length)]).join('');
const gebruikt = new Set(VOORBEELD);
const nummer = () => { let n; do n = String(randomInt(10000)).padStart(4, '0'); while (gebruikt.has(n)); gebruikt.add(n); return n; };

const munten = [1, 2].flatMap(reeks => [200, 100, 50, 20, 10].map(waarde => ({ code: 'WKI' + nummer(), waarde, reeks, test: false, sleutel: sleutel() })));
munten.push({ code: 'WKIT' + String(randomInt(1000)).padStart(3, '0'), waarde: 200, reeks: 1, test: true, sleutel: sleutel() });

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec('create extension pgcrypto');
for (const m of munten) m.hash = (await db.query(`select crypt($1, gen_salt('bf', 10)) h`, [m.sleutel])).rows[0].h;
await db.close();

await mkdir(u('geheim/'), { recursive: true });
await writeFile(u('geheim/munten.json'), JSON.stringify(munten.map(({ hash, ...m }) => m), null, 2));
await writeFile(u('geheim/munten.sql'), 'insert into prive.munten (code, waarde, reeks, test, sleutel_hash) values\n' +
  munten.map(m => `  ('${m.code}', ${m.waarde}, ${m.reeks}, ${m.test}, '${m.hash}')`).join(',\n') + ';\n');
await writeFile(u('munten.json'), JSON.stringify(munten.map(({ code, waarde, reeks, test }) => ({ code, waarde, reeks, test })), null, 2) + '\n');
console.log('Gemaakt. Testmunt:', munten.at(-1).code, '(sleutels staan alleen in geheim/munten.json)');
