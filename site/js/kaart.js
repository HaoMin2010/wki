import { el } from './dom.js';
import { t } from './taal.js';
import { geo, gebiedOp } from './geo.js';
import { gebied, reken, bezocht } from './reken.js';
import { KLEUR, muntSvg, muntCanvas, muntVol } from './munt.js';
import { adres } from './instellingen.js';

const rustig = matchMedia('(prefers-reduced-motion: reduce)');
export function tekenBasis(c, k, bez) {
  c.fillStyle = '#fdfefd'; c.fill(geo.land);
  for (const [p, q] of bez) { const g = geo.gebieden.get(p); c.fillStyle = c.strokeStyle = KLEUR[q.reeks]; c.fill(g.pad); }
}
const boog = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return [(a[0] + b[0]) / 2 - dy * .12, (a[1] + b[1]) / 2 + dx * .12]; };
const opBoog = (a, q, b, u) => [0, 1].map(i => (1 - u) ** 2 * a[i] + 2 * u * (1 - u) * q[i] + u * u * b[i]);
export function tekenSpoor(c, naar, m, dik, tot = Infinity) {
  // tot: aantal stappen, mag een breuk zijn voor het afspelen. Geeft het eindpunt terug.
  let eind = null;
  c.strokeStyle = KLEUR[m.reeks]; c.lineCap = 'round';
  for (let i = 0; i < m.vondsten.length && i <= Math.ceil(tot); i++) {
    const g = gebied(m.vondsten[i]); if (!g) { if (i <= tot) eind = null; continue; }
    const p = naar(g.x, g.y), w = i && gebied(m.vondsten[i - 1]);
    if (!w) { if (i <= tot) eind = p; continue; }
    const a = naar(w.x, w.y), q = boog(a, p), u = Math.min(1, tot - i + 1);
    c.beginPath(); c.moveTo(...a);
    for (let s = 1; s <= 24; s++) c.lineTo(...opBoog(a, q, p, u * s / 24));
    c.lineWidth = dik + 3; c.strokeStyle = 'rgb(253 254 253 / .85)'; c.stroke();
    c.lineWidth = dik; c.strokeStyle = KLEUR[m.reeks]; c.stroke();
    eind = opBoog(a, q, p, u);
  }
  return eind;
}

