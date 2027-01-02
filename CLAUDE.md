# Waar kom ik?

Lees eerst `MASTERPROMPT.md`. Praat Nederlands met de gebruiker en leg stappen voor GitHub en Supabase één voor één uit.
Vraag akkoord voordat je iets online zet, pusht, in Supabase verandert of gegevens verwijdert. Vraag nooit om wachtwoorden of geheime sleutels.

## Besluiten van de gebruiker die voor de masterprompt gaan

- De projectnaam is altijd **Waar kom ik?**, ook in het Engels. In het Engels staat "Where will I go?" er klein onder. Overige teksten worden wel vertaald.
- Toon bezoekers geen muntcodes. Een munt heet "2 euro, reeks 1". De code staat alleen in het adres en op de beheerpagina.
- Onder de strijd staat per reeks het aantal plaatsen ("15 plaatsen"), niet "postcodes ingekleurd".
- Op de startpagina is nog geen munt gekozen, dus daar staat geen "ik", "mij" of "mijn" (behalve in de projectnaam) en geen tegel "Ik sta nog niet op de kaart".
- Alle andere teksten staan in de ik-vorm: op de pagina van een munt praat de munt zelf, op de privacypagina de maker. Nooit "wij" of "we". Dit gaat voor de zinnen in de masterprompt.
- Bij elke vondst staat ook de tijd (Nederlandse tijd), bijvoorbeeld voor een markt waar een munt snel rondgaat.
- De site vraagt bezoekers om eerlijk te spelen en niets te manipuleren.
- GitHub-gebruikersnaam: HaoMin2010, dus de site komt op https://haomin2010.github.io/wki/
- Wachttijd: 12 uur per munt per toestel. Een andere munt op hetzelfde toestel mag meteen, en andere toestellen mogen onbeperkt. Dit vervangt de 12 uur per munt uit de masterprompt. Het toestel is een willekeurig nummer in localStorage, niet het IP-adres (op een markt delen veel mensen er een). Staat op één plek: `prive.wachttijd()` in `01_basis.sql`.
- Een geblokkeerde munt is vervallen: zijn spoor blijft te volgen tot de blokkade, met de melding "Ik ben geblokkeerd en vervallen". Hij blijft meetellen in de strijd.
- Er is één testmunt met code `WKIT` + 3 cijfers (zie `munten.json`). Hij telt nergens mee en is alleen via zijn eigen adres te zien.

## Waar staat wat

| Map | Inhoud |
|---|---|
| `site/` | Broncode van de site. `js/app.js` start; `js/plek.js` zet gps om; `js/kaart.js` tekent |
| `site/js/spel.js` | Spelregels met tekeningen, bovenaan de privacypagina. Pas deze tekst aan als een spelregel verandert |
| `bouw.mjs` | Maakt `dist/`, met een pagina per munt. Leest `instellingen.json` en `munten.json` (beide openbaar) |
| `supabase/migrations/` | Tabellen, rechten en functies. Alle regels worden hier afgedwongen |
| `tests/` | Zie hieronder |
| `gereedschap/` | Testserver, munten en stickers maken |
| `kaart/` | Kaartdata en scripts, herkomst in `BRONNEN.md` |
| `geheim/` | Sleutels, stickers, testlogin. Nooit in Git, nooit in de chat |
| `bron/`, `voorbeeld/` | Goedgekeurd ontwerp met nepgegevens. Teksten zijn ouder; `site/` is leidend |

## Opdrachten

- `npm run test-site`: echte site met een database in het geheugen, op http://localhost:8124/wki/
- `npm test`: database, locatie en rekenregels
- `npm run test-browser`: hele route in Chrome (de testserver mag dan niet al draaien)
- `tests/gelijktijdig.test.mjs`: twee pins tegelijk, heeft een echte Postgres nodig (uitleg bovenin)

## Let op

- `gereedschap/maak-munten.mjs` is al gedraaid. Codes en sleutels niet meer veranderen zodra er stickers zijn.
- Zet tekst van bezoekers alleen via `el()` of `textContent` op de pagina.
- De pagina heeft een streng beveiligingsbeleid (CSP): geen `style=""`, geen scripts in de HTML.
- De landsgrens beslist vóór de postcode, want postcode 5111 loopt dwars door Baarle-Hertog.
