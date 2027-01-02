// Spelregels met eigen tekeningen. Er is hier geen munt gekozen, dus de munt praat niet; "ik" is de maker.
import { el, sv } from './dom.js';
import { taal } from './taal.js';
import { MUNT, KLEUR } from './munt.js';

/* ---------- tekeningen: 240 x 160, zelfde kleuren en vormen als de kaart ---------- */
const INKT = '#12303b', LAND = '#fdfefd', LIJN = '#a9c6d1', ROOD = '#a3201d', [R1, R2] = [KLEUR[1], KLEUR[2]];
const rond = (cx, cy, r, fill, meer = {}) => sv('circle', { cx, cy, r, fill, ...meer });
const vak = (x, y, width, height, rx, fill, meer = {}) => sv('rect', { x, y, width, height, rx, fill, ...meer });
const lijn = (d, stroke, dik = 5, meer = {}) => sv('path', { d, fill: 'none', stroke, 'stroke-width': dik, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...meer });
const vorm = (d, fill = LAND, meer = {}) => sv('path', { d, fill, ...meer });
const woord = (x, y, maat, s, fill = INKT, meer = {}) => sv('text', { x, y, 'font-size': maat, 'font-weight': 800, 'font-family': 'Gabarito', 'text-anchor': 'middle', fill, ...meer }, s);
const munt = (x, y, r, waarde, reeks) => { const s = MUNT[waarde]; return sv('g', {}, reeks ? rond(x, y, r + 4, KLEUR[reeks]) : '', rond(x, y, r, s.buiten), rond(x, y, r * (waarde >= 100 ? .72 : .86), s.binnen), woord(x, y + r * .36, r, s.cijfer, '#3b2f10')); };
// Lijkt op een QR-code, maar is niet te scannen.
const QR = ['1110111', '1010101', '1110111', '0001010', '1110110', '1010011', '1110101'];
const sticker = (x, y, r) => { const b = r * 1.24 / 7; return sv('g', {}, rond(x, y, r, '#fff'), ...QR.flatMap((rij, j) => [...rij].map((q, i) => q === '1' ? vak(x + (i - 3.5) * b, y + (j - 3.5) * b, b + .3, b + .3, 0, INKT) : ''))); };
const telefoon = (x, y, b, h, ...in_) => sv('g', {}, vak(x, y, b, h, 13, INKT), vak(x + 6, y + 9, b - 12, h - 18, 6, '#e8f2f5'), ...in_);
const vink = (x, y, r = 17) => sv('g', {}, rond(x, y, r, R2), lijn(`M${x - r * .42} ${y + r * .04}l${r * .3} ${r * .32}l${r * .54} ${-r * .62}`, '#fff', r * .24));
const kruis = (x, y, r = 17, kleur = ROOD) => sv('g', {}, rond(x, y, r, kleur), lijn(`M${x - r * .34} ${y - r * .34}l${r * .68} ${r * .68}M${x + r * .34} ${y - r * .34}l${-r * .68} ${r * .68}`, '#fff', r * .24));
const start = (x, y, kleur = R1) => rond(x, y, 8, LAND, { stroke: kleur, 'stroke-width': 5 });
const stip = (x, y, n, kleur = R1) => sv('g', {}, rond(x, y, 12, kleur, { stroke: LAND, 'stroke-width': 2 }), woord(x, y + 5, 14, n, kleur === R1 ? INKT : '#fff'));
const eiland = 'M26 128Q8 104 30 84Q28 54 62 50Q84 20 122 30Q160 10 190 34Q226 42 218 78Q232 112 200 128Q170 150 130 138Q76 154 26 128Z';
const plaat = (...k) => sv('svg', { class: 'plaat', viewBox: '0 0 240 160', 'aria-hidden': 'true' }, ...k);

