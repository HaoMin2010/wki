// Beheerpagina: inloggen, nakijken, verwijderen en blokkeren. De database controleert elke stap opnieuw.
import { el } from './dom.js';
import { t, tn, tijdstip, land } from './taal.js';
import { muntSvg, muntVol } from './munt.js';
import { geo, zetGeo } from './geo.js';
import * as api from './api.js';

const s = { wie: undefined, munten: null, fout: null, open: new Set() }; // wie: null = niet ingelogd, false = geen beheerder, true = beheerder
const wortel = el('div', { class: 'smal' });
const kop = () => el('h1', { tabindex: -1 }, t('beheer'));
const plek = v => { const g = geo.gebieden.get(v.plek); return g ? `${g.p}, ${g.l}, ${g.v}` : land(v.plek); };

async function laad() {
  s.fout = null;
  try {
    s.wie = await api.isBeheerder();
    if (s.wie) { const [munten, kaart] = await Promise.all([api.beheer('beheer_overzicht'), geo ? null : api.haalBestand('nl.json')]); if (kaart) zetGeo(kaart); s.munten = munten; }
  } catch { s.fout = 'net'; }
  vul();
}
async function doe(functie, args) {
  try { const r = await api.beheer(functie, args); if (r && r.ok === false && r.fout === 'start_met_vondsten') { s.fout = 'start'; return vul(); } } catch { s.fout = 'net'; return vul(); }
  await laad();
}

function login() {
  const mail = el('input', { type: 'email', id: 'mail', autocomplete: 'username', required: true }), ww = el('input', { type: 'password', id: 'ww', autocomplete: 'current-password', required: true });
  const knop = el('button', { class: 'knop' }, t('inloggen')), fout = el('div', { role: 'alert' });
  return el('form', { class: 'blad', onsubmit: async e => {
    e.preventDefault(); knop.disabled = true; fout.replaceChildren();
    try { await api.logIn(mail.value.trim(), ww.value); ww.value = ''; await laad(); }
    catch (x) { knop.disabled = false; fout.replaceChildren(el('div', { class: 'fout' }, t(x.status ? 'inlogFout' : 'misNet'))); }
  } }, el('div', { class: 'veld' }, el('label', { for: 'mail' }, t('mail')), mail), el('div', { class: 'veld' }, el('label', { for: 'ww' }, t('wachtwoord')), ww), fout, knop);
}
function vraagWeg(m, v) {
  const d = el('dialog', { 'aria-labelledby': 'dlg' }, el('h2', { id: 'dlg' }, t('zeker')), el('p', {}, t('zekerUitleg', { code: m.code, plek: plek(v) })),
    el('div', { class: 'naast' }, el('button', { class: 'klein-knop', type: 'button', autofocus: true, onclick: () => d.close() }, t('neem')),
      el('button', { class: 'klein-knop weg', type: 'button', onclick: () => { d.close(); doe('verwijder_vondst', { p_nr: v.nr }); } }, t('verwijder'))));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}
const wegKnop = (m, v) => el('button', { class: 'klein-knop weg', type: 'button', onclick: () => vraagWeg(m, v) }, t('verwijder'));

function vul() {
  const fout = s.fout && el('div', { class: 'fout', role: 'alert' }, t(s.fout === 'start' ? 'startMet' : 'misNetUitleg'));
  const uit = el('button', { class: 'klein-knop', type: 'button', onclick: async () => { await api.logUit(); s.munten = null; laad(); } }, t('uitloggen'));
  if (s.wie === undefined) return wortel.replaceChildren(...[kop(), fout || el('p', {}, t('zoekt')), fout && el('button', { class: 'klein-knop', type: 'button', onclick: laad }, t('opnieuw'))].filter(Boolean));
  if (s.wie === null) return wortel.replaceChildren(...[kop(), fout, login()].filter(Boolean));
  if (!s.wie) return wortel.replaceChildren(kop(), el('p', {}, t('geenBaas')), uit);
  if (!s.munten || !geo) return wortel.replaceChildren(kop(), fout || el('p', {}, t('zoekt')), el('button', { class: 'klein-knop', type: 'button', onclick: laad }, t('opnieuw')));
  const rij = s.munten.flatMap(m => m.vondsten.filter(v => v.naamWacht || v.berichtWacht).map(v => ({ m, v }))).sort((a, b) => a.v.nr - b.v.nr);
  const keur = (v, veld) => v[veld + 'Wacht'] ? el('div', { class: 'keur' }, el('p', {}, el('small', {}, t(veld)), v[veld]),
    el('button', { class: 'klein-knop ja', type: 'button', 'aria-label': `${t('goed')}: ${t(veld)}`, onclick: () => doe('keur', { p_nr: v.nr, p_veld: veld, p_goed: true }) }, t('goed')),
    el('button', { class: 'klein-knop', type: 'button', 'aria-label': `${t('af')}: ${t(veld)}`, onclick: () => doe('keur', { p_nr: v.nr, p_veld: veld, p_goed: false }) }, t('af'))) : null;
  wortel.replaceChildren(...[kop(), uit, fout,
    el('section', { class: 'lijst ruimte' }, el('h2', {}, t('wachtrij')), rij.length ? rij.map(({ m, v }) => el('div', { class: 'kaartje' },
      el('div', { class: 'beheer-munt' }, muntSvg(m, 44), el('span', {}, el('b', {}, muntVol(m)), el('br'), m.code, el('br'), plek(v), el('br'), el('time', { class: 'zacht', datetime: v.tijd }, tijdstip(v.tijd)))),
      keur(v, 'naam'), keur(v, 'bericht'), el('div', { class: 'keur' }, wegKnop(m, v)))) : el('p', {}, t('klaar'))),
    el('section', { class: 'lijst ruimte-groot' }, el('h2', {}, t('munten')), s.munten.map(m => {
      const d = el('details', { open: s.open.has(m.code), ontoggle: () => d.open ? s.open.add(m.code) : s.open.delete(m.code) }, el('summary', {}, t('alleVondsten')),
        m.vondsten.map(v => el('div', { class: 'keur' }, el('p', {}, v.start ? `${t('start')}: ` : '', plek(v), el('small', {}, tijdstip(v.tijd), v.naam ? `, ${v.naam}` : '', v.bericht ? `: ${v.bericht}` : '')), wegKnop(m, v))));
      return el('div', { class: 'kaartje' }, el('div', { class: 'beheer-munt' }, muntSvg(m, 40), el('span', {}, el('b', {}, m.test ? t('testNaam') : muntVol(m)), el('br'), m.code, el('br'),
        m.geblokkeerd ? t('geblokkeerd') : m.vondsten.length ? tn('vinders', m.vondsten.length - 1) : t('misStart')),
        el('button', { class: 'klein-knop', type: 'button', onclick: () => doe('blokkeer', { p_code: m.code, p_aan: !m.geblokkeerd }) }, t(m.geblokkeerd ? 'deblok' : 'blok'))), m.vondsten.length ? d : null);
    }))].filter(Boolean));
}
let gestart = false;
export function schermBeheer() { if (!gestart) { gestart = true; laad(); } vul(); return [wortel]; }
