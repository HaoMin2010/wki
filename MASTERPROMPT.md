# Masterprompt: Waar kom ik?

Je bouwt de website **Waar kom ik?**. Ik breng 10 echte euromunten in omloop met een QR-sticker. Wie een munt vindt, scant hem en zet hem op de kaart van Nederland. Iedereen kan op de site volgen hoe ver elke munt reist.

Praat Nederlands met mij. Leg stappen die ik zelf moet doen (GitHub, Supabase) uit alsof ik het voor het eerst doe, één stap tegelijk.

## 1. Wat er al is

In deze map staat een startpakket. Bekijk dit eerst, voordat je code schrijft.

| Bestand | Wat het is |
|---|---|
| `voorbeeld/index.html` | Werkend voorbeeld met nepgegevens. Dit ontwerp is goedgekeurd. |
| `bron/app.html`, `bron/data.js`, `bron/build.py` | Leesbare broncode van het voorbeeld, de nepgegevens en het bouwscript |
| `bron/topojson-client.min.js`, `bron/gabarito.woff2` | Bibliotheek en lettertype van het voorbeeld |
| `kaart/nl.json` | Vereenvoudigde postcodekaart (TopoJSON) die het voorbeeld gebruikt |
| `kaart/pc4.geojson.gz` | Onvereenvoudigde bron van die kaart |

Kaarteigenschappen per gebied: `p` = postcode, `l` = plaats, `v` = provincie, `x` en `y` = punt in het gebied, `i` = inwoners. Coördinaten zijn Rijksdriehoek (EPSG:28992), in meters.

Schermen in het voorbeeld (achter het adres zetten): `#/` kaart, `#/WKI4827` spoor, `#/scan` na scannen, `#/gepind` na pinnen, `#/dicht` zonder QR, `#/beheer` nakijken.

**Neem ontwerp, kleuren, teksten en bediening van de kaart over.** Verander ze alleen als ik erom vraag of als iets aantoonbaar niet werkt. Het voorbeeld zelf is geen productiecode: gegevens, gps, opslaan en inloggen zijn nep, en het zet tekst via `innerHTML` op de pagina. Dat laatste mag niet met invoer van bezoekers.

## 2. Vaste keuzes

- **Munten:** 2 reeksen van 10 cent, 20 cent, 50 cent, 1 euro en 2 euro. Samen 10 munten.
- **Muntcode:** `WKI` + 4 willekeurige cijfers, uniek. Openbaar. Maak nieuwe codes; gebruik die uit het voorbeeld niet.
- **Geheime sleutel:** 6 tekens uit `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, cryptografisch willekeurig. Zit alleen in de QR.
- **Link in de QR:** `https://GEBRUIKERSNAAM.github.io/wki/WKI1234#ABC234`
- **Talen:** Nederlands en Engels. Taal van het toestel, met NL/EN-knop. Berichtjes van vinders worden niet vertaald.
- **Techniek:** statische site op GitHub Pages (repository `wki`) met Supabase als database. Houd het simpel: gewone HTML, CSS en JavaScript, geen groot framework. Laad lettertype en bibliotheken vanaf de eigen site, niet van andere servers.
- **Weggelaten:** "weer thuis"-melding, namen voor de munten, prijzen, e-mailadressen van vinders en zelf een postcode intypen. Voeg dit niet toe.

## 3. Wat een bezoeker ziet

### Algemene site (`/wki/`)

- Titel: **Waar kom ik?** / **Where will I go?**
- NL: "In Europa reist een munt heel ver. Maar hoe ver? Benieuwd? Doe mee! Vind je een munt? Scan hem en zet hem op de kaart!"
- EN: "Coins travel a long way across Europe. But how far? Curious? Join in! Found a coin? Scan it and put it on the map!"
- Kaart met alle sporen. Reeks 1 is oranje, reeks 2 groen.
- Teller: ingekleurde postcodes en bezochte provincies.
- Munt kiezen om zijn spoor te volgen.
- Strijd tussen de reeksen, met daaronder per reeks het aantal bezochte provincies en postcodes.
- Records: verst van de start, verste sprong, langste stilte, meeste vinders.
- Lege toestand voor als er nog geen munt gepind is.

