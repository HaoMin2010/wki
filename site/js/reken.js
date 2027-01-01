// Rekenregels: zie MASTERPROMPT.md, hoofdstuk 4.
import { geo } from './geo.js';
import { land } from './taal.js';

export const dagenSinds = (dag, nu = new Date()) => Math.max(0, Math.round((Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate()) - Date.parse(dag)) / 864e5));
export const gebied = s => geo.gebieden.get(s.plek);
const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const plek = s => { const g = gebied(s); return g ? `${g.p}, ${g.l}, ${g.v}` : land(s.plek); };
export function reken(m) {
  const r = { vinders: Math.max(0, m.vondsten.length - 1), gereisd: 0, verst: 0, sprong: 0, stil: 0 }, st = m.vondsten[0];
  m.vondsten.forEach((s, i) => {
    const g = gebied(s); if (!g || !i) return;
    r.verst = Math.max(r.verst, afstand(gebied(st), g));
    const vorig = gebied(m.vondsten[i - 1]); // buitenland ertussen: sprong telt niet
    if (vorig) { const d = afstand(vorig, g); r.gereisd += d; r.sprong = Math.max(r.sprong, d); }
  });
  if (st) r.stil = dagenSinds(m.vondsten.at(-1).dag);
  return r;
}
export function bezocht(munten) { // postcode -> { reeks van laatste bezoek, munten }
  const b = new Map();
  for (const { m, s } of munten.flatMap(m => m.vondsten.map(s => ({ m, s }))).sort((a, c) => a.s.nr - c.s.nr)) {
    if (!gebied(s)) continue;
    const q = b.get(s.plek) || { munten: new Set() }; q.reeks = m.reeks; q.munten.add(m); b.set(s.plek, q);
  }
  return b;
}
export const plaatsenVan = b => new Set([...b.keys()].map(p => { const g = geo.gebieden.get(p); return g.l + '|' + g.v; })).size;
export const provinciesVan = b => new Set([...b.keys()].map(p => geo.gebieden.get(p).v)).size;
