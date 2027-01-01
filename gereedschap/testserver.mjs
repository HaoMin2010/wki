// Lokale testmodus: de echte site met de echte migraties, maar met een database in het geheugen.
// Alleen bereikbaar op deze computer. Start opnieuw = alles weer schoon.
//   npm run test-site            met voorbeeldvondsten
//   npm run test-site -- --leeg  zonder vondsten
import http from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { bouw } from '../bouw.mjs';
import { maakDb, roep, BEHEERDER } from '../tests/hulp.mjs';

const wortel = fileURLToPath(new URL('../', import.meta.url)), POORT = 8124, oorsprong = `http://localhost:${POORT}`, uit = 'dist-test';
const lees = p => readFile(path.join(wortel, p), 'utf8');
await bouw({ uit, site: `${oorsprong}/wki/`, supabaseUrl: `${oorsprong}/nep-supabase`, supabaseSleutel: 'lokaal-openbaar', contact: 'contact@voorbeeld.invalid' });

const db = await maakDb(), geheim = JSON.parse(await lees('geheim/munten.json'));
await db.exec(await lees('geheim/munten.sql'));
if (!process.argv.includes('--leeg')) {
  const doos = {}; vm.runInNewContext(await lees('bron/data.js') + ';uit.MUNTEN = MUNTEN;', { uit: doos });
  const alles = doos.MUNTEN.flatMap(v => v.vondsten.map((s, i) => ({ s, i, code: geheim.find(m => !m.test && m.waarde === v.waarde && m.reeks === v.reeks).code }))).sort((a, b) => b.s.dagen - a.s.dagen);
  for (const { s, i, code } of alles) {
    const wacht = s.status === 'wacht', pc = /^\d/.test(s.plek);
    await db.query(`insert into prive.vondsten (munt, postcode, land, is_start, naam, bericht, naam_wacht, bericht_wacht, gemaakt) values ($1, $2, $3, $4, $5, $6, $7, $8, now() - $9 * interval '1 day')`,
      [code, pc ? s.plek : null, pc ? null : s.plek, i === 0, s.naam || null, s.bericht || null, wacht && !!s.naam, wacht && !!s.bericht, s.dagen]);
  }
}
const loginPad = path.join(wortel, 'geheim/testlogin.json');
if (!existsSync(loginPad)) await writeFile(loginPad, JSON.stringify({ email: 'test@voorbeeld.invalid', wachtwoord: randomBytes(9).toString('base64url') }, null, 2));
const login = JSON.parse(await readFile(loginPad, 'utf8')), tokens = new Set();

const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const json = (r, code, x) => { r.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(x)); };

http.createServer(async (v, r) => {
  try {
    const u = new URL(v.url, oorsprong);
    if (u.pathname.startsWith('/nep-supabase/')) {
      let ruw = ''; for await (const d of v) { ruw += d; if (ruw.length > 1e5) return json(r, 413, {}); }
      const inhoud = ruw ? JSON.parse(ruw) : {}, token = v.headers.authorization?.slice(7);
      if (u.pathname.endsWith('/auth/v1/token')) {
        if (u.searchParams.get('grant_type') === 'password' && (inhoud.email !== login.email || inhoud.password !== login.wachtwoord)) return json(r, 400, { error: 'invalid_credentials' });
        const k = randomBytes(16).toString('hex'); tokens.add(k); return json(r, 200, { access_token: k, refresh_token: k, expires_in: 3600 });
      }
      if (u.pathname.endsWith('/auth/v1/logout')) { tokens.delete(token); return json(r, 200, {}); }
      if (u.pathname.endsWith('/test/uren')) { await db.query(`update prive.vondsten set gemaakt = gemaakt - $1 * interval '1 hour'`, [Number(inhoud.uren)]); return json(r, 200, {}); }
      const fn = u.pathname.match(/\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1]; if (!fn) return json(r, 404, {});
      if (token && !tokens.has(token)) return json(r, 401, {});
      try { return json(r, 200, await roep(db, fn, inhoud, { gebruiker: token ? BEHEERDER : null, ip: '127.0.0.1' })); }
      catch (e) { return json(r, e.code === '42501' ? (token ? 403 : 401) : 400, { message: e.message }); }
    }
    // Net als GitHub Pages: map zonder / wordt doorgestuurd, onbekend geeft 404.html
    if (!u.pathname.startsWith('/wki')) { r.writeHead(302, { Location: '/wki/' }); return r.end(); }
    const basis = path.join(wortel, uit); let f = path.join(basis, decodeURIComponent(u.pathname.slice(4)));
    if (f !== basis && !f.startsWith(basis + path.sep)) { r.writeHead(403); return r.end(); }
    let code = 200, st = await stat(f).catch(() => null);
    if (st?.isDirectory()) { if (!u.pathname.endsWith('/')) { r.writeHead(301, { Location: u.pathname + '/' }); return r.end(); } f = path.join(f, 'index.html'); st = await stat(f).catch(() => null); }
    if (!st) { f = path.join(basis, '404.html'); code = 404; }
    r.writeHead(code, { 'Content-Type': SOORT[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(await readFile(f));
  } catch (e) { console.error(e.message); if (!r.headersSent) r.writeHead(500); r.end(); }
}).listen(POORT, '127.0.0.1', () => console.log(`Testsite: ${oorsprong}/wki/\nInloggen voor /wki/beheer/: zie geheim/testlogin.json`));