const PLAAT = {
  vind: () => plaat(munt(66, 92, 42, 50), munt(188, 104, 34, 10), munt(124, 76, 60, 200), sticker(124, 76, 40)),
  scan: () => plaat(munt(120, 80, 58, 100), telefoon(78, 4, 84, 152, sticker(120, 78, 28), lijn('M88 58v-14h14M138 44h14v14M152 98v14h-14M102 112h-14v-14', R1, 5))),
  plek: () => plaat(vorm(eiland), lijn('M62 50L88 82L60 112L26 128M88 82L134 74L122 30M134 74L164 104L130 138M164 104L218 78', LIJN, 2), vorm('M88 82L134 74L164 104L130 138L60 112Z', R1, { opacity: .35 }),
    vorm('M114 102C96 78 92 70 92 58A22 22 0 1 1 136 58C136 70 132 78 114 102Z', INKT), rond(114, 57, 9, LAND), vak(144, 86, 62, 28, 14, INKT), woord(175, 106, 19, '3511', '#fff')),
  bericht: groet => plaat(vorm('M34 18H206Q222 18 222 34V98Q222 114 206 114H96L62 144V114H34Q18 114 18 98V34Q18 18 34 18Z'), woord(120, 60, 29, groet), lijn('M52 84H150', LIJN, 7), vink(198, 112, 20)),
  geef: () => plaat(vorm('M8 120Q4 88 40 84Q80 76 92 104Q98 138 60 142Q16 148 8 120Z'), vorm('M146 74Q138 40 176 30Q224 22 230 58Q236 96 196 98Q154 102 146 74Z'), lijn('M50 112Q92 30 184 62', R1, 6), start(50, 112), stip(104, 64, 1), munt(186, 62, 22, 100, 1)),
  wacht: () => plaat(telefoon(22, 16, 72, 128, munt(58, 72, 22, 200), kruis(58, 116, 11, INKT)), rond(164, 80, 52, LAND, { stroke: INKT, 'stroke-width': 7 }), ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2; return lijn(`M${164 + 38 * Math.cos(a)} ${80 + 38 * Math.sin(a)}L${164 + 43 * Math.cos(a)} ${80 + 43 * Math.sin(a)}`, INKT, 5); }), woord(164, 92, 34, '12')),
  telt: () => plaat(vorm(eiland), lijn('M52 112L190 56', INKT, 3, { 'stroke-dasharray': '2 8' }), lijn('M52 112Q60 66 104 58Q150 56 190 56Q192 96 148 116', R1, 5), start(52, 112), stip(104, 58, 1), stip(190, 56, 2), munt(148, 116, 15, 50, 1)),
  kleur: () => plaat(vorm(eiland), vorm('M62 50Q84 20 122 30L134 74L88 82Z', R1), vorm('M88 82L134 74L164 104L130 138L74 128Z', R2), vorm('M122 30Q160 10 190 34L176 72L134 74Z', R2), vorm('M176 72L220 74Q232 112 200 128L164 104Z', R1),
    lijn('M62 50L88 82L74 128M88 82L134 74L122 30M134 74L176 72L190 34M134 74L164 104L176 72L220 74M164 104L130 138M164 104L200 128', LAND, 3)),
  eerlijk: () => plaat(munt(62, 76, 42, 200), sticker(62, 76, 27), vink(98, 114), vak(140, 28, 84, 98, 4, '#fff', { transform: 'rotate(6 182 77)' }), sv('g', { transform: 'rotate(6 182 77)' }, vak(147, 35, 70, 68, 2, '#b3d3de'), munt(182, 69, 27, 200), sticker(182, 69, 17)), kruis(214, 122)),
  blok: () => plaat(lijn('M14 118Q40 52 104 78', R1, 6), start(14 + 6, 112), stip(56, 73, 1), sv('g', { opacity: .45 }, munt(146, 82, 48, 200)), kruis(188, 118, 20, INKT)),
};