### Kaart

- Alleen postcodes (4 cijfers), steden en provincies. Geen straten, wegen of gebouwen.
- **Alleen de exacte postcode kleurt**, niet het gebied eromheen. Zijn beide reeksen er geweest, gebruik dan de kleur van het laatste bezoek.
- Hoe verder je inzoomt, hoe meer plaatsen en postcodenummers verschijnen.
- **1 vinger vegen:** de pagina scrolt. De kaart beweegt niet en toont kort een zwart doorzichtig vlak: "Gebruik 2 vingers om de kaart te bewegen".
- **2 vingers:** schuiven en zoomen. **Dubbeltik:** inzoomen. **Dubbeltik, vasthouden en slepen:** schuiven met één vinger.
- **1 tik:** postcode, plaats, provincie en welke munten er zijn geweest.
- **Computer:** wiel scrolt de pagina, Ctrl + wiel zoomt, slepen schuift. Ook knoppen + en −, toetsenbord en "Toon alles" (alleen zichtbaar als de kaart verplaatst is).
- Munten die 30 dagen niet gescand zijn krijgen "Zzz".

### Spoor van een munt (`/wki/WKI1234`)

- Kaart met genummerde stappen, "Speel de reis af", kilometers en aantal vinders.
- Lijst met alle stappen, nieuwste boven, met datum.
- Goedgekeurde vondst:
  > Leuk, Sam heeft de munt gevonden!
  > Ik heb de munt gevonden in 3511, Utrecht, Utrecht.
  > "Berichtje"
- Geen naam ingevuld: gebruik "anoniem".
- Nog niet nagekeken: "Deze munt is gevonden in 3511, Utrecht, Utrecht." met het label "Naam en berichtje in behandeling".
- Zonder geldige sleutel kun je alles bekijken, maar niet pinnen. Leg uit dat je daarvoor de QR moet scannen.

### Na het scannen

1. Lees de sleutel uit het adres en haal hem daar meteen uit met `history.replaceState`. Bewaar hem alleen in het geheugen, niet in localStorage.
2. Vraag pas om de locatie nadat de vinder op een knop heeft getikt, met uitleg waarom.
3. Toon postcode, plaats en provincie. Naam (max. 20 tekens) en berichtje (max. 140 tekens) hoeven niet.
4. Knop: "Zet op de kaart".
5. Vermeld: "We bewaren alleen de 4 cijfers van je postcode, niet je precieze locatie. Je naam en berichtje worden eerst bekeken."

### Na het pinnen

- "Jij bent vinder nummer 7".
- "Jij hebt een nieuw stukje Nederland ingekleurd!", alleen als er nog nooit een munt in die postcode was.
- "Geef mij uit op een plek waar ik nog niet ben geweest."
- Tip: gebruik de munt liever niet in een automaat, vanwege de sticker.
- Deelplaatje van 1080 × 1350 met route en afstand. Deel via de deelfunctie van de telefoon, met downloaden als reserve. De gedeelde link bevat **nooit** de sleutel.

## 4. Rekenregels

- Afstand is een rechte lijn tussen de punten `x`,`y` van twee postcodes.
- Mijn eerste pin is de **start**. Die telt niet als vinder en krijgt geen speciale melding.
- **Stand van de strijd:** per munt de verste afstand die hij ooit van zijn start was, opgeteld per reeks. Totale kilometers tellen hier niet mee, zodat heen en weer reizen niet loont.
- **Totaal gereisd:** som van de sprongen tussen twee opeenvolgende vondsten in Nederland.
- **Buitenland:** staat als stap in de lijst met de naam van het land, zonder punt op de kaart. Telt als vinder, niet voor kilometers. Zit er een buitenlandse vondst tussen twee Nederlandse, dan telt die sprong niet.
- **Langste stilte:** dagen sinds de laatste vondst, nu gemeten.

## 5. Locatie

