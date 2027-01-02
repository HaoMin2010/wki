// Loopt de hele site door in een echte Chrome zonder venster: scannen, pinnen, nakijken en kaartgebaren.
// Gebruik: npm run test-browser   (zet CHROME naar een ander programma als Chrome ergens anders staat)
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

const wortel = fileURLToPath(new URL('../', import.meta.url)), U = 'http://localhost:8124', fotos = process.env.FOTOS;
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && existsSync(p));
const wacht = ms => new Promise(r => setTimeout(r, ms));
if (fotos) await mkdir(fotos, { recursive: true });

const server = spawn(process.execPath, ['gereedschap/testserver.mjs'], { cwd: wortel, stdio: ['ignore', 'pipe', 'inherit'] });
const profiel = await mkdtemp(path.join(os.tmpdir(), 'wki-chrome-'));
let browser, n = 0; const stappen = [];
const stap = async (naam, f) => { const t0 = Date.now(); await f(); stappen.push(naam); console.log(`ok  ${naam} (${Date.now() - t0} ms)`); };
try {
  await new Promise((goed, mis) => { server.stdout.on('data', d => /Testsite/.test(d) && goed()); server.on('exit', () => mis(new Error('testserver stopte (draait er al een?)'))); });
  const geheim = JSON.parse(await readFile(path.join(wortel, 'geheim/munten.json'), 'utf8')), M = geheim.find(m => m.test);
  const login = JSON.parse(await readFile(path.join(wortel, 'geheim/testlogin.json'), 'utf8'));
  browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-gpu', `--user-data-dir=${profiel}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((goed, mis) => { let b = ''; browser.stderr.on('data', d => { b += d; const q = b.match(/ws:\/\/\S+/); if (q) goed(q[0]); }); setTimeout(() => mis(new Error('Chrome start niet')), 20000); });
  const sok = new WebSocket(ws); await new Promise(r => { sok.onopen = r; });
  const open = new Map(), verkeer = [], klachten = [], inhoud = [];
  const cdp = (method, params = {}, sessionId) => new Promise((goed, mis) => { const id = ++n; open.set(id, { goed, mis }); sok.send(JSON.stringify({ id, method, params, sessionId })); });
  sok.onmessage = e => {
    const b = JSON.parse(e.data);
    if (b.id) { const o = open.get(b.id); open.delete(b.id); return b.error ? o.mis(new Error(b.error.message)) : o.goed(b.result); }
    if (b.method === 'Network.requestWillBeSent') verkeer.push({ id: b.params.requestId, url: b.params.request.url, data: b.params.request.postData || '', koppen: JSON.stringify(b.params.request.headers) });
    if (b.method === 'Network.loadingFinished') { const v = verkeer.findLast(q => q.id === b.params.requestId); if (v?.url.includes('/rpc/openbaar')) inhoud.push(cdp('Network.getResponseBody', { requestId: b.params.requestId }, sid).then(r => r.body, () => '')); }
    if (b.method === 'Runtime.exceptionThrown') klachten.push(b.params.exceptionDetails.exception?.description || b.params.exceptionDetails.text);
    if (b.method === 'Log.entryAdded' && b.params.entry.level === 'error') klachten.push(`${b.params.entry.text} ${b.params.entry.url || ''}`);
    if (b.method === 'Page.javascriptDialogOpening') klachten.push('SCRIPT UIT BERICHTJE UITGEVOERD');
  };
  const { targetInfos } = await cdp('Target.getTargets'), { sessionId: sid } = await cdp('Target.attachToTarget', { targetId: targetInfos.find(t => t.type === 'page').targetId, flatten: true });
  const p = (m, a) => cdp(m, a, sid);
  for (const d of ['Page', 'Runtime', 'Network', 'Log']) await p(d + '.enable');
  await p('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
  await p('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p('Emulation.setLocaleOverride', { locale: 'nl-NL' });
  await p('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36' });
  const js = async x => { const r = await p('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const tot = async (x, wat = x) => { for (let i = 0; i < 150; i++) { if (await js(x).catch(() => false)) return; await wacht(80); } throw new Error(`wacht te lang op: ${wat}\n--- scherm:\n${await js('document.body.innerText')}\n--- klachten: ${klachten.join('\n')}`); };
  const ziet = s => tot(`document.querySelector('main').innerText.includes(${JSON.stringify(s)})`, s);
  const ga = async pad => { await p('Page.navigate', { url: 'about:blank' }); await p('Page.navigate', { url: U + pad }); await tot(`document.readyState === 'complete' && !document.querySelector('.laden')`, pad); };
  const klik = async tekst => { await tot(`[...document.querySelectorAll('button, a')].some(b => b.textContent === ${JSON.stringify(tekst)} && !b.disabled)`, 'knop ' + tekst); await js(`[...document.querySelectorAll('dialog[open] button, button, a')].find(b => b.textContent === ${JSON.stringify(tekst)}).click()`); };
  const gps = async (lat, lon, accuracy = 12) => { await cdp('Browser.setPermission', { permission: { name: 'geolocation' }, setting: 'granted', origin: U }); await p('Emulation.setGeolocationOverride', { latitude: lat, longitude: lon, accuracy }); };
  const vul = (id, w) => js(`(() => { const i = document.getElementById('${id}'); i.value = ${JSON.stringify(w)}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const foto = async naam => { if (!fotos) return; await wacht(500); await writeFile(path.join(fotos, naam + '.png'), Buffer.from((await p('Page.captureScreenshot')).data, 'base64')); };
  const past = async () => assert.equal(await js('document.documentElement.scrollWidth'), 360, 'pagina is te breed');
  const scan = async (sleutel = M.sleutel) => ga(`/wki/${M.code}#${sleutel}`); // zonder / aan het eind, zoals in de QR
  const logIn = async () => { await ga('/wki/beheer/'); await tot(`document.getElementById('mail')`); await vul('mail', login.email); await vul('ww', login.wachtwoord); await klik('Inloggen'); await ziet('Uitloggen'); };

  await stap('algemene pagina op 360 pixels, zonder codes', async () => {
    await ga('/wki/'); await ziet('Welke reeks komt het verst?'); await past();
    assert.ok(!/WKI/.test(await js('document.body.innerText'))); await foto('thuis'); assert.ok(!/\b(we|wij|ons|onze)\b/i.test(await js('document.body.innerText'))); await ziet('Speel je eerlijk mee?');
    // Zonder gekozen munt praat er geen munt: alleen de projectnaam bevat 'ik'.
    const tekst = async () => (await js(`document.querySelector('main').innerText`)).replaceAll('Waar kom ik?', '').replaceAll('Where will I go?', '');
    assert.doesNotMatch(await tekst(), /\b(ik|mij|mijn)\b/i); await klik('EN'); await ziet('Choose a coin'); assert.doesNotMatch(await tekst(), /\b(I|me|my)\b/); await klik('NL'); await js(`localStorage.removeItem('taal')`);
  });
  await stap('kaartgebaren met echte aanrakingen', async () => {
    await js(`document.querySelector('.kaart canvas').scrollIntoView({ block: 'center' })`); await wacht(300);
    const r = await js(`(() => { const r = document.querySelector('.kaart canvas').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    const raak = (type, pts) => p('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const y0 = await js('scrollY'), [x, y] = r, verplaatst = () => js(`!document.querySelector('.alles').hidden`);
    await raak('touchStart', [[x, y]]); for (let i = 1; i <= 8; i++) { await raak('touchMove', [[x, y - i * 15]]); await wacht(16); }
    assert.equal(await js(`document.querySelector('.hint').classList.contains('aan')`), true); await raak('touchEnd', []); await wacht(400);
    assert.ok(await js('scrollY') > y0 + 40, 'een vinger scrolt de pagina'); assert.equal(await verplaatst(), false);
    await js(`document.querySelector('.kaart canvas').scrollIntoView({ block: 'center' })`); await wacht(300); const y1 = await js('scrollY');
    await raak('touchStart', [[x - 30, y], [x + 30, y]]); for (let i = 1; i <= 8; i++) { await raak('touchMove', [[x - 30 - i * 8, y - i * 3], [x + 30 + i * 8, y - i * 3]]); await wacht(16); } await raak('touchEnd', []); await wacht(300);
    assert.equal(await verplaatst(), true, 'twee vingers bewegen de kaart'); assert.equal(await js('scrollY'), y1, 'twee vingers scrollen de pagina niet');
    await foto('ingezoomd'); await klik('Toon alles'); await wacht(600); assert.equal(await verplaatst(), false);
    await raak('touchStart', [[x, y]]); await raak('touchEnd', []); await wacht(500); assert.match(await js(`document.querySelector('.info').innerText`), /\d{4}, /);
    await raak('touchStart', [[x, y]]); await raak('touchEnd', []); await wacht(60); await raak('touchStart', [[x, y]]); for (let i = 1; i <= 6; i++) { await raak('touchMove', [[x + i * 9, y + i * 9]]); await wacht(16); } await raak('touchEnd', []); await wacht(300);
    assert.equal(await verplaatst(), true, 'dubbeltik en slepen schuift'); assert.equal(await js('scrollY'), y1);
  });
  await stap('zonder start: bezoeker krijgt uitleg en de sleutel is uit het adres', async () => {
    await scan(); await ziet('Ik ben nog niet gestart.');
    assert.equal(await js('location.href'), `${U}/wki/${M.code}/`); assert.equal(await js('history.length > 0 && JSON.stringify(localStorage) + JSON.stringify(sessionStorage)'), '{}{}');
  });
  await stap('beheerder zet de start', async () => {
    await logIn(); await scan(); await ziet('hier begint mijn reis'); await gps(51.8167, 4.4167);
    await klik('Bepaal mijn postcode'); await ziet('Je bent in'); await klik('Startpin zetten'); await ziet('Mijn start staat op de kaart.'); await ziet('Hier begon mijn reis');
    await ga('/wki/beheer/'); await klik('Uitloggen'); await tot(`document.getElementById('mail')`);
  });
  await stap('foutmeldingen voor gps', async () => {
    await scan(); await ziet('Je hebt mij gevonden!'); await foto('scan');
    assert.ok(!verkeer.some(v => v.url.includes('geolocation')));
    await cdp('Browser.setPermission', { permission: { name: 'geolocation' }, setting: 'denied', origin: U }); await ziet('Kies dan je exacte locatie.'); await klik('Bepaal mijn postcode'); await ziet('Ik mag je locatie niet zien.'); await ziet('Machtigingen resetten');
    await gps(52.0907, 5.1214, 2000); await klik('Probeer opnieuw'); await ziet('Ik krijg alleen je geschatte locatie.'); await ziet('Tik op het icoontje links van het webadres.'); await past(); await foto('geschat');
    await gps(52.0907, 5.1214, 900); await klik('Probeer opnieuw'); await ziet('Je locatie is nog te onnauwkeurig.');
    await gps(52.75, 5.35); await klik('Probeer opnieuw'); await ziet('Je bent op het water.');
    await gps(50.9413, 6.9583); await klik('Probeer opnieuw'); await ziet('Duitsland');
    await gps(52.0907, 5.1214); await klik('Opnieuw bepalen'); await ziet('3512'); await ziet('Speel niet vals en manipuleer niets.'); await ziet('Jonger dan 16?'); await past();
  });
  const KWAAD = '<img src=x onerror=alert(1)>';
  await stap('pinnen, met behoud van tekst bij wisselen van taal', async () => {
    await vul('v-naam', '<b>Jan</b>'); await vul('v-bericht', KWAAD);
    await klik('EN'); await ziet('You are in'); assert.equal(await js(`document.getElementById('v-naam').value`), '<b>Jan</b>'); await klik('NL'); await foto('formulier');
    await klik('Zet op de kaart'); await ziet('Jij bent vinder nummer 1'); await tot(`document.querySelector('.deel canvas')`); await past(); await foto('gepind');
    assert.ok(!(await js('document.documentElement.outerHTML')).includes(M.sleutel));
  });
  await stap('zelfde toestel moet 12 uur wachten, andere munt en ander toestel niet', async () => {
    await scan(); await ziet('Jij hebt mij net al op de kaart gezet.'); await foto('wachten');
    const echt = geheim.find(m => !m.test && m.waarde === 200 && m.reeks === 1); await ga(`/wki/${echt.code}#${echt.sleutel}`); await ziet('Je hebt mij gevonden!');
    const nummer = await js(`localStorage.getItem('wki-toestel')`); await js(`localStorage.removeItem('wki-toestel')`); await scan(); await ziet('Je hebt mij gevonden!');
    await js(`localStorage.setItem('wki-toestel', '${nummer}')`);
  });
  await stap('zonder sleutel en met foute sleutel: wel kijken, niet pinnen', async () => {
    await ga(`/wki/${M.code}/`); await ziet('Naam en berichtje in behandeling'); await ziet('Scan mijn QR-sticker'); assert.match(await js("document.querySelector('.stappen time').textContent"), /20\d\d.*\d{2}:\d{2}/); assert.equal(await js(`!document.querySelector('.blad')`), true); await foto('spoor');
    await scan('ZZZZZZ'); await ziet('Deze QR-code klopt niet.'); assert.equal(await js(`!document.querySelector('.blad')`), true);
  });
  await stap('zelfde munt opnieuw gescand in een open tabblad', async () => {
    await js(`location.hash = '#YYYYYY'`); await tot(`location.hash === ''`); await ziet('Deze QR-code klopt niet.');
  });
  await stap('ongekeurde tekst komt nergens in het verkeer van bezoekers voor', async () => {
    const alles = (await Promise.all(inhoud)).join(''); assert.ok(alles.length > 1000); assert.ok(!alles.includes('Jan') && !alles.includes('onerror'));
  });
  await stap('precieze coordinaten en sleutels: niet in adressen, coordinaten in geen enkel verzoek', async () => {
    const t = verkeer.map(v => `${v.url} ${v.data} ${v.koppen}`).join('\n');
    for (const c of ['52.09', '5.121', '50.94', '6.958', '51.81', '4.416', '52.75']) assert.ok(!t.includes(c), c);
    assert.ok(!verkeer.some(v => v.url.includes(M.sleutel) || v.koppen.includes(M.sleutel))); // alleen in de inhoud van het verzoek aan de database
  });
  await stap('nakijken: naam en bericht apart goedkeuren, en html blijft platte tekst', async () => {
    await logIn(); await ziet(KWAAD); await past(); await foto('beheer');
    const keur = soort => js(`(() => { const k = [...document.querySelectorAll('.kaartje')].find(k => k.innerText.includes('Jan') || k.innerText.includes('onerror')); k.querySelector('[aria-label="${soort}"]').click(); })()`);
    await keur('Goedkeuren: Naam'); await tot(`[...document.querySelectorAll('.kaartje')].filter(k => k.querySelector('[aria-label="Goedkeuren: Naam"]')).every(k => !k.innerText.includes('Jan'))`);
    await keur('Goedkeuren: Berichtje'); await tot(`!document.querySelector('.lijst').innerText.includes('onerror')`);
    await ga(`/wki/${M.code}/`); await ziet('Leuk, <b>Jan</b> heeft mij gevonden!'); await ziet(KWAAD); assert.equal(await js(`document.querySelectorAll('main img, .leuk b').length`), 0);
  });
  await stap('geblokkeerde munt: spoor blijft te volgen, met de melding dat hij vervallen is', async () => {
    const echt = geheim.find(m => !m.test && m.waarde === 200 && m.reeks === 1);
    const knopVan = (code, tekst) => `[...document.querySelectorAll('.kaartje')].filter(k => k.innerText.includes('${code}')).flatMap(k => [...k.querySelectorAll('button')]).find(b => b.textContent === '${tekst}' && !b.disabled)`;
    const zet = async (code, knop, daarna) => { await tot(`!!${knopVan(code, knop)}`, knop); await js(`${knopVan(code, knop)}.click()`); await tot(`!!${knopVan(code, daarna)}`, daarna); };
    await ga('/wki/beheer/'); await ziet('Testmunt'); await zet(M.code, 'Blokkeren', 'Deblokkeren'); await zet(echt.code, 'Blokkeren', 'Deblokkeren');
    await ga(`/wki/${M.code}/`); await ziet('Ik ben geblokkeerd en vervallen.'); await ziet('Hier stopt mijn spoor.'); await ziet('heeft mij gevonden!'); await ziet('Hier begon mijn reis'); await past(); await foto('geblokkeerd');
    assert.equal(await js(`document.querySelector('.stappen li').className`), 'einde'); assert.ok(!(await js('document.body.innerText')).includes('Scan mijn QR-sticker'));
    await js(`document.querySelector('.stappen').scrollIntoView()`); await foto('geblokkeerd-spoor');
    await scan(); await ziet('kun je mij niet meer op de kaart zetten'); assert.equal(await js(`!document.querySelector('.blad') && document.body.innerText.split('Ik ben geblokkeerd').length`), 2);
    await ga('/wki/'); await tot(`document.querySelectorAll('.reeks a.vervallen').length === 1`); await past(); await js(`document.querySelector('.reeks').scrollIntoView()`); await foto('thuis-vervallen');
    await ga('/wki/beheer/'); await ziet('Testmunt'); await zet(M.code, 'Deblokkeren', 'Blokkeren'); await zet(echt.code, 'Deblokkeren', 'Blokkeren');
    await ga(`/wki/${M.code}/`); await ziet('Scan mijn QR-sticker'); assert.ok(!(await js('document.body.innerText')).includes('vervallen'));
  });
  await stap('vondst verwijderen met bevestiging', async () => {
    await ga('/wki/beheer/'); await ziet('Testmunt');
    await js(`(() => { const k = [...document.querySelectorAll('.kaartje')].find(k => k.innerText.includes('${M.code}')); k.querySelector('details').open = true; [...k.querySelectorAll('.klein-knop.weg')].at(-1).click(); })()`);
    await tot(`document.querySelector('dialog[open]')`); await js(`document.querySelector('dialog .weg').click()`);
    await tot(`[...document.querySelectorAll('.kaartje')].find(k => k.innerText.includes('${M.code}')).innerText.includes('0 vinders')`);
  });
  await stap('404, privacy en Engels', async () => {
    const voor = klachten.length; await ga('/wki/bestaat-niet'); await ziet('Deze pagina bestaat niet.'); klachten.splice(voor); // de 404 zelf hoort zo
    await ga('/wki/privacy/'); await ziet('Je vondst laten verwijderen'); for (const s of ['Ik ben Hao Min Arnts', 'gerechtvaardigd belang', 'jouw toestemming', 'Jonger dan 16?', 'Autoriteit Persoonsgegevens', 'Singapore', 'Iets melden']) await ziet(s); await foto('privacy');
    await ga('/wki/'); await klik('Lees alle spelregels'); await ziet('Zo speel je mee'); await ziet('Houd het leuk voor iedereen'); await tot(`Math.abs(document.getElementById('spelregels').getBoundingClientRect().top) < 5`, 'springt naar de spelregels'); assert.equal(await js(`document.querySelectorAll('.spel .plaat').length`), 10); await past();
    assert.ok(!(await js(`document.querySelector('main').innerText`)).match(/\b(we|wij|ons|onze|undefined|NaN)\b/i)); assert.ok(!(await js(`document.querySelector('.spel').outerHTML`)).match(/undefined|NaN/)); await ga('/wki/privacy/');
    // het toestelnummer verdwijnt als de wachttijd voorbij is
    assert.equal(await js(`!!localStorage.getItem('wki-toestel')`), true); await js(`localStorage.setItem('wki-toestel-tot', String(Date.now() - 1))`); await ga('/wki/privacy/'); await ziet('Wie ik ben'); await ga('/wki/'); await ziet('Kies een munt'); assert.equal(await js(`localStorage.getItem('wki-toestel')`), null); await ga('/wki/privacy/'); await past(); await klik('EN'); await ziet('Having your find removed');
    await ga('/wki/'); await ziet('Where will I go?'); await past(); assert.equal(await js('document.documentElement.lang'), 'en'); await klik('NL');
  });
  await stap('database onbereikbaar geeft een nette melding', async () => {
    const voor = klachten.length; await p('Network.setBlockedURLs', { urls: ['*nep-supabase*'] }); await ga('/wki/'); await ziet('De kaart is nu niet bereikbaar.');
    await p('Network.setBlockedURLs', { urls: [] }); await klik('Probeer opnieuw'); await ziet('Welke reeks komt het verst?'); klachten.splice(voor);
  });
  const vreemd = [...new Set(verkeer.map(v => v.url).filter(u => /^https?:/.test(u) && !u.startsWith(U)))];
  await stap('geen andere servers en geen fouten in de console', async () => { assert.deepEqual(vreemd, []); assert.deepEqual(klachten, []); });
  if (fotos) { await p('Emulation.setTouchEmulationEnabled', { enabled: false }); await p('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false }); await ga('/wki/'); await ziet('Records'); await foto('computer'); }
  console.log(`Alle ${stappen.length} stappen goed.`);
} catch (e) { console.error('MISLUKT na:', stappen.at(-1), '\n' + e.message); process.exitCode = 1; }
finally { browser?.kill(); server.kill(); await wacht(800); await rm(profiel, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); process.exit(); }
