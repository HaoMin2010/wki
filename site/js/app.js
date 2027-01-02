// Start de juiste pagina: thuis, munt, beheer, privacy of weg (404).
import { el } from './dom.js';
import { TEKST, TITEL, t, tn, taal, zetTaal, getal, km, tijdstip, moment, land } from './taal.js';
import { muntSvg, muntNaam, muntVol } from './munt.js';
import { geo, zetGeo } from './geo.js';
import { gebied, plek, reken, bezocht, plaatsenVan, provinciesVan } from './reken.js';
import { maakKaart } from './kaart.js';
import { deelplaatje } from './deel.js';
import { maakZoeker, vraagGps } from './plek.js';
import { BASIS, SITE, adres } from './instellingen.js';
import * as api from './api.js';
import { schermBeheer } from './beheer.js';
import { schermPrivacy } from './privacy.js';

const { pagina, munt: CODE } = document.documentElement.dataset;
const main = document.getElementById('main');
let opruimen = [];
// Alles wat op het scherm staat komt uit deze staat, zodat wisselen van taal niets kwijtraakt.
const staat = { munten: null, stuk: false, sleutel: null, mag: null, baas: false, scherm: 'spoor', plek: null, gpsFout: null, pinFout: null, naam: '', bericht: '', bezig: false, gepind: null, startKlaar: false };
const zoekPlek = maakZoeker(api.haalBestand);

/* ---------- onderdelen ---------- */
const kop = (...k) => el('h1', { tabindex: -1, ...(k.length === 1 && k[0] === TITEL ? { lang: 'nl' } : {}) }, ...k);
const kaartvak = k => { opruimen.push(k.weg); return el('div', { class: 'kaartvak' }, k.vak, el('p', { class: 'bronnen' }, t('bron'), ' ', el('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.nl', rel: 'noreferrer' }, 'CC BY 4.0'))); };
const foutvak = (sleutel, w) => el('div', { class: 'fout', role: 'alert' }, el('strong', {}, t(sleutel)), t(sleutel + 'Uitleg', w));
const eerlijk = (tekst = 'eerlijk') => el('p', {}, el('strong', {}, t('eerlijkKop')), ' ', t(tekst));
const regelLink = () => el('p', { class: 'ruimte' }, el('a', { href: BASIS + 'privacy/#spelregels' }, t('regelLink')));
const intro = () => [kop(TITEL), t('ondertitel') ? el('p', { class: 'ondertitel' }, t('ondertitel')) : null, el('p', {}, t('intro'))];
const stukvak = () => el('div', { class: 'fout ruimte', role: 'alert' }, el('strong', {}, t('stuk')), el('p', {}, t('stukUitleg')), el('button', { class: 'klein-knop ruimte', type: 'button', onclick: start }, t('opnieuw')));

