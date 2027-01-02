// Praat met Supabase. Alle regels staan in de database; deze code is voor iedereen zichtbaar en beslist niets.
import { SUPABASE_URL, SUPABASE_SLEUTEL, BASIS } from './instellingen.js';

async function stuur(pad, inhoud, token) {
  let r;
  try {
    r = await fetch(SUPABASE_URL + pad, {
      method: 'POST', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000),
      headers: { apikey: SUPABASE_SLEUTEL, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(inhoud),
    });
  } catch { throw Object.assign(new Error('geen verbinding'), { status: 0 }); }
  const tekst = await r.text();
  if (!r.ok) throw Object.assign(new Error('fout ' + r.status), { status: r.status });
  return tekst ? JSON.parse(tekst) : null;
}
const roep = (functie, args, token) => stuur('/rest/v1/rpc/' + functie, args, token);

// munten zoals de schermen ze gebruiken: { code, waarde, reeks, vondsten: [{ nr, plek, dag, naam, bericht, wacht, start }] }
export const haalMunten = code => roep('openbaar', code ? { p_code: code } : {});
// Een willekeurig nummer voor dit toestel, alleen voor de regel "12 uur per munt per toestel". Ontstaat pas bij de eerste pin.
// Het nummer verdwijnt zodra de site na de wachttijd weer opengaat: langer bewaren is nergens voor nodig.
let noodnummer = null; // als de browser niets wil bewaren
const NUMMER = 'wki-toestel', TOT = 'wki-toestel-tot', WACHTTIJD = 12 * 3600e3 + 300e3;
function ruimOp() { try { if (!(Number(localStorage.getItem(TOT)) > Date.now())) { localStorage.removeItem(NUMMER); localStorage.removeItem(TOT); } } catch {} }
ruimOp();
function toestel(maak) {
  ruimOp();
  try {
    let n = localStorage.getItem(NUMMER);
    if (!/^[0-9a-f-]{36}$/.test(n ?? '')) { n = null; if (maak) localStorage.setItem(NUMMER, n = crypto.randomUUID()); }
    if (maak) localStorage.setItem(TOT, String(Date.now() + WACHTTIJD));
    return n;
  } catch { return maak ? noodnummer ??= crypto.randomUUID() : noodnummer; }
}
export const magPinnen = (code, sleutel) => roep('mag_pinnen', { p_code: code, p_sleutel: sleutel, p_toestel: toestel(false) });
export const pin = (code, sleutel, plek, naam, bericht) => roep('pin', {
  p_code: code, p_sleutel: sleutel, p_postcode: plek.postcode ?? null, p_land: plek.land ?? null, p_naam: naam || null, p_bericht: bericht || null, p_toestel: toestel(true) });

export async function haalBestand(naam) {
  const r = await fetch(BASIS + 'data/' + naam);
  if (!r.ok) throw Object.assign(new Error('fout ' + r.status), { status: r.status });
  return r.json();
}

/* ---------- beheer ---------- */
const VAK = 'wki-beheer';
const lees = () => { try { return JSON.parse(localStorage.getItem(VAK)); } catch { return null; } };
const bewaar = s => { try { if (s) localStorage.setItem(VAK, JSON.stringify({ token: s.access_token, ververs: s.refresh_token, tot: Date.now() + s.expires_in * 1000 })); else localStorage.removeItem(VAK); } catch {} };

let bezig = null;
async function token() {
  const s = lees(); if (!s) return null;
  if (s.tot - Date.now() > 60000) return s.token;
  bezig ??= stuur('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.ververs }).then(n => { bewaar(n); return n.access_token; },
    e => { if (e.status >= 400 && e.status < 500) { bewaar(null); return null; } throw e; }).finally(() => { bezig = null; });
  return bezig;
}
export const logIn = async (email, password) => bewaar(await stuur('/auth/v1/token?grant_type=password', { email, password }));
export async function logUit() { const s = lees(); bewaar(null); if (s) await stuur('/auth/v1/logout', {}, s.token).catch(() => {}); }
export async function isBeheerder() {
  const k = await token(); if (!k) return null; // null: niet ingelogd
  try { return await roep('ben_ik_beheerder', {}, k); } catch (e) { if (e.status === 401) { bewaar(null); return null; } throw e; }
}
export async function beheer(functie, args = {}) { return roep(functie, args, await token()); }
