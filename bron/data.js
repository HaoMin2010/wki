// NEPGEGEVENS voor het voorbeeld. Codes en vondsten zijn verzonnen.
// v(plek, dagen geleden, naam, berichtje, status): plek is een postcode of een landcode.
// status: 'goed' (bekeken) of 'wacht' (nog niet bekeken). De eerste vondst is altijd de start.
const v = (plek, dagen, naam = '', bericht = '', status = 'goed') => ({ plek, dagen, naam, bericht, status });

const MUNTEN = [
  { code: 'WKI4827', waarde: 200, reeks: 1, vondsten: [
    v('3262', 96), v('3011', 88, 'Sam', 'Gekregen als wisselgeld bij de bakker!'), v('2511', 71, 'Noor'),
    v('1012', 52, '', 'Gevonden in mijn jaszak'), v('DE', 37, 'Jonas', 'Grüße aus Köln!'),
    v('6511', 21, 'Fatima', 'Terug in Nederland, welkom thuis.'), v('7411', 6, 'Kees', 'Wat een leuk idee!', 'wacht') ] },
  { code: 'WKI1593', waarde: 100, reeks: 1, vondsten: [
    v('3262', 96), v('3311', 90, 'Lotte'), v('4811', 64, 'Daan', 'Van de kermis'), v('5611', 33, 'Mila'), v('6211', 9, 'Bram', 'Verder zuidelijk kan bijna niet') ] },
  { code: 'WKI7046', waarde: 50, reeks: 1, vondsten: [
    v('3262', 96), v('3511', 80, 'Youssef'), v('3811', 47, '', 'Lag in het winkelwagentje') ] },
  { code: 'WKI2318', waarde: 20, reeks: 1, vondsten: [
    v('3262', 96), v('4461', 70, 'Anne'), v('4331', 12, 'Piet', 'Groetjes uit Zeeland') ] },
  { code: 'WKI9460', waarde: 10, reeks: 1, vondsten: [ v('3262', 96), v('2611', 58, 'Eva') ] },

  { code: 'WKI3175', waarde: 200, reeks: 2, vondsten: [
    v('3262', 96), v('5211', 85, 'Tess'), v('6811', 66, 'Omar'), v('7511', 45, 'Jip', 'Bij de tankstop gekregen'),
    v('9711', 24, 'Sanne', 'Helemaal in het noorden!'), v('1791', 4, 'Ruben', 'Hij kan nu ook varen', 'wacht') ] },
  { code: 'WKI6802', waarde: 100, reeks: 2, vondsten: [
    v('3262', 96), v('2311', 78, 'Isa'), v('1811', 40, 'Tom'), v('2311', 15, 'Isa', 'Hij is weer terug!') ] },
  { code: 'WKI5239', waarde: 50, reeks: 2, vondsten: [
    v('3262', 96), v('BE', 74, 'Lien', 'Op de markt in Gent'), v('5911', 29, 'Joris') ] },
  { code: 'WKI8714', waarde: 20, reeks: 2, vondsten: [ v('3262', 96), v('8232', 61, 'Hugo'), v('8911', 18, '', '') ] },
  { code: 'WKI4091', waarde: 10, reeks: 2, vondsten: [] },
];

// Zo doet het voorbeeld alsof de telefoon deze plek heeft gevonden.
const NEP_GPS = '8011';