/* ---------- algemene pagina ---------- */
function schermThuis() {
  const wacht = !geo || !staat.munten;
  if (wacht) return [el('div', { class: 'intro' }, intro(), staat.stuk ? stukvak() : el('p', { class: 'laden' }, t('laden')))];
  const munten = staat.munten, b = bezocht(munten), stand = munten.map(m => ({ m, r: reken(m) })), actief = stand.filter(q => q.m.vondsten.length);
  const teller = el('div', { class: 'teller' }, el('p', {}, el('b', {}, getal(b.size)), el('span', {}, tn('pcs', b.size))), el('p', {}, el('b', {}, `${provinciesVan(b)}/12`), el('span', {}, tn('prov', provinciesVan(b)))));
  const kiezer = el('section', { class: 'sectie' }, el('h2', {}, t('kies')), [1, 2].map(n => el('div', { class: `reeks r${n}` }, el('h3', {}, t('reeks', { n })),
    el('ul', {}, munten.filter(m => m.reeks === n).map(m => el('li', {}, el('a', { href: adres(m.code), 'aria-label': m.geblokkeerd ? `${muntVol(m)}, ${t('vervallen')}` : muntVol(m), class: m.geblokkeerd ? 'vervallen' : null }, muntSvg(m, 54), m.geblokkeerd ? el('span', {}, t('vervallen')) : null)))))));
  const thuis = el('div', { class: 'thuis' }, el('div', { class: 'intro' }, intro(), actief.length ? teller : null), kaartvak(maakKaart({ munten })), kiezer);
  if (!actief.length) { thuis.append(el('section', { class: 'sectie' }, eerlijk('eerlijkThuis'), regelLink())); return [thuis]; }

  const per = [1, 2].map(n => { const mn = munten.filter(m => m.reeks === n), q = bezocht(mn); return { n, som: mn.reduce((s, m) => s + reken(m).verst, 0), pl: plaatsenVan(q), pr: provinciesVan(q) }; });
  const strijd = el('section', { class: 'sectie' }, el('h2', {}, t('strijd')), el('div', { class: 'strijd' },
    per.map(q => el('div', { class: `r${q.n}` }, el('p', { class: 'naam' }, t('reeks', { n: q.n })), el('p', { class: 'stand' }, km(q.som)))),
    el('div', { class: 'balk', 'aria-hidden': 'true' }, per.map(q => { const i = el('i', { class: `r${q.n}` }); i.style.flexGrow = Math.max(1, q.som); return i; })),
    per.map(q => el('div', { class: 'klein' }, el('p', {}, `${q.pr} ${tn('prov', q.pr)}`), el('p', {}, tn('plaatsen', q.pl))))), el('p', { class: 'zacht' }, t('strijdUitleg')));
  const top = f => actief.reduce((p, q) => q.r[f] > p.r[f] ? q : p);
  const rij = (label, f, w) => { const q = top(f); return q.r[f] ? el('div', {}, el('dt', {}, label), el('dd', {}, el('b', {}, w(q.r[f]))), el('a', { href: adres(q.m.code), 'aria-label': muntVol(q.m) }, muntSvg(q.m, 44), t('reeks', { n: q.m.reeks }))) : null; };
  const rijen = [rij(t('verst'), 'verst', km), rij(t('sprong'), 'sprong', km), rij(t('stilte'), 'stil', n => tn('dagen', n)), rij(t('meeste'), 'vinders', n => tn('vinders', n))].filter(Boolean);
  thuis.append(strijd); if (rijen.length) thuis.append(el('section', { class: 'sectie' }, el('h2', {}, t('records')), el('dl', { class: 'records' }, rijen)));
  thuis.append(el('section', { class: 'sectie' }, el('h2', {}, t('eerlijkKop')), el('p', {}, t('eerlijkThuis')), regelLink()));
  return [thuis];
}

/* ---------- spoor ---------- */
function stapTekst(s) {
  if (s.start) return [el('p', { class: 'leuk' }, t('start')), el('p', {}, t('startTekst', { plek: plek(s) }))];
  if (s.wacht) return [el('p', {}, t('gevonden', { plek: plek(s) })), el('span', { class: 'wacht' }, t('wacht'))];
  return [el('p', { class: 'leuk' }, t('leuk', { naam: s.naam || t('anoniem') })), el('p', {}, t('ik', { plek: plek(s) })), s.bericht ? el('blockquote', {}, `"${s.bericht}"`) : null];
}
const MIS = { sleutel: 'misSleutel', te_vaak: 'misVaak', te_snel: 'misSnel', geblokkeerd: 'misBlok', geen_start: 'misStart', plek: 'misPlek', tekst: 'misTekst', net: 'misNet' };
const misvak = f => foutvak(MIS[f.fout] || 'misNet', { tijd: f.vanaf ? moment(f.vanaf) : '' });

