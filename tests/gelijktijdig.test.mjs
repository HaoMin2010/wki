// Twee pins op precies hetzelfde moment. Dit kan alleen met een echte Postgres-server.
// Nodig: een losse map met "npm i embedded-postgres pg", en PG_MAP naar die map laten wijzen. Anders wordt de test overgeslagen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SUPABASE, migraties, munt } from './hulp.mjs';

const map = process.env.PG_MAP;
test('zelfde toestel tegelijk: precies een pin lukt, verschillende toestellen: allemaal; raden met veel verzoeken tegelijk blijft geremd', { skip: !map && 'PG_MAP niet gezet' }, async () => {
  const eis = createRequire(path.join(map, 'x.js'));
  const { default: Embedded } = await import(pathToFileURL(eis.resolve('embedded-postgres')));
  const { Client } = eis('pg');
  const data = await mkdtemp(path.join(os.tmpdir(), 'wki-pg-')), port = 54329;
  const pg = new Embedded({ databaseDir: data, user: 'postgres', password: 'lokaal', port, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog() {}, onError() {} });
  await pg.initialise(); await pg.start();
  const open = [];
  const verbind = async () => { const c = new Client({ host: '127.0.0.1', port, user: 'postgres', password: 'lokaal', database: 'postgres' }); await c.connect(); open.push(c); return c; };
  try {
    const baas = await verbind();
    await baas.query(SUPABASE); for (const m of await migraties()) await baas.query(m);
    await munt(baas, 'WKI0001', 200, 1, 'ABC234');
    await baas.query(`insert into prive.vondsten (munt, postcode, is_start) values ('WKI0001', '3262', true)`);
    const klanten = await Promise.all(Array.from({ length: 20 }, verbind));
    for (const [i, c] of klanten.entries()) { await c.query(`select set_config('request.headers', $1, false)`, [JSON.stringify({ 'cf-connecting-ip': `10.0.1.${i}` })]); await c.query('set role anon'); }
    for (let ronde = 0; ronde < 5; ronde++) {
      const uit = await Promise.all(klanten.map(c => c.query(`select public.pin('WKI0001', 'ABC234', '3511', p_toestel => '11111111-1111-4111-8111-111111111111') u`).then(r => r.rows[0].u)));
      assert.equal(uit.filter(u => u.ok).length, 1);
      assert.ok(uit.filter(u => !u.ok).every(u => u.fout === 'te_snel'));
      await baas.query(`update prive.toestellen set tijd = tijd - interval '13 hours'`);
    }
    const markt = await Promise.all(klanten.map(c => c.query(`select public.pin('WKI0001', 'ABC234', '3511', p_toestel => gen_random_uuid()) u`).then(r => r.rows[0].u)));
    assert.ok(markt.every(u => u.ok)); assert.equal(new Set(markt.map(u => u.nummer)).size, 20);
    for (const c of klanten) await c.query(`select set_config('request.headers', '{"cf-connecting-ip":"10.9.9.9"}', false)`);
    const raad = await Promise.all(klanten.map(c => c.query(`select public.pin('WKI0001', 'ZZZZZZ', '3511') u`).then(r => r.rows[0].u.fout)));
    assert.equal(raad.filter(f => f === 'sleutel').length, 10);
    assert.equal(raad.filter(f => f === 'te_vaak').length, 10);
  } finally {
    await Promise.allSettled(open.map(c => c.end())); await pg.stop(); await rm(data, { recursive: true, force: true }).catch(() => {});
  }
});
