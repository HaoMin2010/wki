import { sv } from './dom.js';
import { t } from './taal.js';

export const KLEUR = { 1: '#f5761a', 2: '#0b7a4b' };

/* Eenvoudige getekende munten, geen kopie van echte munten. Maten in verhouding. */
export const MUNT = {
  10: { mm: 19.75, buiten: '#dcae3c', binnen: '#efcb68', cijfer: '10', soort: 'cent' },
  20: { mm: 22.25, buiten: '#dcae3c', binnen: '#efcb68', cijfer: '20', soort: 'cent' },
  50: { mm: 24.25, buiten: '#dcae3c', binnen: '#efcb68', cijfer: '50', soort: 'cent' },
  100: { mm: 23.25, buiten: '#e3b94b', binnen: '#dfe5e8', cijfer: '1', soort: 'euro' },
  200: { mm: 25.75, buiten: '#b4c0c6', binnen: '#efcb68', cijfer: '2', soort: 'euro' },
};
export const muntNaam = m => `${MUNT[m.waarde].cijfer} ${MUNT[m.waarde].soort}`;
export const muntVol = m => `${muntNaam(m)}, ${t('reeks', { n: m.reeks }).toLowerCase()}`; // codes tonen we bezoekers niet
export function muntSvg(m, maat) {
  const s = MUNT[m.waarde], px = Math.round(maat * s.mm / 25.75);
  const tekst = (y, g, i) => sv('text', { x: 50, y, 'text-anchor': 'middle', 'font-size': g, 'font-weight': 800, 'font-family': 'Gabarito', fill: '#3b2f10' }, i);
  return sv('svg', { class: 'munt', viewBox: '0 0 100 100', width: px, height: px, 'aria-hidden': 'true' },
    sv('circle', { cx: 50, cy: 50, r: 49, fill: s.buiten }),
    sv('circle', { cx: 50, cy: 50, r: m.waarde >= 100 ? 35 : 42, fill: s.binnen }),
    tekst(m.waarde >= 100 ? 60 : 58, m.waarde >= 100 ? 46 : 42, s.cijfer), tekst(m.waarde >= 100 ? 74 : 76, 15, s.soort));
}
export function muntCanvas(c, x, y, r, m) {
  const s = MUNT[m.waarde];
  const rond = (q, kleur) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.fillStyle = kleur; c.fill(); };
  rond(r + 3, KLEUR[m.reeks]); rond(r, s.buiten); rond(r * (m.waarde >= 100 ? .74 : .86), s.binnen);
  c.fillStyle = '#3b2f10'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${r * 1.1}px Gabarito`; c.fillText(s.cijfer, x, y + r * .06);
}
