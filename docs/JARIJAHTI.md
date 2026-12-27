# Jarijahti

## Toiminta eri palvelinversioilla

GitHub Pages julkaisee käyttöliittymän ja Oracle Cloudissa ajettava Docker-kontti palvelee samaa tiliä kuin Saalisvirta. Pelkkä Pages-julkaisu tai vihreä yleinen terveystesti ei vahvista kilpailutilan käyttöönottoa.

| API | Mitä pelaaja voi tehdä |
| --- | --- |
| 9 | Kirjautua, rekisteröityä ja harjoitella. Tilin poisto ja salasanan palautus ohjataan ylläpitoon. |
| 10–11 | Harjoitella ja käyttää tilin itsepalvelua. Version 11 pelin käyttöoikeus tarkistetaan ennen harjoittelua. |
| 12 ja `gameInventory` | Kilpailla ja pitää edistyminen tilillä tai vaihtaa harjoitteluun. |

Harjoittelu on kirjautuneen pelaajan yksityinen pelimuoto. Ikävahvistus, viimeinen kierros, kalakirja ja tavarat tallentuvat selaimessa käyttäjäkohtaisesti. Sivustotietojen tyhjentäminen poistaa ne. Kirjautuminen tarkistetaan myös kierroksen alussa, sen aikana ja kaupassa. Kielletty pelitili, katkennut yhteys tai tuntematon palvelinversio ei avaa harjoittelua varatilana. Harjoituksen kultaa, tavaroita tai tuloksia ei siirretä kilpailuun. Päivityksen jälkeen aiempi harjoitus löytyy samasta selaimesta kohdasta **Harjoittele**.

## Kilpailun julkaisu

Pelin osoite on `/peli/`. Pelin viisi maisemaa, hahmot ja saaliit piirretään selaimen Canvas 2D -rajapinnalla. Näkymä ei lataa mainoksia, tagienhallintaa, etäfontteja tai ulkopuolisia kuvia. Pidä polku sekä tilisivut pois automaattisista mainoksista. Vain kirjautuneen pelaajan kierros voi tuottaa tuloksia. Palvelin on sama kuin Saalisvirrassa. Maksullisia palveluita tai uusia avaimia ei tarvita.

