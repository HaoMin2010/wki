import { el } from './dom.js';
import { taal } from './taal.js';
import { CONTACT } from './instellingen.js';
import { spelregels, spelKop } from './spel.js';

const naar = (url, tekst) => el('a', { href: url, rel: 'noreferrer' }, tekst);
const mail = () => naar('mailto:' + CONTACT, CONTACT);
const ccby = () => naar('https://creativecommons.org/licenses/by/4.0/deed.nl', 'CC BY 4.0');
// Een lijst wordt een opsomming, een functie geeft de stukjes van een zin met links erin.
const INHOUD = {
  nl: ['Privacy en bronnen', [
    ['Wie ik ben', () => ['Ik ben Hao Min Arnts, de maker van Waar kom ik?. Ik doe dit als hobby en ben verantwoordelijk voor je gegevens. Je bereikt mij via ', mail(), '.']],
    ['Wat ik bewaar', ['De 4 cijfers van je postcode, of het land als je in het buitenland bent.', 'De datum en tijd waarop je de munt op de kaart zette.', 'Je naam en berichtje, als je die invult. Dat hoeft niet.']],
    ['Wat iedereen kan zien', 'Je postcode of land, de datum en de tijd staan meteen openbaar op de site. Je naam en berichtje pas nadat ik ze heb bekeken. Gebruik liever een bijnaam, en zet geen gegevens van jezelf of een ander in je berichtje.'],
    ['Jonger dan 16?', 'Laat je naam en berichtje dan leeg, of vraag eerst toestemming aan een ouder of verzorger.'],
    ['Je locatie', 'De site zoekt op je eigen telefoon op in welke postcode je bent. Je precieze locatie komt niet bij mij terecht. Je telefoon of browser kan voor de plaatsbepaling wel zelf een dienst van bijvoorbeeld Google of Apple gebruiken.'],
    ['Waarom ik dit mag bewaren', ['De plek en tijd van je vondst: gerechtvaardigd belang. Zonder die gegevens is niet te volgen hoe ver een munt reist.', 'Je naam en berichtje: jouw toestemming. Die geef je door ze in te vullen en op de kaart te zetten. Je kunt je toestemming altijd intrekken.', 'De beveiliging hieronder: gerechtvaardigd belang, om misbruik tegen te gaan.']],
    ['Wat ik niet doe', 'Ik gebruik je gegevens nergens anders voor en verkoop ze niet. Er zijn geen advertenties en geen trackers, en er worden geen automatische besluiten met grote gevolgen over je genomen.'],
    ['Hoe lang', 'Vondsten blijven staan zolang dit project loopt, want ze vormen samen de reis van de munt. Stop ik met het project, dan wis ik alles binnen 30 dagen. Een naam of berichtje dat ik afkeur, wis ik meteen.'],
    ['Beveiliging', 'Wordt er een verkeerde code geprobeerd, dan bewaar ik een onherkenbaar gemaakte versie van het internetadres, om raden af te remmen. Die wis ik binnen 24 uur.'],
    ['Op je toestel', 'Ik gebruik geen cookies. Je browser onthoudt wel welke taal je kiest. Zet je een munt op de kaart, dan krijgt je toestel ook een willekeurig nummer. Daarmee kan hetzelfde toestel dezelfde munt pas na 12 uur opnieuw op de kaart zetten. In de database staat alleen een onherkenbaar gemaakte versie, en die wis ik binnen 13 uur. Het nummer op je toestel verdwijnt als je de site na die 12 uur weer opent. Dit is nodig om de site te laten werken, daarom vraag ik er geen toestemming voor.'],
    ['Wie helpt mij', () => ['De site staat bij GitHub in de Verenigde Staten. GitHub bewaart het internetadres van bezoekers voor de beveiliging (', naar('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'privacyverklaring van GitHub'), '). De database staat bij Supabase, in Duitsland. Supabase verwerkt technische gegevens, zoals je internetadres, en kan voor onderhoud en hulp ook gegevens buiten Europa verwerken, zoals in Singapore en de Verenigde Staten. Daarvoor gelden de standaardcontracten van de Europese Commissie (', naar('https://supabase.com/legal/customer-resources/data-processing-addendum', 'afspraken met Supabase'), ').']],
    ['Jouw rechten', () => ['Je mag je gegevens inzien, laten verbeteren, laten wissen, laten beperken of meekrijgen. Ook mag je bezwaar maken. Mail mij, dan antwoord ik binnen een maand. Ben je het niet met mij eens, dan kun je een klacht indienen bij de ', naar('https://www.autoriteitpersoonsgegevens.nl/', 'Autoriteit Persoonsgegevens'), '.']],
    ['Je vondst laten verwijderen', () => ['Mail naar ', mail(), '. Schrijf erbij welke munt het was, in welke postcode, en op welke dag en tijd. Dan haal ik je naam, je berichtje of de hele vondst weg.']],
    ['Iets melden', () => ['Zie je een naam of berichtje dat kwetsend is, privégegevens bevat of volgens jou niet mag? Mail naar ', mail(), ' met de link van de pagina, de tekst en waarom die weg moet. Ik bekijk elke melding zo snel mogelijk en laat je weten wat ik doe.']],
    ['De munten', 'Ik plak alleen een sticker op een echte euromunt. De munt houdt dezelfde waarde en je mag de sticker eraf halen. Dit project hoort niet bij de Europese Unie, De Nederlandsche Bank of een andere bank.'],
    ['Kan het misgaan?', 'Wie een foto van de QR-code heeft, kan de munt later opnieuw op de kaart zetten. Ook kan iemand een locatie vervalsen. Ik kan dus niet beloven dat elke stap echt is. Speel alsjeblieft eerlijk mee, dan blijft het leuk voor iedereen.'],
    ['Bronnen', [() => ['Postcodes en provincies: CBS, via ', naar('https://www.pdok.nl/', 'PDOK'), ' (', ccby(), '), bewerkt.'], () => ['Landsgrens van Nederland: Kadaster, via PDOK (', ccby(), '), bewerkt.'], () => ['Grens van België: NGI-IGN en Statbel, via ', naar('https://www.geoboundaries.org/', 'geoBoundaries'), ' (', ccby(), '), bewerkt.'], 'Plaatsnamen: BAG, Kadaster. Overige landen: Natural Earth.', 'Lettertype: Gabarito (SIL Open Font License). Kaarttechniek: topojson-client van Michael Bostock (ISC).']],
    ['Laatst bijgewerkt', '2 januari 2027'],
  ]],
  en: ['Privacy and sources', [
    ['Who I am', () => ['I am Hao Min Arnts, the maker of Waar kom ik?. This is a hobby project and I am responsible for your data. You can reach me at ', mail(), '.']],
    ['What I store', ['The 4 digits of your postcode, or the country if you are abroad.', 'The date and time you put the coin on the map.', 'Your name and message, if you enter them. You do not have to.']],
    ['What everyone can see', 'Your postcode or country, the date and the time are public on the site straight away. Your name and message only after I have reviewed them. Please use a nickname, and do not put personal details of yourself or anyone else in your message.'],
    ['Under 16?', 'Leave your name and message empty, or ask a parent or guardian for permission first.'],
    ['Your location', 'The site works out on your own phone which postcode you are in. Your exact location does not reach me. Your phone or browser may itself use a service from, for example, Google or Apple to find your position.'],
    ['Why I may store this', ['The place and time of your find: legitimate interest. Without them nobody can follow how far a coin travels.', 'Your name and message: your consent. You give it by filling them in and putting the coin on the map. You can withdraw your consent at any time.', 'The security below: legitimate interest, to prevent abuse.']],
    ['What I do not do', 'I do not use your data for anything else and I do not sell it. There are no adverts and no trackers, and no automated decisions with major effects are made about you.'],
    ['How long', 'Finds stay for as long as this project runs, because together they form the journey of the coin. If I stop the project, I delete everything within 30 days. A name or message that I reject is deleted straight away.'],
    ['Security', 'If a wrong code is tried, I store a scrambled version of the internet address to slow down guessing. I delete it within 24 hours.'],
    ['On your device', 'I do not use cookies. Your browser does remember which language you choose. If you put a coin on the map, your device also gets a random number. It means the same device can only put the same coin on the map again after 12 hours. The database only holds a scrambled version, which I delete within 13 hours. The number on your device disappears when you open the site again after those 12 hours. The site needs this to work, so I do not ask for consent.'],
    ['Who helps me', () => ['The site is hosted by GitHub in the United States. GitHub stores the internet address of visitors for security (', naar('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'GitHub privacy statement'), '). The database is hosted by Supabase, in Germany. Supabase processes technical data, such as your internet address, and may also process data outside Europe for maintenance and support, for example in Singapore and the United States. The standard contractual clauses of the European Commission apply to that (', naar('https://supabase.com/legal/customer-resources/data-processing-addendum', 'agreement with Supabase'), ').']],
    ['Your rights', () => ['You may see, correct, delete, restrict or receive your data. You may also object. Email me and I will answer within a month. If you disagree with me, you can complain to the ', naar('https://www.autoriteitpersoonsgegevens.nl/en', 'Dutch Data Protection Authority'), '.']],
    ['Having your find removed', () => ['Email ', mail(), '. Tell me which coin it was, in which postcode, and on which day and time. I will then remove your name, your message or the whole find.']],
    ['Reporting something', () => ['Do you see a name or message that is hurtful, contains private details or should not be allowed? Email ', mail(), ' with the link to the page, the text and why it should go. I look at every report as soon as possible and let you know what I do.']],
    ['The coins', 'I only put a sticker on a real euro coin. The coin keeps its value and you may take the sticker off. This project is not connected to the European Union, the Dutch central bank or any other bank.'],
    ['Can it go wrong?', 'Anyone with a photo of the QR code can put the coin on the map again later. A location can also be faked. So I cannot promise that every step is real. Please play fair, that keeps it fun for everyone.'],
    ['Sources', [() => ['Postcodes and provinces: CBS, via ', naar('https://www.pdok.nl/', 'PDOK'), ' (', ccby(), '), adapted.'], () => ['Dutch national border: Kadaster, via PDOK (', ccby(), '), adapted.'], () => ['Belgian border: NGI-IGN and Statbel, via ', naar('https://www.geoboundaries.org/', 'geoBoundaries'), ' (', ccby(), '), adapted.'], 'Place names: BAG, Kadaster. Other countries: Natural Earth.', 'Typeface: Gabarito (SIL Open Font License). Map technology: topojson-client by Michael Bostock (ISC).']],
    ['Last updated', '2 January 2027'],
  ]],
};
const zin = x => typeof x === 'function' ? x() : [x];
export function schermPrivacy() {
  const [titel, delen] = INHOUD[taal];
  return [el('div', { class: 'tekst intro' }, el('h1', { tabindex: -1 }, taal === 'nl' ? 'Spelregels en privacy' : 'Rules and privacy'),
    el('p', { class: 'spring' }, el('a', { href: '#spelregels' }, spelKop()), el('a', { href: '#privacy' }, titel))),
  spelregels(),
  el('section', { class: 'tekst', id: 'privacy' }, el('h2', { class: 'groot' }, titel), delen.map(([kop, x]) => [el('h3', {}, kop),
    Array.isArray(x) ? el('ul', {}, x.map(r => el('li', {}, ...zin(r)))) : el('p', {}, ...zin(x))]).flat())];
}
