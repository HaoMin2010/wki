import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { maakDb, munt, roep, BEHEERDER, ANDER } from './hulp.mjs';

const A = 'WKI0001', K = 'ABC234', B = 'WKI0002', T = 'WKIT001';
const T1 = '11111111-1111-4111-8111-111111111111', T2 = '22222222-2222-4222-8222-222222222222';
let db;
const baas = { gebruiker: BEHEERDER };
const pin = (extra = {}, wie) => roep(db, 'pin', { p_code: A, p_sleutel: K, p_postcode: '3511', p_toestel: T1, ...extra }, wie);
const later = uren => db.query(`update prive.toestellen set tijd = tijd - $1 * interval '1 hour'`, [uren]);
const mag = (toestel, extra = {}) => roep(db, 'mag_pinnen', { p_code: A, p_sleutel: K, p_toestel: toestel, ...extra });
const muntVan = async (code, arg = {}) => (await roep(db, 'openbaar', arg)).find(m => m.code === code);

before(async () => {
  db = await maakDb();
  await munt(db, A, 200, 1, K); await munt(db, B, 100, 2, 'XYZ789'); await munt(db, T, 200, 1, 'TTT222');
});

test('zonder start kan niemand pinnen, alleen de beheerder zet de start', async () => {
  assert.equal((await pin()).fout, 'geen_start');
  const start = { p_code: A, p_sleutel: K, p_postcode: '3262' };
  await assert.rejects(roep(db, 'zet_start', start), /permission denied/);
  await assert.rejects(roep(db, 'zet_start', start, { gebruiker: ANDER }), /geen beheerder/);
  assert.equal((await roep(db, 'zet_start', { ...start, p_sleutel: 'AAAAAA' }, baas)).fout, 'sleutel');
  assert.equal((await roep(db, 'zet_start', { ...start, p_postcode: '0000' }, baas)).fout, 'plek');
  assert.equal((await roep(db, 'zet_start', start, baas)).ok, true);
  assert.equal((await roep(db, 'zet_start', start, baas)).fout, 'al_gestart');
});

test('verkeerde of ontbrekende sleutel wordt geweigerd', async () => {
  for (const s of ['ZZZZZZ', '', null, 'abc234', "' or 1=1"]) assert.equal((await pin({ p_sleutel: s }, { ip: '10.1.0.1' })).fout, 'sleutel');
  assert.equal((await pin({ p_code: 'WKI9999' }, { ip: '10.1.0.1' })).fout, 'sleutel');
  assert.equal((await muntVan(A)).vondsten.length, 1);
});

test('ongeldige plek en te lange tekst worden geweigerd', async () => {
  for (const p of [{ p_postcode: '1234' }, { p_postcode: '3511AB' }, { p_postcode: null }, { p_land: 'DE' }, { p_postcode: null, p_land: 'NL' }, { p_postcode: null, p_land: 'QQ' }])
    assert.equal((await pin(p)).fout, 'plek', JSON.stringify(p));
  assert.equal((await pin({ p_naam: 'x'.repeat(21) })).fout, 'tekst');
  assert.equal((await pin({ p_bericht: 'x'.repeat(141) })).fout, 'tekst');
});

test('zelfde toestel en zelfde munt: pas na 12 uur weer', async () => {
  assert.equal((await mag(null)).ok, true); // nog geen nummer: eerste keer
  assert.equal((await pin({ p_toestel: null })).fout, 'toestel');
  const r = await pin({ p_naam: '  Sam\n', p_bericht: '<img src=x onerror=alert(1)>' });
  assert.deepEqual(r, { ok: true, nieuw: true, nummer: 1 });
  assert.equal((await pin()).fout, 'te_snel');
  const w = await mag(T1); assert.equal(w.fout, 'te_snel'); assert.ok(Math.abs(Date.parse(w.vanaf) - Date.now() - 12 * 36e5) < 60000);
  await later(11.9); assert.equal((await pin()).fout, 'te_snel');
  await later(0.2); const r2 = await pin();
  assert.deepEqual(r2, { ok: true, nieuw: false, nummer: 2 });
  assert.equal((await db.query('select count(*)::int n from prive.toestellen')).rows[0].n, 1); // oude is gewist
});