- Zet gps op het toestel zelf om naar een postcode: WGS84 naar Rijksdriehoek, daarna zoeken in welk gebied het punt ligt. **De precieze locatie verlaat het toestel nooit**, ook niet naar een kaartdienst of in logs.
- Bepaal het land ook op het toestel, met een klein bestand met landsgrenzen. Bewaar alleen de landcode.
- Ligt een punt op water of net buiten een gebied, maar wel in Nederland, neem dan de dichtstbijzijnde postcode binnen 1 km.
- Is de gps te onnauwkeurig voor een betrouwbare postcode, vraag dan om het opnieuw te proberen.
- Geef duidelijke uitleg bij geweigerde toestemming, geen signaal of time-out. Er is geen handmatige invoer.

## 6. Database en veiligheid

De browsercode en de publieke Supabase-sleutel zijn voor iedereen zichtbaar. Alle regels moeten daarom in de database worden afgedwongen.

- Row Level Security op alle tabellen. Bezoekers krijgen geen directe toegang tot tabellen, alleen tot een paar databasefuncties met vaste `search_path` en minimale rechten.
- **Openbaar lezen:** munten zonder sleutelgegevens, en vondsten waarbij naam en berichtje leeg zijn zolang ze niet zijn goedgekeurd. Stuur ongekeurde tekst nooit naar de browser van bezoekers.
- **Pinnen** controleert in één transactie: munt bestaat en is niet geblokkeerd, sleutel klopt, start bestaat, postcode of landcode is geldig, tekstlengtes, en 12 uur sinds de laatste vondst. Vergrendel de muntrij, zodat twee gelijktijdige pins niet allebei lukken.
- **De 12 uur gaat niet in na mijn startpin**, anders kan de eerste vinder die dag niet pinnen.
- Sla sleutels alleen gehasht op (bijvoorbeeld `crypt()` met bcrypt).
- Rem herhaald raden af per bezoeker, niet door de munt op slot te zetten. Anders kan iemand een munt expres blokkeren. Gebruik je hiervoor een gehasht IP-adres, verwijder dat dan binnen 24 uur.
- Toon invoer van bezoekers altijd als platte tekst (`textContent`).
- De `service_role`-sleutel, muntsleutels, wachtwoorden en het stickervel komen **nooit** in Git. Zet lokale geheimen in `geheim/` en neem die map vóór de eerste commit op in `.gitignore`.
- Wees eerlijk over de grens: wie een foto van de QR heeft, kan later opnieuw pinnen, en gps is te vervalsen. Beloof op de site niet dat dit onmogelijk is.

### Beheerpagina (`/wki/beheer/`)

- Inloggen met Supabase Auth. Aanmelden staat uit. Alleen mijn account staat op de beheerderslijst, gecontroleerd in de database.
- Naam en berichtje apart goed- of afkeuren. Afgekeurde naam wordt "anoniem", afgekeurd berichtje verdwijnt.
- Niets ingevuld: meteen goed, niet in de wachtrij.
- Vondst verwijderen (met bevestiging), munt blokkeren en deblokkeren.
- **Startpin:** ben ik ingelogd en scan ik een munt zonder start, dan kan ik de start zetten. Vertel bezoekers bij zo'n munt dat hij nog niet is gestart.
- Werkt goed op een telefoon.

## 7. GitHub Pages

- Maak per munt een echte pagina (`WKI1234/index.html`) met een bouwscript, plus een nette `404.html`. Dan geeft een gescande link geen 404-fout.
- Alles werkt onder het pad `/wki/`. Controleer dat de sleutel achter `#` behouden blijft als GitHub een `/` aan het adres toevoegt.
- Voeg titel, omschrijving en deelafbeelding toe voor WhatsApp.
- Gratis Supabase-projecten pauzeren bij te weinig activiteit. Zoek de actuele regels op, maak een eenvoudige dagelijkse controle en vertel me wat ik moet doen als het project toch stilvalt.

## 8. Kaartdata

- In `kaart/nl.json` hebben postcodes 1623 (Hoorn) en 4196 geen vlak, omdat ze te klein zijn. Zorg dat ze niet wegvallen en de site niet laten vastlopen.
- De oorspronkelijke bron is CBS en Esri Nederland. Ik kreeg de data via het open project `certegis` op GitHub. Controleer de voorwaarden. Gebruik bij voorkeur het actuele bestand rechtstreeks van CBS of PDOK, en zet de verplichte bronvermelding op de site.
- Houd de kaart snel op een gewone Android-telefoon. Laad hem apart van de pagina, zodat de tekst meteen zichtbaar is.

