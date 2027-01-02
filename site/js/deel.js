// Deelplaatje van 1080 x 1350. De sleutel komt hier nooit in voor.
import { el } from './dom.js';
import { t, tn, km, TITEL } from './taal.js';
import { geo } from './geo.js';
import { gebied, reken, bezocht } from './reken.js';
import { KLEUR, muntCanvas, muntNaam, muntVol } from './munt.js';
import { tekenBasis, tekenSpoor } from './kaart.js';

export async function deelplaatje(m) {
  await document.fonts.load('800 40px Gabarito');
  const c = el('canvas', { width: 1080, height: 1350, role: 'img', 'aria-label': t('deelAlt', { munt: muntVol(m) }) }), x = c.getContext('2d'), r = reken(m);
  x.fillStyle = '#cfe5ec'; x.fillRect(0, 0, 1080, 1350);
  const [a, b, e, d] = geo.doos, k = Math.min(960 / (e - a), 1000 / (d - b)), tx = 612 - (a + e) / 2 * k, ty = 795 + (b + d) / 2 * k;
  x.setTransform(k, 0, 0, k, tx, ty); tekenBasis(x, k, bezocht([m])); x.strokeStyle = '#a9c6d1'; x.lineWidth = 2 / k; x.stroke(geo.provLijn); x.setTransform(1, 0, 0, 1, 0, 0);
  const eind = tekenSpoor(x, (p, q) => [p * k + tx, -q * k + ty], m, 9);
  for (const s of m.vondsten) { const g = gebied(s); if (!g) continue; x.beginPath(); x.arc(g.x * k + tx, -g.y * k + ty, 11, 0, 7); x.fillStyle = '#fdfefd'; x.fill(); x.lineWidth = 6; x.strokeStyle = KLEUR[m.reeks]; x.stroke(); }
  if (eind) muntCanvas(x, ...eind, 44, m);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#12303b';
  x.font = '850 112px Gabarito'; x.fillText(TITEL, 64, 158);
  if (t('ondertitel')) { x.font = '600 40px Gabarito'; x.fillText(t('ondertitel'), 68, 210); }
  x.font = '850 128px Gabarito'; x.fillText(km(r.gereisd), 64, 332);
  x.font = '500 44px Gabarito'; x.fillText(`${t('gereisd')}, ${tn('vinders', r.vinders)}`, 64, 392);
  x.font = '700 44px Gabarito'; x.fillText(muntVol(m), 64, 1286);
  x.font = '500 24px Gabarito'; x.textAlign = 'right'; x.fillStyle = '#3d5b69'; x.fillText(t('bronKort'), 1016, 1322); // verplichte naamsvermelding, ook op een los plaatje
  return c;
}