test('ander toestel mag meteen, andere munt op hetzelfde toestel ook', async () => {
  const C = 'WKI0003', D = 'WKI0004', s = { p_code: C, p_sleutel: 'CCC333' };
  for (const [c, k] of [[C, 'CCC333'], [D, 'DDD444']]) { await munt(db, c, 50, 1, k); await roep(db, 'zet_start', { p_code: c, p_sleutel: k, p_postcode: '3262' }, baas); }
  for (let i = 1; i <= 25; i++) assert.equal((await pin({ ...s, p_toestel: crypto.randomUUID() })).nummer, i); // drukke markt, zelfde wifi
  assert.equal((await pin(s)).ok, true); assert.equal((await pin(s)).fout, 'te_snel');
  assert.equal((await mag(T1, { p_code: D, p_sleutel: 'DDD444' })).ok, true);
  assert.equal((await pin({ p_code: D, p_sleutel: 'DDD444' })).ok, true);
  assert.equal((await pin({ ...s, p_toestel: T2 })).ok, true);
  // hetzelfde toestel heeft bij elke munt een andere hash, en het nummer zelf staat nergens
  const { rows } = await db.query('select toestel from prive.toestellen');
  assert.equal(new Set(rows.map(r => r.toestel)).size, rows.length); assert.ok(!JSON.stringify(rows).includes('1111-4111'));
  // beheerder verwijdert een vondst: dan mag het toestel opnieuw
  const laatste = (await muntVan(D)).vondsten.at(-1).nr; await roep(db, 'verwijder_vondst', { p_nr: laatste }, baas);
  assert.equal((await pin({ p_code: D, p_sleutel: 'DDD444' })).ok, true);
  await db.query(`delete from prive.vondsten where munt in ('${C}', '${D}')`);
});

test('ongekeurde tekst gaat nooit naar bezoekers', async () => {
  const ruw = JSON.stringify(await roep(db, 'openbaar', {}));
  assert.ok(!ruw.includes('Sam') && !ruw.includes('onerror'));
  const [, v, leeg] = (await muntVan(A)).vondsten;
  assert.deepEqual([v.wacht, v.naam, v.bericht], [true, null, null]);
  assert.ok(Math.abs(Date.parse(leeg.tijd) - Date.now()) < 120000); // tijdstip gaat mee, op de minuut
  assert.equal(leeg.wacht, false); // niets ingevuld: niet in de wachtrij
});

test('naam en bericht worden apart gekeurd', async () => {
  const nr = (await muntVan(A)).vondsten[1].nr;
  await roep(db, 'keur', { p_nr: nr, p_veld: 'naam', p_goed: true }, baas);
  let v = (await muntVan(A)).vondsten[1];
  assert.deepEqual([v.wacht, v.naam], [true, null]); // bericht wacht nog
  await roep(db, 'keur', { p_nr: nr, p_veld: 'bericht', p_goed: false }, baas);
  v = (await muntVan(A)).vondsten[1];
  assert.deepEqual([v.wacht, v.naam, v.bericht], [false, 'Sam', null]);
  assert.equal((await db.query('select bericht from prive.vondsten where id = $1', [nr])).rows[0].bericht, null);
});

test('bezoekers en andere gebruikers hebben geen beheerrechten', async () => {
  const fn = { beheer_overzicht: {}, keur: { p_nr: 1, p_veld: 'naam', p_goed: true }, verwijder_vondst: { p_nr: 1 }, blokkeer: { p_code: A, p_aan: true } };
  for (const [f, a] of Object.entries(fn)) {
    await assert.rejects(roep(db, f, a), /permission denied/, f);
    await assert.rejects(roep(db, f, a, { gebruiker: ANDER }), /geen beheerder/, f);
  }
  assert.equal(await roep(db, 'ben_ik_beheerder', {}, { gebruiker: ANDER }), false);
  assert.equal(await roep(db, 'ben_ik_beheerder', {}, baas), true);
});

