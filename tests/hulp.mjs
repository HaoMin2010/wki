// Lokale namaak van Supabase: dezelfde rollen en dezelfde migraties, in een Postgres in het geheugen.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

export const wortel = new URL('../', import.meta.url);
const lees = p => readFile(new URL(p, wortel), 'utf8');

// Wat Supabase zelf al heeft. Let op: Supabase geeft nieuwe functies in public standaard vrij; dat doen we hier ook.
export const SUPABASE = `
  create role anon nologin; create role authenticated nologin;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;
export const migraties = async () => [await lees('supabase/migrations/01_basis.sql'), await lees('supabase/migrations/02_gebieden.sql')];

export const BEHEERDER = '00000000-0000-4000-8000-000000000001', ANDER = '00000000-0000-4000-8000-000000000002';

export async function maakDb() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE);
  for (const sql of await migraties()) await db.exec(sql);
  await db.query('insert into prive.beheerders values ($1)', [BEHEERDER]);
  return db;
}
export const munt = (db, code, waarde, reeks, sleutel) => db.query(
  `insert into prive.munten (code, waarde, reeks, sleutel_hash, test) values ($1, $2, $3, extensions.crypt($4, extensions.gen_salt('bf', 6)), $1 like 'WKIT%')`, [code, waarde, reeks, sleutel]);

// Roept een functie aan zoals Supabase dat doet: als bezoeker (anon) of ingelogd (authenticated).
export function roep(db, functie, args = {}, { gebruiker = null, ip = '10.0.0.1' } = {}) {
  if (!/^[a-z_]+$/.test(functie)) throw new Error('functienaam');
  const namen = Object.keys(args);
  if (!namen.every(n => /^[a-z_]+$/.test(n))) throw new Error('parameternaam');
  return db.transaction(async tx => {
    await tx.query(`select set_config('request.headers', $1, true), set_config('request.jwt.claims', $2, true)`,
      [JSON.stringify({ 'cf-connecting-ip': ip }), JSON.stringify(gebruiker ? { sub: gebruiker } : {})]);
    await tx.exec(`set local role ${gebruiker ? 'authenticated' : 'anon'}`);
    const r = await tx.query(`select public.${functie}(${namen.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as uit`, Object.values(args));
    return r.rows[0].uit;
  });
}
