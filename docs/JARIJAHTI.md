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

Päivitys edellyttää omistajan hyväksyntää ja lyhyttä huoltokatkoa. Varmista Oracle-konsolista palvelin, käytössä oleva Compose-projekti ja asetustiedosto. Tarkista GitHubin Quality-ajo mukaan lukien Docker ja lukitse julkaisu testattuun commit-tunnisteeseen. Pidä sama työkopio, Compose-projektin nimi, ympäristö ja levy koko työn ajan. Älä tulosta ympäristötiedostoa.

1. Varmista ennen katkosta, että `FF_DATA_DIR` on nykyisen api-kontin ainoa /data-liitos ja että kuvat ovat sen uploads-alihakemistossa. Estä rinnakkaiset julkaisut ja varmista tila varmistukselle ja harjoituskopiolle. Valitse tyhjä, suojattu `SAFE`-hakemisto toiselta levyltä lähdekoodin ja datan ulkopuolelta. Aja komennot Bashissa riittävin oikeuksin. Keskeytä jokaisesta virheestä.

```bash
set -euo pipefail
umask 077
: "${SAFE:?}" "${FF_DATA_DIR:?}" "${APPROVED_SHA:?}"
export FF_DATA_DIR
test "$(git rev-parse HEAD)" = "$APPROVED_SHA"
test -z "$(git status --porcelain)"
compose=(docker compose -f docs/oci/compose.yaml)
current=$("${compose[@]}" ps -q api)
test -n "$current"
mount=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' "$current")
test -n "$mount" && test -d "$mount" || exit 1
test "$(realpath "$FF_DATA_DIR")" = "$(realpath "$mount")"
test -s "$FF_DATA_DIR/fastfishing.db"
test -d "$FF_DATA_DIR/uploads"
test -d "$SAFE"
test -z "$(ls -A "$SAFE")"
docker inspect -f '{{.Image}}' "$current" > "$SAFE/previous-image"
docker image tag "$(cat "$SAFE/previous-image")" "fastfishing-rollback:$APPROVED_SHA"
"${compose[@]}" build api
image=$(docker image inspect -f '{{.Id}}' "$("${compose[@]}" config --images api)")
```

2. Sulje liikenne välityspalvelimella, varmista esto ulkoa ja odota keskeneräiset kirjoitukset loppuun. Pysäytä vain api. Varmista, ettei muita kirjoittajia ole. Tee SQLite-varmistus ja kuvakopio ennen migraatiota. Säilytä myös nykyinen ympäristötiedosto ja edellinen palvelinversio suojattuna.

```bash
"${compose[@]}" stop api
test "$(docker inspect -f '{{.State.Running}}' "$current")" = false
verify=(python3 docs/oci/verify-copy.py)
"${verify[@]}" snapshot "$FF_DATA_DIR" "$SAFE/original"
"${verify[@]}" record "$SAFE/original" "$SAFE/manifest.json"
cp -a "$SAFE/original" "$SAFE/trial"
"${verify[@]}" check "$SAFE/trial" "$SAFE/manifest.json"
```

3. Aja vain tietokantamoduuli verkkoyhteydettömässä kontissa. HTTP-palvelimen käynnistys voisi jo suorittaa ajastettuja poistoja. Käytä ensin harjoituskopiota. Vertailu tarkistaa vanhat rivit, kilpailukuvien sisällön, tiedostotiivisteet, eheydet ja viitteet. Tarkista, että palautetun kopion tilit ja saaliit vastaavat lähteen odotettuja määriä. Älä lähetä kopioita tai tunnuksia GitHubiin.

```bash
migrate_copy() {
  docker run --rm --network none --mount "type=bind,src=$1,dst=/data" \
    -e DATA_DIR=/data -e UPLOADS_DIR=/data/uploads -e REQUIRE_EXISTING_DB=1 \
    "$image" node backend/db.js
}
migrate_copy "$SAFE/trial"
"${verify[@]}" upgrade "$SAFE/original" "$SAFE/trial"
"${verify[@]}" check "$SAFE/original" "$SAFE/manifest.json"
```

4. Vasta hyväksytyn harjoituksen jälkeen, kirjoitusten ollessa edelleen estettyinä, päivitä vahvistettu levy. Jos WAL ei ole tyhjä tarkistuksen hetkellä, pysähdy ja selvitä syy. Älä poista lokia. Tarkista sama kuva ennen käynnistystä ja sen jälkeen.

```bash
migrate_copy "$FF_DATA_DIR"
"${verify[@]}" upgrade "$SAFE/original" "$FF_DATA_DIR"
test "$(docker image inspect -f '{{.Id}}' "$("${compose[@]}" config --images api)")" = "$image"
"${compose[@]}" up -d --no-build --wait --no-deps api
test "$(docker inspect -f '{{.Image}}' "$("${compose[@]}" ps -q api)")" = "$image"
"${compose[@]}" exec -T api node scripts/check-jarijahti.mjs http://127.0.0.1:3000
```

5. Tarkista rajatulla testaajapääsyllä kirjautuminen, saalisvirta, vanhat kuvat, yksityinen kisa ja Jarijahdin kierros, myynti ja sijoitus. Avaa liikenne ja aja `node scripts/check-jarijahti.mjs https://api.fastfishin.com` Node 22:lla. Varmista myös Production health -ajo ja seuraava ajastettu varmistus. Poista harjoituskopio sovitun säilytyskäytännön mukaan.

**Keskeytys.** Jos harjoitus epäonnistuu, alkuperäinen levy on koskematon. Käynnistä vanha pysäytetty kontti vain vahvistetulla alkuperäisellä levyllä. Jos tuotannon migraatio on alkanut, pidä liikenne suljettuna, pysäytä uusi palvelu ja säilytä nykyinen kanta, WAL ja kuvat. Varmista toteutunut versio. Käytä yhteensopivaa palvelinta. Varmistuksen voi palauttaa erilliselle levylle ja tarkistaa `check`-komennolla vain, jos varmistuksen jälkeen ei ole syntynyt säilytettäviä muutoksia. Uusien kirjoitusten jälkeen korjaa eteenpäin tai yhdistä muutokset hallitusti. Älä pudota tauluja tai korvaa nykyistä levyä vanhalla kopiolla.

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

**Suomi-meemit** vaihtaa lyhyitä kommentteja saaliin, karkuutuksen ja myynnin mukaan. Saman tilanteen tekstit kiertävät ennen toistoa. Ääniasetuksissa voi kokeilla kuutta paikallista tehostetta (`meemit.mp3`) tai poistaa meemit käytöstä. Mykistys ja tehostesäädin koskevat myös niitä. Kommentit eivät vaikuta saaliiseen, pisteisiin tai kultaan.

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