function schermSpoor(m) {
  const r = reken(m), gestart = m.vondsten.length > 0;
  const boven = el('div', { class: 'intro' }, el('div', { class: 'kop' }, muntSvg(m, 92), el('div', {}, kop(muntNaam(m)), el('p', { class: 'bolletje onder-kop' }, t('reeks', { n: m.reeks })))));
  const uitleg = () => el('div', { class: 'melding ruimte' }, el('strong', {}, t('zelf')), t('dicht'));
  if (m.test) boven.append(el('p', {}, el('span', { class: 'test' }, t('testmunt'))));
  if (staat.startKlaar) boven.append(el('p', { class: 'melding ruimte', role: 'status' }, t('startKlaar')));
  if (m.geblokkeerd) boven.append(el('div', { class: 'melding ruimte' }, el('strong', {}, t('misBlok')), t(gestart ? 'misBlokUitleg' : 'blokGeenStart')));
  else if (staat.mag && !staat.mag.ok) { const f = misvak(staat.mag); f.classList.add('ruimte'); boven.append(f); }
  if (!gestart) { if (!staat.mag && !m.geblokkeerd) boven.append(el('p', {}, t('nietGestart'))); return [el('div', { class: `spoor r${m.reeks}` }, boven, kaartvak(maakKaart({ munten: [m], alle: staat.munten })))]; }
  boven.append(el('div', { class: 'cijfers' }, el('p', {}, el('b', {}, km(r.gereisd)), el('span', {}, t('gereisd'))), el('p', {}, el('b', {}, getal(r.vinders)), el('span', {}, tn('vinderLabel', r.vinders))), el('p', {}, el('b', {}, km(r.verst)), el('span', {}, t('vanStart')))));
  const kaart = maakKaart({ munten: [m], spoor: m, alle: staat.munten }), vak = kaartvak(kaart), bij = el('span', { role: 'status' });
  let stop = null;
  const knop = el('button', { class: 'knop', type: 'button', onclick: () => {
    if (stop) { stop(); return; }
    knop.textContent = t('stop');
    stop = kaart.speel(i => { const s = m.vondsten[i], g = gebied(s), naam = g ? g.l : land(s.plek); bij.textContent = i ? t('stap', { n: i, plek: naam }) : `${t('start')}: ${naam}`; }, () => { stop = null; knop.textContent = t('speel'); bij.textContent = ''; });
  } }, t('speel'));
  opruimen.push(() => stop?.());
  if (m.vondsten.length > 1) vak.insertBefore(el('div', { class: 'speel' }, knop, bij), vak.lastChild);
  const lijst = el('ol', { class: 'stappen' }, m.vondsten.map((s, i) => el('li', { class: s.start ? 'start' : null }, el('span', { class: 'nr', 'aria-hidden': 'true' }, i || ''), stapTekst(s), el('div', {}, el('time', { datetime: s.tijd }, tijdstip(s.tijd))))).reverse());
  if (m.geblokkeerd) lijst.prepend(el('li', { class: 'einde' }, el('span', { class: 'nr', 'aria-hidden': 'true' }, '×'), el('p', { class: 'leuk' }, t('blokKop')), el('p', {}, t('blokEinde'))));
  return [el('div', { class: `spoor r${m.reeks}` }, boven, vak, el('section', { class: 'sectie' }, el('h2', {}, t('stappen')), lijst, m.geblokkeerd ? null : uitleg()))];
}

