// Maakt stickervellen (A4, ware grootte, vectoren) in geheim/. Leest elke QR uit de PDF terug.
//   node gereedschap/maak-stickers.mjs test        testvel met een ongevaarlijke link, in 10, 11,5 en 13 mm
//   node gereedschap/maak-stickers.mjs testmunt    alleen de testmunt
//   node gereedschap/maak-stickers.mjs definitief  de 10 echte munten (controleert eerst of de site werkt)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import * as mupdf from 'mupdf';

const soort = process.argv[2], u = p => new URL('../' + p, import.meta.url);
if (!['test', 'testmunt', 'definitief'].includes(soort)) { console.error('Kies: test, testmunt of definitief'); process.exit(1); }
const NAAM = { 10: '10 cent', 20: '20 cent', 50: '50 cent', 100: '1 euro', 200: '2 euro' }, RAND = 18;

let stickers;
if (soort === 'test') {
  const url = 'https://example.com/waar-kom-ik-test/WKI0000#AAAAAA'; // ongeveer even lang als de echte link
  stickers = [10, 11.5, 13].flatMap(mm => Array.from({ length: 4 }, () => ({ url, mm, regels: [`test, QR ${String(mm).replace('.', ',')} mm`, 'geen echte munt'] })));
} else {
  const { gebruikersnaam } = JSON.parse(await readFile(u('instellingen.json'), 'utf8'));
  if (!gebruikersnaam) { console.error('Vul eerst je GitHub-gebruikersnaam in instellingen.json in.'); process.exit(1); }
  const site = `https://${gebruikersnaam.toLowerCase()}.github.io/wki/`;
  const munten = JSON.parse(await readFile(u('geheim/munten.json'), 'utf8')).filter(m => m.test === (soort === 'testmunt'));
  for (const m of munten) { // zonder sleutel opvragen
    const r = await fetch(site + m.code).catch(() => null);
    if (!r?.ok || !(await r.text()).includes(`data-munt="${m.code}"`)) { console.error(`${site}${m.code} werkt nog niet. Zet eerst de site online.`); process.exit(1); }
  }
  stickers = munten.map(m => ({ url: `${site}${m.code}#${m.sleutel}`, mm: 11.5, regels: [`${NAAM[m.waarde]}, reeks ${m.reeks}`, m.code] }));
}

const pt = mm => mm * 72 / 25.4, f = x => x.toFixed(3), teken = [];
const tekst = (x, y, s, g) => teken.push(`BT /F1 ${g} Tf ${f(pt(x) - s.length * g * .25)} ${f(pt(297 - y))} Td (${s.replace(/[()\\]/g, '\\$&')}) Tj ET`);
const KOL = 4, plekken = [];
tekst(105, 16, `Waar kom ik? ${soort === 'test' ? 'Testvel' : soort === 'testmunt' ? 'Testmunt' : 'Stickers'}. Print op 100%, niet passend maken.`, 11);
// controlelijn van precies 50 mm
teken.push(`0.6 w 0 G ${f(pt(80))} ${f(pt(297 - 25))} m ${f(pt(130))} ${f(pt(297 - 25))} l ${f(pt(80))} ${f(pt(297 - 23))} m ${f(pt(80))} ${f(pt(297 - 27))} l ${f(pt(130))} ${f(pt(297 - 23))} m ${f(pt(130))} ${f(pt(297 - 27))} l S`);
tekst(105, 31, 'Meet na: deze lijn is precies 50 mm', 9);
stickers.forEach((s, i) => {
  const cx = 37.5 + (i % KOL) * 45, cy = 55 + Math.floor(i / KOL) * 42;
  const qr = qrcode(0, 'L'); qr.addData(s.url, 'Byte'); qr.make(); // laagste foutcorrectie: zo groot mogelijke blokjes
  const n = qr.getModuleCount(), b = s.mm / n; s.blok = b;
  const r = pt(RAND / 2), k = r * .5522848, X = pt(cx), Y = pt(297 - cy); // snijlijn
  teken.push(`0.35 w 0.6 G ${f(X + r)} ${f(Y)} m ${f(X + r)} ${f(Y + k)} ${f(X + k)} ${f(Y + r)} ${f(X)} ${f(Y + r)} c ${f(X - k)} ${f(Y + r)} ${f(X - r)} ${f(Y + k)} ${f(X - r)} ${f(Y)} c ${f(X - r)} ${f(Y - k)} ${f(X - k)} ${f(Y - r)} ${f(X)} ${f(Y - r)} c ${f(X + k)} ${f(Y - r)} ${f(X + r)} ${f(Y - k)} ${f(X + r)} ${f(Y)} c S`);
  const vak = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) {
    let e = x; while (e + 1 < n && qr.isDark(y, e + 1)) e++;
    vak.push(`${f(pt(cx - s.mm / 2 + x * b))} ${f(pt(297 - (cy - s.mm / 2 + (y + 1) * b)))} ${f(pt((e - x + 1) * b))} ${f(pt(b))} re`); x = e;
  }
  teken.push(`0 g ${vak.join(' ')} f`);
  s.regels.forEach((t, j) => tekst(cx, cy + 14 + j * 4.5, t, 9));
  plekken.push([cx, cy]);
});

const stroom = teken.join('\n'), delen = [
  '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pt(210))} ${f(pt(297))}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,
  `<< /Length ${stroom.length} >>\nstream\n${stroom}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
let pdf = '%PDF-1.4\n'; const pos = delen.map((d, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${d}\nendobj\n`; return p; }), xref = pdf.length;
pdf += `xref\n0 ${delen.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${delen.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

// Controle: PDF omzetten naar beeld zoals een printer van 600 dpi, en elke QR teruglezen.
const dpi = 600, s0 = dpi / 72, pix = mupdf.Document.openDocument(Buffer.from(pdf, 'latin1'), 'application/pdf').loadPage(0).toPixmap(mupdf.Matrix.scale(s0, s0), mupdf.ColorSpace.DeviceRGB, false);
const bron = pix.getPixels(), stap = pix.getStride(), mm = x => Math.round(x / 25.4 * dpi);
stickers.forEach((s, i) => {
  const [cx, cy] = plekken[i], z = mm(RAND), x0 = mm(cx - RAND / 2), y0 = mm(cy - RAND / 2), beeld = new Uint8ClampedArray(z * z * 4);
  for (let y = 0; y < z; y++) for (let x = 0; x < z; x++) { const a = (y0 + y) * stap + (x0 + x) * 3, b = (y * z + x) * 4; beeld[b] = bron[a]; beeld[b + 1] = bron[a + 1]; beeld[b + 2] = bron[a + 2]; beeld[b + 3] = 255; }
  if (jsQR(beeld, z, z)?.data !== s.url) { console.error(`QR ${i + 1} (${s.regels.join(', ')}) is niet goed terug te lezen. Geen PDF gemaakt.`); process.exit(1); }
});
await mkdir(u('geheim/'), { recursive: true });
const naam = `geheim/stickers-${soort}.pdf`; await writeFile(u(naam), pdf, 'latin1');
console.log(`${naam}: ${stickers.length} QR-codes gemaakt en goed teruggelezen. Blokjes: ${[...new Set(stickers.map(s => s.blok.toFixed(2)))].join(', ')} mm`);
if (process.env.BEELD) await writeFile(process.env.BEELD, mupdf.Document.openDocument(Buffer.from(pdf, 'latin1'), 'application/pdf').loadPage(0).toPixmap(mupdf.Matrix.scale(1.6, 1.6), mupdf.ColorSpace.DeviceRGB, false).asPNG());
