# AI-Syöntitutka & Kalapäiväkirja 2.0

## 1. Tietokanta ja rajapinnat

FastFishinin uutta osiota palvellaan polussa `/tutka/`. Se käyttää Supabase Authin sähköpostilinkkejä. Aiemman Express-sovelluksen käyttäjät ja kirjautumisevästeet jatkavat toimintaansa erikseen. Vanhoja saaliita tai käyttäjiä ei tuoda automaattisesti.

| Kohde | Sisältö ja näkyvyys |
| --- | --- |
| `auth.users` | Supabasen hallitsema tilin identiteetti |
| `public.radar_catches` | Yksityinen saalis, aika, paino, viehe, kelin JSON-tilannekuva ja WGS84-piste. RLS rajaa omistajaan. Laite luo UUID:n ennen verkkopyyntöä. Omistaja ja UUID muodostavat yksilöllisen avaimen. |
| `public.radar_live` | Erillinen satunnainen tapahtumatunniste, laji, 100 g:n tarkkuus, viiden minuutin aikaväli ja julkinen ruutukeskipiste. Vain erikseen jaetut saaliit. |
| `radar_private.links` | Sisäinen yhteys omistajan saaliin ja julkisen tapahtuman välillä poistoja varten. Ei Data API -oikeuksia. |

Migraatio asentaa PostGISin `extensions`-skeemaan ja sallii kirjautuneille asiakkaille yksityisen Broadcast-kanavan kuuntelun. Realtime välittää tyhjän päivityssignaalin, jonka jälkeen asiakas hakee alueensa karkeistetut rivit. Ruutu pyöristetään metreissä EPSG:3067:ssa kerran palvelimella. Myös etäisyyshaku tehdään ruutukeskipisteisiin. Syötteen 10 km:n haku tarkoittaa ruutukeskipisteen etäisyyttä. Lukijalle ei luvata tiettyä vähimmäisetäisyyttä saalispaikan ja keskipisteen välillä. Vanha offline-saalis tallentuu yksityiseen historiaan. Yli vuorokauden vanhaa havaintoa ei nosteta uutena liveen.

| Rajapinta | Käyttö |
| --- | --- |
| `POST /functions/v1/weather` | JSON: lat, lon, water (lake/sea), valinnainen ISO-aika at. Sääpiste pyöristetään kahteen desimaaliin. Vastauksessa on UTC-tuntileima, paine nyt ja 3 h sitten (hPa), tuuli (m/s ja asteet), pilvisyys (%) ja veden lämpötila lähteineen. Aiemman ajan täydennys enintään 5 vrk. |
| `POST /rest/v1/radar_catches?on_conflict=owner_id,id` | Kirjautuneen käyttäjän idempotentti tallennus, Prefer: resolution=ignore-duplicates. Myös yksityiset GET- ja DELETE-operaatiot tukevat RLS-rajausta. |
| `POST /rest/v1/rpc/radar_nearby` | lat ja lon, korkeintaan 40 tapahtumaa viimeisen 24 h ajalta. Vastaus ei sisällä koordinaatteja. |
| Supabase Realtime | Sumean taulun muutokset lähettävät `fastfishin:radar`-kanavalle `changed`-signaalin. Yhteyden uudelleenavaus ja minuutin varmistushaku paikkaavat katkokset. |

Ilman Supabase-asetuksia paikallinen käyttötila hakee saman sääaineiston suoraan Open-Meteolta pyöristetyllä sijainnilla. Sääfunktio hakee Open-Meteon forecast- ja marine-rajapintoja. Maksutonta avointa rajapintaa käytettäessä varmista palveluntarjoajan käyttötarkoitukseen soveltuva sopimus ennen kaupallista julkaisua. Sisävesillä oma pintalämpömittaus on ensisijainen. Ilman mittausta vesilämpö jätetään pois. Osittain puuttuva sää tallentuu sellaisenaan.

## 2. Laskentamoottori