export function maakKaart({ munten, spoor, alle = munten }) {
  const canvas = el('canvas', { tabindex: 0, role: 'application', 'aria-label': t('kaartlabel') });
  const hint = el('div', { class: 'hint', 'aria-hidden': 'true' }, t('hint'));
  const info = el('div', { class: 'info', hidden: true, role: 'status' });
  const alles = el('button', { class: 'alles', type: 'button', hidden: true, onclick: () => naarBeeld(thuis()) }, t('alles'));
  const vak = el('div', { class: 'kaart' }, canvas,
    alles, el('div', { class: 'knoppen' },
      el('button', { type: 'button', 'aria-label': t('in'), onclick: () => zoomStap(1.8) }, '+'),
      el('button', { type: 'button', 'aria-label': t('uit'), onclick: () => zoomStap(1 / 1.8) }, '−')), info, hint);
  const c = canvas.getContext('2d'), snel = document.createElement('canvas');
  const bez = bezocht(munten);
  let B = 0, H = 0, dpr = 1, beeld = null, k0 = 1, verplaatst = false, afspelen = null, gekozen = null, foto = null, wachtFrame = 0, natimer = 0, tokens = [];

  const naar = (x, y) => [x * beeld.k + beeld.tx, -y * beeld.k + beeld.ty];
  const terug = (sx, sy) => [(sx - beeld.tx) / beeld.k, -(sy - beeld.ty) / beeld.k];
  function passend([a, b, e, d], rand) {
    const k = Math.min((B - 2 * rand) / (e - a), (H - 2 * rand) / (d - b));
    return { k, tx: B / 2 - (a + e) / 2 * k, ty: H / 2 + (b + d) / 2 * k };
  }
  function thuis() {
    const p = spoor ? spoor.vondsten.map(gebied).filter(Boolean) : [];
    if (!p.length) return passend(geo.doos, 12);
    const xs = p.map(g => g.x), ys = p.map(g => g.y), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    const hx = Math.max(16000, (Math.max(...xs) - mx)), hy = Math.max(16000, (Math.max(...ys) - my));
    return passend([mx - hx, my - hy, mx + hx, my + hy], 52);
  }
  function klem(b) {
    const k = Math.max(k0 * .9, Math.min(.16, b.k)), [a, o, e, d] = geo.doos, r = { k, tx: b.tx, ty: b.ty };
    r.tx = Math.max(B / 2 - e * k, Math.min(B / 2 - a * k, r.tx)); r.ty = Math.max(H / 2 + o * k, Math.min(H / 2 + d * k, r.ty));
    return r;
  }
  function zet(b, doorGebruiker = true) { beeld = klem(b); verplaatst = doorGebruiker; alles.hidden = !verplaatst; vraagFrame(); }
  function rond(k, sx, sy, van = beeld) { k = Math.max(k0 * .9, Math.min(.16, k)); const f = k / van.k; return { k, tx: sx - (sx - van.tx) * f, ty: sy - (sy - van.ty) * f }; }
  let beweging = 0;
  function naarBeeld(doel, gebruiker = false) {
    cancelAnimationFrame(beweging); doel = klem(doel);
    if (rustig.matches) return zet(doel, gebruiker);
    const van = { ...beeld }, t0 = performance.now();
    const stap = nu => {
      const u = Math.max(0, Math.min(1, (nu - t0) / 240)), e = 1 - (1 - u) ** 3, k = van.k * (doel.k / van.k) ** e;
      const w = doel.k === van.k ? e : (k - van.k) / (doel.k - van.k);
      beeld = { k, tx: van.tx + (doel.tx - van.tx) * w, ty: van.ty + (doel.ty - van.ty) * w }; vraagFrame();
      if (u < 1) beweging = requestAnimationFrame(stap); else zet(doel, gebruiker);
    };
    beweging = requestAnimationFrame(stap);
  }
  const zoomStap = (f, sx = B / 2, sy = H / 2) => naarBeeld(rond(beeld.k * f, sx, sy), true);

  function vraagFrame() { if (!wachtFrame) wachtFrame = requestAnimationFrame(() => { wachtFrame = 0; teken(); }); }
  function basis(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(beeld.k * dpr, 0, 0, beeld.k * dpr, beeld.tx * dpr, beeld.ty * dpr);
    const z = beeld.k / k0, b = afspelen ? bezocht([{ ...spoor, vondsten: spoor.vondsten.slice(0, Math.floor(afspelen.tot) + 1) }]) : bez;
    tekenBasis(ctx, beeld.k, b);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#a9c6d1'; ctx.globalAlpha = Math.min(1, .2 + z * .09); ctx.lineWidth = Math.min(1.1, .35 + z * .07) / beeld.k; ctx.stroke(geo.pcLijn);
    ctx.globalAlpha = 1; ctx.strokeStyle = '#7398a7'; ctx.lineWidth = 1.5 / beeld.k; ctx.stroke(geo.provLijn);
    if (gekozen) { ctx.strokeStyle = '#12303b'; ctx.lineWidth = 3 / beeld.k; ctx.stroke(gekozen.pad); }
  }
  function teken() {
    if (!beeld) return;
    // Het zware deel (4071 postcodes) staat op een apart vel. Tijdens bewegen schuift dat vel mee;
    // pas bij stilstand, of als het te ver verschoven is, wordt het opnieuw scherp getekend.
    clearTimeout(natimer);
    const f = foto ? beeld.k / foto.k : 1, dx = foto ? beeld.tx - foto.tx * f : 0, dy = foto ? beeld.ty - foto.ty * f : 0;
    const gelijk = foto && f === 1 && !dx && !dy;
    if (!foto || f > 2.2 || f < .6 || Math.abs(dx + B * (f - 1) / 2) > B * .45 || Math.abs(dy + H * (f - 1) / 2) > H * .45) {
      if (snel.width !== canvas.width || snel.height !== canvas.height) { snel.width = canvas.width; snel.height = canvas.height; }
      basis(snel.getContext('2d')); foto = { ...beeld };
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(snel, 0, 0);
    } else {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
      c.drawImage(snel, dx * dpr, dy * dpr, snel.width * f, snel.height * f);
      if (!gelijk) natimer = setTimeout(() => { foto = null; vraagFrame(); }, 110);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    bovenlaag();
  }
  function bovenlaag() {
    const bezet = [], vrij = (x, y, b, h) => !bezet.some(q => x < q[2] && x + b > q[0] && y < q[3] && y + h > q[1]), z = beeld.k / k0;
    tokens = [];
    const einden = [];
    for (const m of munten) {
      if (!m.vondsten.length) continue;
      const e = tekenSpoor(c, naar, m, spoor ? 4 : 2.5, afspelen ? afspelen.tot : Infinity);
      if (e) einden.push({ m, x: e[0], y: e[1], r: spoor ? 15 : 11 });
    }
    // munten op dezelfde plek uit elkaar schuiven
    for (let n = 0; n < 12; n++) for (const a of einden) for (const b of einden) if (a !== b) {
      const dx = b.x - a.x || .5, dy = b.y - a.y || .3, d = Math.hypot(dx, dy), nodig = a.r + b.r + 7;
      if (d < nodig) { const s = (nodig - d) / 2 / d; a.x -= dx * s; a.y -= dy * s; b.x += dx * s; b.y += dy * s; }
    }
    if (spoor) {
      const nummers = new Map();
      spoor.vondsten.forEach((s, i) => { if (gebied(s) && (!afspelen || i <= afspelen.tot)) nummers.set(s.plek, [...(nummers.get(s.plek) || []), i]); });
      const laatste = einden[0];
      for (const [p, n] of nummers) {
        const g = geo.gebieden.get(p), [x, y] = naar(g.x, g.y), isStart = n[0] === 0 && n.length === 1, tekst = n.filter(Boolean).join(' · ');
        c.font = '750 14px Gabarito'; const b = Math.max(24, c.measureText(tekst).width + 13);
        const opzij = laatste && !afspelen && Math.hypot(laatste.x - x, laatste.y - y) < 2 ? 31 : 0;
        c.beginPath(); c.roundRect(x - b / 2 + opzij, y - 12, b, 24, 12); c.fillStyle = isStart ? '#fdfefd' : KLEUR[spoor.reeks]; c.fill();
        c.lineWidth = isStart ? 4 : 2; c.strokeStyle = isStart ? KLEUR[spoor.reeks] : '#fdfefd'; c.stroke();
        c.fillStyle = spoor.reeks === 1 ? '#12303b' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (!isStart) c.fillText(tekst, x + opzij, y + 1);
        bezet.push([x - b / 2 + opzij, y - 13, x + b / 2 + opzij, y + 13]);
      }
    }
    for (const e of einden) {
      muntCanvas(c, e.x, e.y, e.r, e.m); tokens.push(e); bezet.push([e.x - e.r - 3, e.y - e.r - 3, e.x + e.r + 3, e.y + e.r + 3]);
      if (!afspelen && reken(e.m).stil >= 30) {
        c.font = '800 13px Gabarito'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#fdfefd'; c.fillStyle = '#12303b';
        const x = e.x + e.r + 1, y = e.y - e.r + 3; c.strokeText('Zzz', x, y); c.fillText('Zzz', x, y); bezet.push([x, y - 12, x + 24, y + 2]);
      }
    }
    // namen: provincies, dan plaatsen van groot naar klein, dan postcodes
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const naam = (tekst, x, y, font, h, kleur, halo) => {
      if (x < -60 || x > B + 60 || y < -10 || y > H + 10) return;
      c.font = font; const b = c.measureText(tekst).width;
      if (!vrij(x - b / 2 - 3, y - h / 2, b + 6, h)) return;
      bezet.push([x - b / 2 - 3, y - h / 2, x + b / 2 + 3, y + h / 2]);
      c.lineWidth = 3.5; c.strokeStyle = halo; c.strokeText(tekst, x, y); c.fillStyle = kleur; c.fillText(tekst, x, y);
    };
    const minimaal = z > 22 ? 0 : 190000 / z ** 2.1;
    const halo = 'rgb(253 254 253 / .92)';
    for (const q of geo.plaatsen) {
      if (q.n < minimaal) break;
      const [x, y] = naar(q.top.x, q.top.y), groot = q.n > 90000;
      naam(q.naam, x, y - (z > 6 ? 9 : 0), `${groot ? 700 : 550} ${groot ? 15 : 13}px Gabarito`, 17, '#12303b', halo);
    }
    if (z < 3.2) for (const q of geo.provs) { const [x, y] = naar((q.a[0] + q.a[2]) / 2, (q.a[1] + q.a[3]) / 2); naam(q.naam, x, y, '500 13px Gabarito', 16, '#55788a', halo); }
    if (z > 5) for (const g of geo.gebieden.values()) {
      if (Math.min(g.d[2] - g.d[0], g.d[3] - g.d[1]) * beeld.k < 40) continue;
      const [x, y] = naar(g.x, g.y); naam(g.p, x, y + 9, '500 12px Gabarito', 14, '#3d5b69', halo);
    }
  }

  /* --- informatie over een postcode --- */
  function toon(g) {
    gekozen = g || null; foto = null; vraagFrame(); info.replaceChildren(); info.hidden = !g;
    if (!g) return;
    const hier = bezocht(alle).get(g.p);
    info.append(el('strong', {}, `${g.p}, ${g.l}`), g.v,
      hier ? el('div', { class: 'geweest' }, [...hier.munten].map(m => el('a', { href: adres(m.code) }, muntSvg(m, 26), muntVol(m)))) : el('div', {}, t('nietGeweest')),
      el('button', { class: 'sluit', type: 'button', 'aria-label': t('sluit'), onclick: () => { toon(null); canvas.focus({ preventScroll: true }); } }, '×'));
  }
  function tik(sx, sy) {
    const k = tokens.find(q => Math.hypot(q.x - sx, q.y - sy) < q.r + 6);
    toon(k ? gebied(k.m.vondsten.at(-1)) : gebiedOp(...terug(sx, sy)));
  }

  /* --- vingers --- */
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let stand = null, vorigeTik = null, tikTimer = 0, hintTimer = 0;
  const toonHint = () => { hint.classList.add('aan'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.remove('aan'), 1100); };
  const knijp = e => { const a = pos(e.touches[0]), b = pos(e.touches[1]); return { m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
  canvas.addEventListener('touchstart', e => {
    cancelAnimationFrame(beweging);
    if (e.touches.length === 2) { e.preventDefault(); clearTimeout(tikTimer); hint.classList.remove('aan'); stand = { soort: 'knijp', van: { ...beeld }, ...knijp(e) }; return; }
    if (e.touches.length > 2) return;
    const p = pos(e.touches[0]);
    if (vorigeTik && e.timeStamp - vorigeTik.tijd < 320 && Math.hypot(p[0] - vorigeTik.p[0], p[1] - vorigeTik.p[1]) < 36) {
      e.preventDefault(); clearTimeout(tikTimer); vorigeTik = null; stand = { soort: 'sleep', p, van: { ...beeld }, ver: false };
    } else stand = { soort: 'tik', p, ver: false };
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    if (!stand) return;
    if (stand.soort === 'knijp' && e.touches.length >= 2) {
      e.preventDefault(); const q = knijp(e), b = rond(stand.van.k * q.d / stand.d, ...stand.m, stand.van);
      zet({ k: b.k, tx: b.tx + q.m[0] - stand.m[0], ty: b.ty + q.m[1] - stand.m[1] });
    } else if (e.touches.length === 1) {
      const p = pos(e.touches[0]), dx = p[0] - stand.p?.[0], dy = p[1] - stand.p?.[1];
      if (stand.soort === 'sleep') { e.preventDefault(); if (Math.hypot(dx, dy) > 6) stand.ver = true; if (stand.ver) zet({ k: stand.van.k, tx: stand.van.tx + dx, ty: stand.van.ty + dy }); }
      else if (stand.soort === 'tik' && !stand.ver && Math.hypot(dx, dy) > 10) { stand.ver = true; toonHint(); }
    }
  }, { passive: false });
  canvas.addEventListener('touchend', e => {
    if (!stand) return;
    if (stand.soort === 'sleep' && !stand.ver) { e.preventDefault(); zoomStap(2, ...stand.p); }
    if (stand.soort === 'tik' && !stand.ver) {
      if (e.cancelable) e.preventDefault(); // geen nagebootste muisklik
      const p = stand.p; vorigeTik = { p, tijd: e.timeStamp }; tikTimer = setTimeout(() => tik(...p), 330);
    }
    if (!e.touches.length) stand = null; else if (stand.soort === 'knijp') stand = { soort: 'rest' };
  }, { passive: false });
  canvas.addEventListener('touchcancel', () => { stand = null; });

  /* --- muis, wiel, toetsen --- */
  let muis = null;
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button) return; cancelAnimationFrame(beweging); canvas.setPointerCapture(e.pointerId); muis = { p: pos(e), van: { ...beeld }, ver: false }; });
  canvas.addEventListener('pointermove', e => {
    if (!muis || e.pointerType === 'touch') return;
    const p = pos(e), dx = p[0] - muis.p[0], dy = p[1] - muis.p[1];
    if (Math.hypot(dx, dy) > 4) { muis.ver = true; canvas.classList.add('sleept'); }
    if (muis.ver) zet({ k: muis.van.k, tx: muis.van.tx + dx, ty: muis.van.ty + dy });
  });
  const muisLos = e => { if (!muis || e.pointerType === 'touch') return; if (!muis.ver && e.type === 'pointerup') tik(...muis.p); muis = null; canvas.classList.remove('sleept'); };
  canvas.addEventListener('pointerup', muisLos); canvas.addEventListener('pointercancel', muisLos);
  canvas.addEventListener('dblclick', e => zoomStap(2, ...pos(e)));
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zet(rond(beeld.k * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .008), ...pos(e))); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const s = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key];
    if (s) zet({ k: beeld.k, tx: beeld.tx + s[0], ty: beeld.ty + s[1] });
    else if (e.key === '+' || e.key === '=') zoomStap(1.5); else if (e.key === '-') zoomStap(1 / 1.5);
    else if (e.key === '0' || e.key === 'Home') naarBeeld(thuis()); else if (e.key === 'Enter') tik(B / 2, H / 2);
    else if (e.key === 'Escape') toon(null); else return;
    e.preventDefault();
  });

  const kijker = new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect(); if (!r.width || (r.width === B && r.height === H)) return;
    const midden = beeld && terug(B / 2, H / 2), vorigeK0 = k0;
    B = r.width; H = r.height; dpr = Math.min(2.5, devicePixelRatio || 1); canvas.width = Math.round(B * dpr); canvas.height = Math.round(H * dpr);
    k0 = passend(geo.doos, 12).k; foto = null;
    if (verplaatst && midden) { const k = beeld.k * k0 / vorigeK0; zet({ k, tx: B / 2 - midden[0] * k, ty: H / 2 + midden[1] * k }); }
    else { beeld = thuis(); vraagFrame(); }
  });
  kijker.observe(canvas);
  document.fonts?.ready.then(() => { foto = null; vraagFrame(); });

  /* --- reis afspelen --- */
  function speel(bijStap, klaar) {
    let stopNu = false; const n = spoor.vondsten.length - 1; let i = 0;
    naarBeeld(thuis()); toon(null); afspelen = { tot: 0 }; foto = null; bijStap(0);
    const einde = () => { afspelen = null; foto = null; vraagFrame(); klaar(); };
    const volgende = () => {
      if (stopNu) return einde();
      if (i >= n) return setTimeout(einde, 700);
      const t0 = performance.now(), duur = gebied(spoor.vondsten[i]) && gebied(spoor.vondsten[i + 1]) && !rustig.matches ? 900 : 0;
      const frame = nu => {
        if (stopNu) return einde();
        const u = duur ? Math.max(0, Math.min(1, (nu - t0) / duur)) : 1, e = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
        afspelen.tot = i + e; vraagFrame();
        if (u < 1) return requestAnimationFrame(frame);
        i++; afspelen.tot = i; foto = null; vraagFrame(); bijStap(i); setTimeout(volgende, 750);
      };
      requestAnimationFrame(frame);
    };
    setTimeout(volgende, 600);
    return () => { stopNu = true; };
  }
  return { vak, speel, weg: () => kijker.disconnect() };
}