test('tabellen en interne functies zijn onbereikbaar', async () => {
  const { rows } = await db.query(`select relname, relrowsecurity from pg_class where relnamespace = 'prive'::regnamespace and relkind = 'r'`);
  assert.ok(rows.length >= 7);
  for (const r of rows) assert.ok(r.relrowsecurity, r.relname);
  for (const rol of ['anon', 'authenticated']) for (const sql of [...rows.map(r => `select * from prive.${r.relname}`), `insert into prive.vondsten (munt, postcode) values ('${A}', '3511')`, `select prive.sleutelfout('${A}', 'x')`, 'select prive.bezoeker()'])
    await assert.rejects(db.transaction(async tx => { await tx.exec(`set local role ${rol}`); await tx.query(sql); }), /permission denied/, sql);
  // geen enkele functie in public is per ongeluk open voor bezoekers
  const open = await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute') order by 1`);
  assert.deepEqual(open.rows.map(r => r.proname), ['mag_pinnen', 'openbaar', 'pin']);
  const los = await db.query(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'prive'::regnamespace) and not coalesce(array_to_string(proconfig, ',') like '%search_path=%', false)`);
  assert.deepEqual(los.rows, []);
});

test('sleutels staan alleen gehasht in de database en nooit in de uitvoer', async () => {
  const { rows } = await db.query('select sleutel_hash from prive.munten');
  assert.ok(rows.every(r => r.sleutel_hash.startsWith('$2') && !r.sleutel_hash.includes(K)));
  assert.ok(!/hash|sleutel/.test(JSON.stringify(await roep(db, 'openbaar', { p_code: A }))));
});

test('raden remt alleen de rader af, niet de munt', async () => {
  await later(13);
  for (let i = 0; i < 10; i++) assert.equal((await pin({ p_sleutel: 'ZZZZZZ' }, { ip: '10.2.0.1' })).fout, 'sleutel');
  assert.equal((await pin({}, { ip: '10.2.0.1' })).fout, 'te_vaak');
  assert.equal((await roep(db, 'mag_pinnen', { p_code: A, p_sleutel: K }, { ip: '10.2.0.2' })).ok, true);
  for (let i = 0; i < 10; i++) await pin({ p_sleutel: 'ZZZZZZ' }, { ip: `2001:db8:1:2::${i + 1}` });
  assert.equal((await pin({}, { ip: '2001:db8:1:2:ffff::9' })).fout, 'te_vaak');
  const p = (await db.query('select distinct bezoeker from prive.pogingen')).rows.map(r => r.bezoeker);
  assert.ok(p.every(x => /^[0-9a-f]{64}$/.test(x)));
  await db.query(`update prive.pogingen set tijd = now() - interval '24 hours'`);
  assert.equal((await roep(db, 'mag_pinnen', { p_code: A, p_sleutel: K }, { ip: '10.2.0.1' })).ok, true);
  assert.equal((await db.query('select count(*)::int n from prive.pogingen')).rows[0].n, 0);
});

test('geblokkeerde munt, buitenland en verwijderen', async () => {
  await roep(db, 'blokkeer', { p_code: A, p_aan: true }, baas);
  assert.equal((await pin()).fout, 'geblokkeerd');
  await roep(db, 'blokkeer', { p_code: A, p_aan: false }, baas);
  assert.deepEqual(await pin({ p_postcode: null, p_land: 'DE' }), { ok: true, nieuw: false, nummer: 3 });
  const v = (await muntVan(A)).vondsten;
  assert.equal(v.at(-1).plek, 'DE');
  assert.equal((await roep(db, 'verwijder_vondst', { p_nr: v[0].nr }, baas)).fout, 'start_met_vondsten');
  assert.equal((await roep(db, 'verwijder_vondst', { p_nr: v.at(-1).nr }, baas)).ok, true);
  assert.equal((await muntVan(A)).vondsten.length, 3);
});

test('testmunt is alleen zichtbaar met zijn code en kleurt niets in', async () => {
  assert.equal(await muntVan(T), undefined);
  assert.ok(await muntVan(T, { p_code: T }));
  await roep(db, 'zet_start', { p_code: T, p_sleutel: 'TTT222', p_postcode: '1012' }, baas);
  await roep(db, 'zet_start', { p_code: B, p_sleutel: 'XYZ789', p_postcode: '3262' }, baas);
  assert.equal((await pin({ p_code: B, p_sleutel: 'XYZ789', p_postcode: '1012' })).nieuw, true);
});