## 9. Stickers

Maak een script dat lokaal een PDF op A4 maakt, op ware grootte:

- Ronde stickers van 18 mm met een QR van ongeveer 11,5 mm en genoeg witruimte. Eén maat voor alle munten.
- Zwart op wit, als vectoren. Kies de foutcorrectie zo dat de blokjes zo groot mogelijk blijven.
- Onder elke sticker, buiten de snijlijn: waarde, reeks en muntcode, zodat ik ze niet verwissel.
- Een lijn van precies 50 mm om te controleren of de printer op 100% print.
- Een testvel met een ongevaarlijke testlink in QR-maten van 10, 11,5 en 13 mm.
- Controleer elke QR door hem weer uit te lezen en met de bedoelde link te vergelijken.

Maak de definitieve stickers pas nadat ik mijn GitHub-gebruikersnaam heb bevestigd en de site op dat adres werkt. Daarna mogen gebruikersnaam, repositorynaam, codes en sleutels niet meer veranderen.

## 10. Privacy en inhoud

- Korte privacypagina in twee talen: wat wordt bewaard, waarom, hoe lang, en hoe iemand zijn vondst laat verwijderen. Vraag mij welk contactadres erop moet.
- Geen trackers of advertenties.
- Gebruik eenvoudige getekende munten zoals in het voorbeeld, geen foto's of kopieën van echte euromunten.
- Goed leesbaar, met toetsenbord te bedienen en met respect voor "minder beweging".

## 11. Werkwijze

Begin met het bekijken van het startpakket. Geef daarna in maximaal 15 regels je plan en noem alleen vragen die je echt tegenhouden. Werk dan in deze volgorde:

1. **Basis:** projectmap, `.gitignore`, `CLAUDE.md` met de vaste keuzes, en het voorbeeld omgezet naar nette bestanden met een lokale testmodus.
2. **Database:** SQL-migraties, functies, rechten en tests.
3. **Scannen en pinnen**, inclusief alle foutmeldingen.
4. **Beheerpagina.**
5. **Deelplaatje, privacypagina en Engels.**
6. **Publiceren** op GitHub Pages, samen met mij.
7. **Stickers.**

Test na elke stap en laat kort zien wat werkt. Ga daarna door, tenzij je iets van mij nodig hebt.

**Vraag eerst mijn akkoord** voordat je iets online zet, naar GitHub pusht, iets in Supabase verandert of gegevens verwijdert. Accounts maken en wachtwoorden invullen doe ik zelf. Vraag mij nooit om een wachtwoord of geheime sleutel in de chat te plakken.

## 12. Klaar als dit klopt

- [ ] Verkeerde of ontbrekende sleutel: bekijken kan, pinnen niet, ook niet met een rechtstreeks verzoek aan de database
- [ ] Tweede pin binnen 12 uur geweigerd; eerste vinder na de start toegestaan
- [ ] Twee pins tegelijk: precies één lukt
- [ ] Ongekeurde naam en berichtje zijn nergens in het netwerkverkeer van bezoekers te vinden
- [ ] Een berichtje met HTML of script verschijnt als gewone tekst
- [ ] Een andere ingelogde gebruiker heeft geen beheerrechten
- [ ] Gps-punten in een stad, op de Waddeneilanden, op water, vlak bij de grens en in het buitenland geven het juiste resultaat
- [ ] Precieze coördinaten komen in geen enkel verzoek voor
- [ ] Alle kaartgebaren werken op een telefoon van 360 pixels breed en op de computer
- [ ] Rekenregels getest met een buitenlandse vondst ertussen en met heen en weer reizen
- [ ] Nederlands en Engels zijn compleet
- [ ] Geen sleutels of wachtwoorden in de Git-geschiedenis
- [ ] Alle 10 QR-codes zijn uitgelezen en openen de juiste munt

Zeg het eerlijk als je iets niet kon testen, zoals een echte telefoon of een geprinte sticker, en vertel mij dan hoe ik dat zelf controleer.