/* ---------- na het scannen ---------- */
// Kiest iemand "geschat" of "blokkeren", dan mag een site niet zelf opnieuw om de exacte locatie vragen. Dat kan alleen via de instellingen.
const toestel = /Android/i.test(navigator.userAgent) ? 'Android' : /iPhone|iPad/i.test(navigator.userAgent) ? 'Iphone' : 'Ander';
function gpsvak(fout) {
  const vak = foutvak(GPS[fout] || 'gpsGeen');
  if (fout === 'geschat' || fout === 'geweigerd') vak.append(el('ol', {}, TEKST[taal]['exact' + toestel].map(s => el('li', {}, s))));
  return vak;
}
const GPS = { geschat: 'gpsGeschat', geweigerd: 'gpsGeweigerd', geen_signaal: 'gpsGeen', geen_gps: 'gpsGeen', te_lang: 'gpsLang', onnauwkeurig: 'gpsOn', water: 'gpsWater', net: 'misNet' };
async function bepaal() {
  staat.bezig = true; staat.gpsFout = null; staat.pinFout = null; teken();
  let uit;
  try { uit = await zoekPlek(await vraagGps()); } catch (e) { uit = { fout: typeof e === 'string' ? e : 'net' }; }
  staat.bezig = false;
  if (uit.postcode && !geo.gebieden.has(uit.postcode)) uit = { fout: 'net' };
  if (uit.fout) { staat.gpsFout = uit.fout; staat.plek = null; } else staat.plek = uit;
  teken(); main.querySelector(uit.fout ? '.fout' : '.plek')?.scrollIntoView({ block: 'nearest' });
  if (!uit.fout) main.querySelector('.plek').focus({ preventScroll: true });
}
async function zetOpKaart() {
  staat.bezig = true; staat.pinFout = null; teken();
  let r;
  try {
    r = staat.scherm === 'start' ? await api.beheer('zet_start', { p_code: CODE, p_sleutel: staat.sleutel, p_postcode: staat.plek.postcode ?? null })
      : await api.pin(CODE, staat.sleutel, staat.plek, staat.naam.trim(), staat.bericht.trim());
  } catch { r = { ok: false, fout: 'net' }; }
  staat.bezig = false;
  if (!r.ok) {
    if (['plek', 'tekst', 'net'].includes(r.fout)) staat.pinFout = r; else { staat.mag = r; staat.scherm = 'spoor'; }
    return teken(true);
  }
  staat.sleutel = null;
  staat.munten = await api.haalMunten(CODE).catch(() => staat.munten);
  if (staat.scherm === 'start') { staat.startKlaar = true; staat.scherm = 'spoor'; } else { staat.gepind = r; staat.scherm = 'gepind'; }
  teken(true);
}
function schermScan(m) {
  const isStart = staat.scherm === 'start', blad = el('div', { class: 'blad' });
  const veld = (soort, naam, max, kenm) => {
    const teller = el('span'), tel = () => { teller.textContent = `${t('magLeeg')}, ${[...inv.value].length}/${max}`; };
    const inv = el(soort, { id: 'v-' + naam, maxlength: max, autocomplete: 'off', ...kenm, oninput: () => { staat[naam] = inv.value; tel(); } });
    inv.value = staat[naam]; tel();
    return el('div', { class: 'veld' }, el('label', { for: 'v-' + naam }, t(naam), teller), inv);
  };
  if (staat.gpsFout) blad.append(gpsvak(staat.gpsFout));
  if (staat.pinFout) blad.append(misvak(staat.pinFout));
  if (!staat.plek) blad.append(el('p', {}, t('waarom')), el('p', {}, el('strong', {}, t('kiesExact'))), el('button', { class: 'knop', type: 'button', disabled: staat.bezig, onclick: bepaal }, t(staat.bezig ? 'zoekt' : staat.gpsFout ? 'opnieuw' : 'zoek')));
  else {
    const g = geo.gebieden.get(staat.plek.postcode);
    blad.append(el('div', { class: 'plek', tabindex: -1 }, t('jeBent'), el('b', {}, g ? g.p : land(staat.plek.land)), g ? `${g.l}, ${g.v}` : ''));
    if (!isStart) blad.append(el('p', {}, t('openbaar')), veld('input', 'naam', 20), veld('textarea', 'bericht', 140, { rows: 3 }), eerlijk());
    blad.append(el('button', { class: 'knop', type: 'button', disabled: staat.bezig || (isStart && !g), onclick: zetOpKaart }, t(staat.bezig ? 'bezig' : isStart ? 'startZet' : 'zet')),
      el('button', { class: 'klein-knop', type: 'button', disabled: staat.bezig, onclick: bepaal }, t('andere')));
  }
  blad.append(el('p', { class: 'zacht' }, t('privacy'), ' ', el('a', { href: BASIS + 'privacy/' }, t('privacyLink'))));
  return [el('div', { class: 'smal' }, muntSvg(m, 150), m.test ? el('p', {}, el('span', { class: 'test' }, t('testmunt'))) : null, kop(t(isStart ? 'startZet' : 'hebbes')),
    el('p', {}, isStart ? t('startUitleg', { munt: muntVol(m) }) : t('hebbesUitleg', { munt: muntNaam(m), n: m.vondsten.length })), blad)];
}