/* ---------- tekst ---------- */
const T = {
  nl: {
    kop: 'Spelregels', groet: 'Groetjes!',
    intro: 'Tien euromunten reizen met een QR-sticker rond. Wie er een vindt, zet hem op de kaart en geeft hem door. Meedoen is gratis en je hebt geen account nodig. Er zijn geen prijzen: het gaat erom hoe ver de munten komen.',
    zo: 'Zo speel je mee',
    stappen: [
      ['vind', 'Vind een munt', 'Zie je een ronde QR-sticker op een euromunt? Dan heb je er een gevonden! Er zijn er tien: 2 euro, 1 euro, 50 cent, 20 cent en 10 cent, elk in reeks 1 en in reeks 2.'],
      ['scan', 'Scan de sticker', 'Richt de camera van je telefoon op de sticker en open de link. Alleen met de sticker kun je een munt op de kaart zetten. Zonder sticker kun je wel alles bekijken.'],
      ['plek', 'Bepaal je postcode', 'Deel één keer je exacte locatie. Je telefoon zoekt daar de postcode bij. Ben je in het buitenland, dan telt alleen het land. Zet de munt op de kaart op de plek waar je op dat moment bent.'],
      ['bericht', 'Laat iets achter', 'Je mag een naam (20 tekens) en een berichtje (140 tekens) invullen. Het hoeft niet. Gebruik liever een bijnaam. Ik bekijk alles eerst; pas daarna kan iedereen het lezen.'],
      ['geef', 'Geef de munt door', 'Geef hem uit of geef hem aan iemand anders, het liefst op een plek waar hij nog niet is geweest. Gebruik hem niet in een automaat: de sticker kan blijven plakken.'],
    ],
    delen: [
      ['wacht', 'Wanneer mag het opnieuw?', ['Dezelfde munt kun je met hetzelfde toestel na 12 uur weer op de kaart zetten.', 'Een andere munt mag meteen.', 'Iemand anders mag dezelfde munt ook meteen op de kaart zetten. Zo kan een munt op een markt snel rondgaan.']],
      ['telt', 'Zo tellen de kilometers', ['Alle afstanden zijn hemelsbreed, van het midden van de ene postcode naar het midden van de andere.', 'Gereisd: alle stappen binnen Nederland bij elkaar opgeteld.', 'Verst van de start: de grootste afstand tot de start die de munt ooit heeft gehaald. Terugreizen maakt dat niet kleiner.', 'Een vondst in het buitenland telt mee als vinder, maar de reis erheen en terug levert geen kilometers op.']],
      ['kleur', 'Welke reeks komt het verst?', ['Van elke munt telt de verste afstand van zijn start. Die vijf afstanden samen zijn de stand van de reeks.', 'Een postcode krijgt de kleur van de munt die er het laatst was: oranje voor reeks 1, groen voor reeks 2.', 'Er zijn ook records: verst van de start, verste sprong, langste stilte en meeste vinders.', 'Staat er "Zzz" bij een munt? Dan is hij al 30 dagen of langer niet gevonden.']],
    ],
    eerlijkKop: 'Speel eerlijk',
    wel: ['Dit mag', ['Een munt op de kaart zetten die je echt in je hand hebt.', 'Hem uitgeven, weggeven of meenemen op reis.', 'Je plaatje delen met vrienden.', 'Alle munten volgen, ook als je er geen hebt.']],
    niet: ['Dit mag niet', ['Een munt op de kaart zetten met een foto van de sticker of een doorgestuurde link.', 'Je locatie vervalsen.', 'De 12 uur omzeilen, bijvoorbeeld met een privévenster.', 'Codes raden of de site op een andere manier manipuleren.', 'Een leesbare foto van de sticker online zetten.', 'Kwetsende teksten of gegevens van anderen invullen.']],
    leuk: ['Houd het leuk voor iedereen', ['Geef de munt door en manipuleer of vervals niets. Elke munt is afhankelijk van de mensen die hem vinden: blijft hij in een la liggen, dan stopt zijn reis.', 'De kaart is alleen leuk als hij klopt. Eén verzonnen vondst verpest de kilometers, de records en de strijd tussen de reeksen, en dat is jammer voor alle vinders die wel eerlijk meedoen.', 'Dus: zet de munt op de kaart waar je hem echt hebt, geef hem daarna door en kijk mee hoe ver hij komt!']],
    slot: [
      ['blok', 'Als er iets niet klopt', ['Is een vondst niet echt, dan kan ik die verwijderen.', 'Wordt er met een munt vals gespeeld, dan kan ik hem blokkeren. Hij is dan vervallen en kan niet meer op de kaart. Zijn spoor blijft te zien en zijn kilometers blijven meetellen.', 'Heb je zelf een foutje gemaakt, of is de sticker kapot? Mail mij. Het adres staat hieronder bij "Wie ik ben".']],
    ],
    geldKop: 'Het blijft gewoon geld',
    geld: 'De munt is echt en houdt zijn waarde. Heb je hem gekregen, dan is hij van jou. Je mag hem houden of de sticker eraf halen, maar dat maakt het minder leuk, want dan stopt zijn reis. Geef hem dus het liefst door, zodat hij in omloop blijft. Wil een winkel hem niet aannemen vanwege de sticker? Dring dan niet aan.',
    veiligKop: 'Speel veilig',
    veilig: 'Scan niet in het verkeer en ga voor een munt nooit naar een gevaarlijke of verboden plek. Jonger dan 16? Laat je naam en berichtje leeg, of vraag het eerst aan een ouder.',
    nieuw: 'Ik kan de spelregels aanpassen als dat nodig is. Laatst bijgewerkt: 2 januari 2027.',
  },
  en: {
    kop: 'Rules', groet: 'Hello!',
    intro: 'Ten euro coins are travelling around with a QR sticker. Whoever finds one puts it on the map and passes it on. Joining in is free and you do not need an account. There are no prizes: it is all about how far the coins get.',
    zo: 'How to play',
    stappen: [
      ['vind', 'Find a coin', 'Do you see a round QR sticker on a euro coin? Then you have found one! There are ten: 2 euro, 1 euro, 50 cent, 20 cent and 10 cent, each in set 1 and in set 2.'],
      ['scan', 'Scan the sticker', 'Point your phone camera at the sticker and open the link. You can only put a coin on the map with the sticker. Without it you can still look at everything.'],
      ['plek', 'Find your postcode', 'Share your precise location once. Your phone looks up the postcode. If you are abroad, only the country counts. Put the coin on the map in the place where you are at that moment.'],
      ['bericht', 'Leave something behind', 'You may enter a name (20 characters) and a message (140 characters). You do not have to. Please use a nickname. I review everything first; only then can everyone read it.'],
      ['geef', 'Pass the coin on', 'Spend it or give it to someone else, ideally somewhere it has not been yet. Do not use it in a vending machine: the sticker could get stuck.'],
    ],
    delen: [
      ['wacht', 'When can you do it again?', ['You can put the same coin on the map again with the same device after 12 hours.', 'A different coin is fine straight away.', 'Someone else can also put the same coin on the map straight away. That way a coin can move quickly around a market.']],
      ['telt', 'How the kilometres count', ['All distances are in a straight line, from the middle of one postcode to the middle of the next.', 'Travelled: all steps within the Netherlands added together.', 'Furthest from the start: the greatest distance from its start that the coin has ever reached. Travelling back does not make it smaller.', 'A find abroad counts as a finder, but the trip there and back does not add any kilometres.']],
      ['kleur', 'Which set gets the furthest?', ['For each coin, the furthest distance from its start counts. Those five distances together are the score of the set.', 'A postcode takes the colour of the coin that was there last: orange for set 1, green for set 2.', 'There are records too: furthest from the start, longest jump, longest silence and most finders.', 'Do you see "Zzz" next to a coin? Then it has not been found for 30 days or more.']],
    ],
    eerlijkKop: 'Play fair',
    wel: ['This is fine', ['Putting a coin on the map that you are really holding.', 'Spending it, giving it away or taking it on a trip.', 'Sharing your picture with friends.', 'Following all the coins, even if you do not have one.']],
    niet: ['This is not allowed', ['Putting a coin on the map using a photo of the sticker or a forwarded link.', 'Faking your location.', 'Getting around the 12 hours, for example with a private window.', 'Guessing codes or manipulating the site in any other way.', 'Posting a readable photo of the sticker online.', 'Entering hurtful text or other people\'s details.']],
    leuk: ['Keep it fun for everyone', ['Pass the coin on and do not manipulate or fake anything. Every coin depends on the people who find it: if it stays in a drawer, its journey ends.', 'The map is only fun if it is right. One made-up find spoils the kilometres, the records and the contest between the sets, and that is a shame for all the finders who do play fair.', 'So: put the coin on the map where you really have it, pass it on and watch how far it gets!']],
    slot: [
      ['blok', 'If something is not right', ['If a find is not real, I can delete it.', 'If someone cheats with a coin, I can block it. It is then retired and can no longer be put on the map. Its trail stays visible and its kilometres still count.', 'Did you make a mistake yourself, or is the sticker broken? Email me. The address is below under "Who I am".']],
    ],
    geldKop: 'It is still money',
    geld: 'The coin is real and keeps its value. If you were given it, it is yours. You may keep it or take the sticker off, but that makes it less fun, because its journey then ends. So please pass it on if you can, so that it stays in circulation. Does a shop not want to take it because of the sticker? Then please do not insist.',
    veiligKop: 'Play safely',
    veilig: 'Do not scan in traffic, and never go to a dangerous or forbidden place for a coin. Under 16? Leave your name and message empty, or ask a parent first.',
    nieuw: 'I may change the rules if needed. Last updated: 2 January 2027.',
  },
};