`lib/fishingEngine.ts` on puhdas funktio. Se ottaa ajan, sijainnin, säätilan, lajin, veden kirkkauden ja mahdollisen rannan suunnan. Tekijät normalisoidaan välille 0–1. Indeksi on 100 × käytettävissä olevien sopivuuksien painotettu keskiarvo. Alle 45 prosentin aineistopeitolla arvo jätetään näyttämättä. Lajitaulukossa ovat kaikki painot ja lämpötila-, pilvi- ja tuuliprofiilit. Tuulen suunta vaikuttaa suhteessa käyttäjän valitsemaan avoveden suuntaan. SunCalcin auringonkorkeus vaikuttaa värivalintaan ja kuun vaihe indeksin pieneen solunaariseen osatekijään.

Vieheet pisteytetään lajikohtaisesta valikoimasta. Järjestys reagoi näkyvyyteen, tuuleen ja indeksin tasoon. Väri reagoi myös valoisuuteen ja samean veden matalapaineeseen. Kyseessä on selitettävä asiantuntijasääntömalli. Painoja ei ole kalibroitu havaituista saaliista, eikä prosentti ole saamistodennäköisyys.

## 3. Sovellus ja käyttöönotto

Node 22.12+, Supabase CLI ja paikallista Supabasea varten Docker. Aja komennot tämän hakemiston juuresta.

1. Käynnistä paikallinen Supabase komennolla `supabase start`. Uuteen paikalliseen kantaan sovelletaan migrations-hakemiston SQL. Tarkista migraatiot komennolla `supabase migration list --local`.
2. Käynnistä sääfunktio toisessa terminaalissa komennolla `supabase functions serve weather`. Aseta Next-sovelluksen `.env.local`-tiedostoon `NEXT_PUBLIC_SUPABASE_URL` ja `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` oman projektin arvoilla. Palvelinavaimet eivät kuulu asiakassovellukseen.
3. Asenna lukitut riippuvuudet komennolla `npm ci` ja aja `npm run dev`. Avaa `http://localhost:3000/tutka/`. Lisää sama paluuosoite Supabase Authin sallittuihin uudelleenohjauksiin. Kehitystilassa sähköpostilinkit saa paikallisen Supabasen sähköpostinäkymästä.
4. Aja `npm test`, `npm run typecheck` ja `npm run build`. Tuotantoversio ja offline-välimuistin manifesti syntyvät hakemistoon `out/`. Testaa offline-avaus staattisesta tuotantokoosteesta ensimmäisen onnistuneen latauksen jälkeen.
5. Oikeassa FastFishin-projektissa ota tietokantavarmistus, tarkista PostGISin skeema, linkitä CLI oikeaan projektiin, tarkista `supabase db push --dry-run` ja aja `supabase db push` sekä `supabase functions deploy weather`. Salli julkisen sivuston todellinen `/tutka/`-paluuosoite Auth-asetuksissa. Rakenna frontend tämän projektin julkisilla ympäristöarvoilla.
6. Kopioi valmis osio ja lisää linkki FastFishingin etusivulle komennolla `node scripts/stage.mjs JULKAISUHAKEMISTO`, jossa argumentti on olemassa olevan sivuston valmisteltu julkaisuhakemisto. Julkaise hakemisto tavallisella staattisella julkaisulla. GitHub Pagesissa julkaisun on palveltava myös `_next`-hakemisto (Actions-artifact tai .nojekyll).

Saaliin painallus pyytää tuoreen GPS-paikan ja kuittaa ensin IndexedDB-transaktion. Uusinta käyttää samaa tunnistetta. Laitetilan ja jokaisen tilin jonot on erotettu. Tilille siirto edellyttää nimenomaista valintaa ja hävittää jakovalinnan. Saman laitteen käyttöjärjestelmäprofiili ja selaimen sivustotiedot ovat paikallisen tallennuksen luottamusraja. Sovelluksen käyttöön riittää laitteen päiväkirja ennen kirjautumista. Synkronointi, live ja monilaiteluku tarvitsevat Supabase-yhteyden. Vesillä taustakartta tarvitsee verkkoyhteyden uusiin karttatiiliin; oma lämpökerros toimii paikallisista kirjauksista.

Lähteet: [Open-Meteo](https://open-meteo.com/en/docs), [Marine](https://open-meteo.com/en/docs/marine-weather-api), [SunCalc](https://github.com/mourner/suncalc), [PostGIS/Supabase](https://supabase.com/docs/guides/database/extensions/postgis), [Realtime](https://supabase.com/docs/guides/realtime/postgres-changes).