1. Tarkista [palvelimen julkaisuohje](DEPLOY.md) ja varmista oikea API-palvelin sekä datalevy. Tallenna palautuskelpoinen kopio SQLite-kannasta ja kuvista ennen ensimmäistä käynnistystä. Älä kopioi käytössä olevaa SQLite-tiedostoa irrallaan WAL-lokista. Kokeile päivitystä ensin erillisellä kopiolla.
2. Vahvista ylläpitotilin nimimerkki ja omistajuus ennen sen lisäämistä olemassa olevaan `ADMIN_USERNAMES`-asetukseen. Ylläpidon oikeudet sidotaan käynnistyshetkellä löydettyihin tileihin. Ylläpito kirjautuu omalla tilillään ja avaa Jarijahdin.
3. Päivitä Oracle-palvelimen API samasta versiohallinnan versiosta. Migraatio 10 lisää `account_recovery`-taulun, 11 lisää `game_player`-, `game_round`-, `game_best`- ja `game_report`-taulut ja 12 lisää `game_inventory`-taulun. Nykyiset tilirivit ja saaliit säilyvät. Tuotantoon käynnistettäessä käytä nykyistä vahvistettua levyä ja asetusta `REQUIRE_EXISTING_DB=1`. Tarkista [terveysvastaus](https://api.fastfishin.com/api/health). Odotetut kentät ovat `ok`, `database`, `game` ja `gameInventory` tosina sekä `schemaVersion` vähintään 12. Tarkista lisäksi, että `GET /api/game/me` vastaa ilman istuntoa tilalla 401, ja kokeile kirjautuneen testaajan kierros.
4. Avaa julkaistu peli ja tarkista **Kilpailu** sekä myynti ja sijoitus tililtä. Harjoittelu toimii myös ennen kilpailupalvelimen päivitystä. Tarkista tietosuojaselosteen yhteystiedot, käsittelyperusteet, ikärajan soveltuvuus, varmuuskopioiden todelliset säilytysajat ja poistojen huomiointi kopioita palautettaessa. Varmista yhteinen eväste varsinaisella verkkotunnuksella, erityisesti Safarissa.
5. Jos julkaisu pitää keskeyttää, sulje ensin pääsy uuteen peliin ja palauta yhteensopiva käyttöliittymä. Säilytä tietokanta ja uudet taulut. Vanhan kopion palautus hävittäisi sen jälkeen tulleet julkaisut ja tilimuutokset. Älä käynnistä vanhaa palvelinta rinnakkaisena kirjoittajana.

### Olemassa olevan Oracle-asennuksen päivitys

Aja seuraavat komennot palvelimen puhtaassa FastFishing-työkopiossa varmistuksen jälkeen. Tarkista ensin, että käytössä on main-haara ja että nykyinen `FF_DATA_DIR` vastaa käynnissä olevan api-kontin /data-liitosta. Säilytä nykyinen ympäristötiedosto. Komennot päivittävät vain api-palvelun.

```sh
git pull --ff-only origin main
docker compose -f docs/oci/compose.yaml up -d --build --wait --no-deps api
curl -fsS https://api.fastfishin.com/api/health
curl -sS -o /dev/null -w '%{http_code}\n' https://api.fastfishin.com/api/game/me
```

## Tilit ja valvonta

Pelin ikärajaksi on valittu 13 vuotta. Liittyminen vaatii pelaajan oman vahvistuksen käyttöliittymässä ja kilpailutilassa myös palvelimella. Syntymäaikaa ei tallenneta. Vahvistus ei todenna ikää. Alle 13-vuotiaille ei ole huoltajan lupapolkua. Ennen kohderyhmän laajentamista arvioi käsittelyperusteet ja toteuta tarvittaessa erillinen huoltajan luvan varmennus. Katso [tietosuojalain 5 §](https://www.finlex.fi/fi/lainsaadanto/2018/1050) ja [tietosuoja-asetuksen 6 ja 8 artikla](https://eur-lex.europa.eu/legal-content/FI/TXT/?uri=CELEX%3A32016R0679).

API-versiosta 10 alkaen pelaaja saa rekisteröityessään kertakäyttöisen palautuskoodin. Vanhan tilin käyttäjä luo koodin ennen salasanan unohtumista kohdasta **Oma tili → Luo uusi palautuskoodi**. Säilytä koodi erillään salasanasta. Palautuksessa vaihdetaan salasana ja koodi sekä poistetaan vanhat istunnot. Unohtunutta salasanaa ei voi itse palauttaa ilman koodia. Älä hyväksy pelkkää nimimerkkiä omistajuuden osoitukseksi.

**Oma tili → Poista tilini** poistaa koko palvelun tilin. Järjestäjän on käsiteltävä omat kisansa ennen poistoa, koska tapahtuman poistaminen vaikuttaa muihin osallistujiin. Kuvien poistot jonotetaan levylle ja yritetään heti. Huomioi eri palveluntarjoajien varmuuskopiot ja niiden poistokäytännöt.

**Tulokset → Ilmoita** lähettää nimimerkin tarkistettavaksi. Valitse ylläpitotilillä **Nimimerkki-ilmoitukset**. Hylkäys kuittaa ilmoituksen. Poisto tyhjentää kyseisen pelaajan listatulokset ja kierroksen sekä estää uuden pelaamisen. Se ei poista Saalisvirran tiliä tai toisen käyttäjän julkaisuja. Tarkistuta myös virheelliset estot ylläpidolla. Ilmoitukset poistetaan käsittelyn yhteydessä tai tuntisiivouksessa 30 päivän jälkeen.

## Kalapaikat ja varusteet

| Paikka | Avaushinta kultana | Väline | Kohdekala |
| --- | ---: | --- | --- |
| Mökkilaituri | 0 | Mato-onki | Ahven |
| Huurtunut lahti | 70 | Pystypilkki | Siika |
| Taimenkoski | 180 | Lippa | Taimen |
| Revontuliavanto | 360 | Tasapainopilkki | Rautu |
| Haukispotti | 850 | Vene ja Minnow Spoon | Suurhauki |

Avaus sisältää välineen. Paluu on ilmainen. Paikan ensimmäinen kohdekala antaa 20 kultaa ja päivän haaste 25. **Sumppu** myy lajin tai kaikki kalat. Arvo kasvaa lajin, painon, heittotarkkuuden, nopean vastaiskun ja kombon mukaan. Kalakirja säilyy myynnissä. **Satamaan** katkaisee kierroksen ja säilyttää nostetut kalat.

**Hahmo** muuttaa kalastajaa, hiuksia, ihonväriä, päähinettä ja takkia. Ulkonäkö ei vaikuta tulokseen. **Kauppa** tarjoaa vapoja, keloja ja siimoja. Vapa laajentaa vihreää aluetta, kela nopeuttaa väsytystä ja siima sallii pidemmän virheen. Hinnat, saalisjakaumat ja varusteet ovat tiedostossa `peli/catalog.js`. Myynti ja ostot lasketaan tiedostossa `peli/economy.js`. Kilpailussa palvelin lukee saldon kannasta ja hyväksyy ostoksen vain oikealla tavaraluettelon versionumerolla. Pelikultaa ei voi ostaa rahalla tai vaihtaa rahaksi.

## Kierros ja listat

Yksi 75 sekunnin kierros kerrallaan tiliä kohden. Käynnissä oleva kierros jatkuu sivun lataamisen jälkeen ja kello käy myös valikossa. Pelitilanne vaatii verkkoyhteyden. Käyttäjä kilpailee muiden parhaita tuloksia vastaan, eivätkä pelaajat tarvitse yhtäaikaista yhteyttä. Palvelin ratkaisee nostot omasta kellostaan ja komennon saapumisajasta. Hidas yhteys voi siksi vaikuttaa vastaiskuun.

- `backend/game-engine.js` toimittaa kilpailukierroksen satunnaisluvut ja tunnisteet. `peli/engine.js` sisältää lajien arvonnan, tilasiirtymät, kombot, pisteet ja kalenterin. Keskelle osumisesta saa 5 kultaa lisäarvoa ja vapaaehtoinen houkuttelu nopeuttaa tärppiä. `peli/physics.js` sisältää siiman laskennan. Selain ennakoi mittaria viimeisimmästä vahvistetusta tilasta.
- `backend/game.js` tarkistaa istunnon, vaiheen, kierrostunnuksen ja komentojen järjestyksen. Pelaajalla on enintään 125 pelipyyntöä minuutissa ja samalla verkko-osoitteella 420. Ilmoituksia voi tehdä kuusi tunnissa. Tarkistus ei estä kaikkea automatisoitua pelaamista.
- Päivä ja maanantaina alkava viikko määräytyvät kierroksen aloitushetkestä Suomen aikaa. Paras pistemäärä ja suurin paino päivitetään erikseen jokaisen onnistuneen kalan jälkeen. Tasatulokset jakavat sijoituksen. Romu päätyy omaan kirjaan ilman pisteitä. Päivän haaste päivittyy nostohetken mukaan.
- `peli/scene.js`, `peli/waters.js` ja `peli/art.js` piirtävät maiseman, hahmot ja saaliit. Tausta piirretään uudelleen vain koon tai kalapaikan muuttuessa. Kuvat eivät käytä henkilömalleja. Otsikot ja leipäteksti käyttävät mukana toimitettuja Lilita One- ja Nunito Sans -fontteja. Lisenssit ovat `peli/`-hakemistossa.

## Omat äänet

Pelin oma neljän tahdin humppa soitetaan Web Audiolla. Odotuksessa tempo on 124 bpm, väsytyksessä 130–177 bpm. Fanfaarilla on oma sävelkulku. Tehosteissa yhdistyvät syntetisaattori ja peliä varten luodut ääninäytteet `tehosteet.mp3` ja `hurraus.mp3`. Ääniasetukset säilyvät selaimessa.

Lisää itse äänittämäsi tiedostot hakemistoon `peli/aanet/`. Aseta tiedostonimi vastaavan `null`-arvon tilalle tiedoston `peli/audio.js` alussa, esimerkiksi `savo: 'savo.mp3'`. Älä lisää tyhjiä äänitiedostoja. Polut on sallittu myös paikallisessa palvelimessa. Laulunsanoja ei näytetä ruudulla. Lyhyet huudahdukset liittyvät pelitapahtumiin.

| Tiedosto | Repliikki |
| --- | --- |
| `savo.mp3` | Voe tokkiinsa, nyt nyk! |
| `pohjanmaa.mp3` | Nyt on komia vonkale! |
| `turku.mp3` | Kui iso kala tää o! |
| `stadi.mp3` | Hei, toihan on jäätävä mötikkä! |
| `jari.mp3` | Jari, sinut pittää ny tappaa! |
| `koukku.mp3` | Jari, Jari, tartu jo koukkuun! |

Tee vapaaehtoinen laulukoukku 130 bpm:n tahtiin ilman alkutaukoa. Sanat alkavat kahdeksasosilla 1, 4, 9, 11 ja 13. Pidä otos kahden tahdin mittaisena. Instrumentaali toimii itsenäisesti.

## Paikallinen tarkistus

Käytä Node 22:ta tai uudempaa. Aja `npm ci` sekä `npm ci --prefix .railway` ja käynnistä `DATA_DIR="$(mktemp -d)" SERVE_FRONTEND=1 npm start`. Avaa `http://127.0.0.1:3000/peli/`. Testaa erillisillä tileillä.

- `npm run check` sisältää pelin sääntöjen, 60 Hz:n liikeratojen, tili- ja rajapintatestien sekä vanhan tietokannan päivityksen tarkistukset.
- `npx playwright test e2e/jarijahti.spec.js e2e/hosted-feed.spec.js e2e/feed-domain.spec.mjs e2e/placements.spec.js` tarkistaa muun muassa äänettömän käytön, mobiilikoot, paluun kesken kierroksen, yhteisen tilin ja mainosrajauksen.
- Ennen julkaisua kokeile oikealla iPhonella, iPadilla ja Android-puhelimella myös äänen käynnistyminen, lukitus ja paluu, vaaka-asento, huono verkko sekä pitkä kosketus. Selainemulointi ei varmista käyttöjärjestelmän äänireititystä tai vanhan laitteen nopeutta.