export const spelKop = () => T[taal].kop;
export function spelregels() {
  const s = T[taal], lijst = x => el('ul', {}, x.map(r => el('li', {}, r)));
  const deel = ([plaatje, kop, x]) => el('div', { class: 'regel' }, PLAAT[plaatje](s.groet), el('div', {}, el('h3', {}, kop), Array.isArray(x) ? lijst(x) : el('p', {}, x)));
  const kant = ([kop, x], soort) => el('div', { class: soort }, el('h4', {}, kop), lijst(x));
  return el('section', { class: 'spel', id: 'spelregels' }, el('h2', {}, s.kop), el('p', { class: 'groter' }, s.intro),
    el('h3', { class: 'tussen' }, s.zo),
    el('ol', {}, s.stappen.map(([plaatje, kop, x], i) => el('li', { class: 'regel' }, PLAAT[plaatje](s.groet), el('div', {}, el('h4', {}, `${i + 1}. ${kop}`), el('p', {}, x))))),
    s.delen.map(deel),
    el('div', { class: 'regel boven-uit' }, PLAAT.eerlijk(), el('div', {}, el('h3', {}, s.eerlijkKop), el('div', { class: 'welniet' }, kant(s.wel, 'wel'), kant(s.niet, 'niet')))),
    el('div', { class: 'melding oproep' }, el('h3', {}, s.leuk[0]), s.leuk[1].map(r => el('p', {}, r))),
    s.slot.map(deel),
    el('div', { class: 'welniet los' }, el('div', {}, el('h3', {}, s.geldKop), el('p', {}, s.geld)), el('div', {}, el('h3', {}, s.veiligKop), el('p', {}, s.veilig))),
    el('p', { class: 'zacht' }, s.nieuw));
}
