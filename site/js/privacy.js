import { el } from './dom.js';
import { taal } from './taal.js';
import { CONTACT } from './instellingen.js';

const INHOUD = {
  nl: ['Privacy en bronnen', [
    ['Wat ik bewaar', ['De 4 cijfers van je postcode, of het land als je in het buitenland bent.', 'De datum en tijd waarop je de munt op de kaart zette. Die staan ook op de site.', 'Je naam en berichtje, als je die invult. Dat hoeft niet.']],
    ['Je locatie', 'Je telefoon zoekt zelf op in welke postcode je bent. Je precieze locatie verlaat je telefoon niet.'],
    ['Waarom', 'Zo kan iedereen volgen hoe ver elke munt reist. Ik gebruik je gegevens nergens anders voor. Er zijn geen advertenties en geen trackers.'],
    ['Hoe lang', 'Vondsten blijven staan zolang dit project loopt. Een naam of berichtje dat ik afkeur, wis ik meteen.'],
    ['Beveiliging', 'Wordt er een verkeerde code geprobeerd, dan bewaar ik een versleutelde versie van het internetadres, om raden af te remmen. Die wis ik binnen 24 uur.'],
    ['Op je toestel', 'Ik onthoud welke taal je kiest. Zet je een munt op de kaart, dan krijgt je toestel ook een willekeurig nummer. Daarmee kan hetzelfde toestel dezelfde munt pas na 12 uur opnieuw op de kaart zetten. In de database staat alleen een versleutelde versie, en die wis ik binnen 13 uur.'],
    ['Wie helpt mij', 'De site staat bij GitHub en de gegevens staan bij Supabase. Zij kunnen technische gegevens verwerken, zoals je internetadres, om hun dienst te laten werken.'],
    ['Je vondst laten verwijderen', c => ['Mail naar ', c, '. Schrijf erbij welke munt het was, in welke postcode, en op welke dag en tijd. Dan haal ik je naam, je berichtje of de hele vondst weg.']],
    ['Kan het misgaan?', 'Wie een foto van de QR-code heeft, kan de munt later opnieuw op de kaart zetten. Ook kan iemand een locatie vervalsen. Ik kan dus niet beloven dat elke stap echt is. Speel alsjeblieft eerlijk mee, dan blijft het leuk voor iedereen.'],
    ['Bronnen', ['Postcodes en provincies: CBS, via PDOK (CC BY 4.0), bewerkt.', 'Landsgrens van Nederland: Kadaster, via PDOK (CC BY 4.0), bewerkt.', 'Grens van België: NGI-IGN en Statbel, via geoBoundaries (CC BY 4.0), bewerkt.', 'Plaatsnamen: BAG, Kadaster. Overige landen: Natural Earth.', 'Lettertype: Gabarito (SIL Open Font License).']],
  ]],
  en: ['Privacy and sources', [
    ['What I store', ['The 4 digits of your postcode, or the country if you are abroad.', 'The date and time you put the coin on the map. The site shows these too.', 'Your name and message, if you enter them. You do not have to.']],
    ['Your location', 'Your phone works out which postcode you are in. Your exact location does not leave your phone.'],
    ['Why', 'So that everyone can follow how far each coin travels. I do not use your data for anything else. There are no adverts and no trackers.'],
    ['How long', 'Finds stay for as long as this project runs. A name or message that I reject is deleted straight away.'],
    ['Security', 'If a wrong code is tried, I store an encrypted version of the internet address to slow down guessing. I delete it within 24 hours.'],
    ['On your device', 'I remember which language you choose. If you put a coin on the map, your device also gets a random number. It means the same device can only put the same coin on the map again after 12 hours. The database only holds an encrypted version, which I delete within 13 hours.'],
    ['Who helps me', 'The site is hosted by GitHub and the data is stored with Supabase. They may process technical data, such as your internet address, to run their service.'],
    ['Having your find removed', c => ['Email ', c, '. Tell me which coin it was, in which postcode, and on which day and time. I will then remove your name, your message or the whole find.']],
    ['Can it go wrong?', 'Anyone with a photo of the QR code can put the coin on the map again later. A location can also be faked. So I cannot promise that every step is real. Please play fair, that keeps it fun for everyone.'],
    ['Sources', ['Postcodes and provinces: CBS, via PDOK (CC BY 4.0), adapted.', 'Dutch national border: Kadaster, via PDOK (CC BY 4.0), adapted.', 'Belgian border: NGI-IGN and Statbel, via geoBoundaries (CC BY 4.0), adapted.', 'Place names: BAG, Kadaster. Other countries: Natural Earth.', 'Typeface: Gabarito (SIL Open Font License).']],
  ]],
};
export function schermPrivacy() {
  const [titel, delen] = INHOUD[taal];
  return [el('div', { class: 'tekst intro' }, el('h1', { tabindex: -1 }, titel), delen.map(([kop, x]) => [el('h2', {}, kop),
    Array.isArray(x) ? el('ul', {}, x.map(r => el('li', {}, r))) : el('p', {}, typeof x === 'function' ? x(el('a', { href: 'mailto:' + CONTACT }, CONTACT)) : x)]).flat())];
}