/* ---------- na het pinnen ---------- */
function schermGepind(m) {
  const deel = el('div', { class: 'deel' }), url = SITE + m.code + '/'; // nooit met sleutel
  let beeld = null;
  const blob = () => new Promise(ok => beeld.toBlob(ok, 'image/png'));
  const bewaar = async () => { if (!beeld) return; const u = URL.createObjectURL(await blob()); el('a', { href: u, download: 'waar-kom-ik.png' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  let plaatje = null; // vooraf klaarzetten: delen moet direct na de tik gebeuren
  const stuur = async () => {
    const d = plaatje && { files: [new File([plaatje], 'waar-kom-ik.png', { type: 'image/png' })], text: `${t('deelTekst', { km: km(reken(m).gereisd) })} ${url}` };
    if (d && navigator.canShare?.(d)) { try { await navigator.share(d); } catch (e) { if (e.name !== 'AbortError') bewaar(); } } else bewaar();
  };
  deelplaatje(m).then(async c => { beeld = c; deel.append(c); plaatje = await blob(); });
  return [el('div', { class: 'smal' }, muntSvg(m, 110), m.test ? el('p', {}, el('span', { class: 'test' }, t('testmunt'))) : null, kop(t('nummer', { n: staat.gepind.nummer })), staat.gepind.nieuw ? el('p', { class: 'melding' }, el('strong', {}, t('nieuw'))) : null,
    el('p', { class: 'groter' }, t('geefUit')), el('p', { class: 'zacht' }, t('tip')), deel,
    el('div', { class: 'naast' }, el('button', { class: 'knop', type: 'button', onclick: stuur }, t('deel')), el('button', { class: 'knop licht', type: 'button', onclick: bewaar }, t('download'))),
    el('p', {}, el('a', { href: adres(m.code) }, t('bekijk'))))];
}

function schermMunt() {
  const m = staat.munten?.find(q => q.code === CODE);
  if (!geo || !m) return [el('div', { class: 'intro' }, kop(TITEL), staat.stuk ? stukvak() : el('p', { class: 'laden' }, t('laden')))];
  if (staat.scherm === 'gepind') return schermGepind(m);
  if (staat.scherm === 'scan' || staat.scherm === 'start') return schermScan(m);
  return schermSpoor(m);
}

/* ---------- tekenen en starten ---------- */
const schermen = { thuis: schermThuis, munt: schermMunt, privacy: schermPrivacy, beheer: () => schermBeheer(),
  weg: () => [el('div', { class: 'smal' }, kop(t('weg')), el('p', {}, el('a', { href: BASIS }, t('terug'))))] };
function teken(focus = false) {
  opruimen.forEach(f => f()); opruimen = [];
  document.documentElement.lang = taal;
  document.getElementById('boven').replaceChildren(...[pagina === 'thuis' ? null : el('a', { href: BASIS }, t('terug')), el('div', { class: 'taal', role: 'group', 'aria-label': t('taal') },
    Object.keys(TEKST).map(q => el('button', { type: 'button', lang: q, 'aria-pressed': String(taal === q), 'aria-label': q === 'nl' ? 'Nederlands' : 'English', onclick: () => { zetTaal(q); teken(); document.querySelector(`.taal [lang=${q}]`).focus(); } }, q.toUpperCase())))].filter(Boolean));
  main.replaceChildren(...schermen[pagina]());
  document.getElementById('voet').replaceChildren(el('a', { href: BASIS + 'privacy/' }, t('privacyLink')));
  if (focus) { scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); }
}

async function start() {
  staat.stuk = false; teken();
  if (pagina === 'privacy' && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); // de tekst bestaat pas na het tekenen
  if (pagina !== 'thuis' && pagina !== 'munt') return;
  const sleutel = pagina === 'munt' ? window.pakSleutel?.() : null;
  if (sleutel) Object.assign(staat, { sleutel, mag: null, scherm: 'spoor', plek: null, gpsFout: null, pinFout: null, gepind: null, startKlaar: false });
  try {
    const [kaart, munten, mag] = await Promise.all([geo ? null : api.haalBestand('nl.json'), api.haalMunten(CODE), staat.sleutel && !staat.mag ? api.magPinnen(CODE, staat.sleutel) : staat.mag]);
    if (kaart) zetGeo(kaart);
    Object.assign(staat, { munten, mag });
    if (staat.sleutel && mag) {
      if (mag.ok) staat.scherm = 'scan';
      else if (mag.fout === 'geen_start' && await api.isBeheerder().catch(() => false)) { staat.scherm = 'start'; staat.mag = null; }
      else staat.sleutel = null;
    }
  } catch { staat.stuk = true; }
  teken();
  if (staat.scherm === 'scan' || staat.scherm === 'start') api.haalBestand('plek.json').catch(() => {}); // alvast ophalen, dan is zoeken straks snel
}
addEventListener('sleutel', start);
start();
