# FastFishingin julkaisu

## Julkinen sivusto

GitHub Pages palvelee verkkotunnusta fastfishin.com. Pidä HTML-osoitteet, `CNAME`, robots.txt, ads.txt, sivukartta ja palvelutyöntekijä juuressa. `_config.yml` rajaa palvelin- ja kehitystiedostot pois. Päivitä selaimen resurssit myös tiedostoon `backend/public-assets.js`. Muuttuneet offline-tiedostot tarvitsevat uuden välimuistiversion tiedostossa `sw.js`.

Saalisvirta avautuu reitillä `/#saaliit`. Erillinen `/saaliit/` tarkistaa kirjautumisen evästeellä ennen paluuta. Kutsut ovat URL-fragmentteja. AdSense ladataan vain pitkissä kalastusoppaissa. Poista automaattiset mainokset koko sivustolta AdSensessa (Mainokset → Sivuston mukaan → fastfishin.com → kynä → Automaattiset mainokset pois → Käytä sivustolla). Tarkista myös GTM. Pidä manuaalinen oppaiden yksikkö 2995074124 ja ETA-viesti käytössä. Testaa suostumuksen peruuttaminen oppaan kautta. Pidä Google CMP:n valinnat erillään sijaintiluvasta. Testaa paikat komennolla `npm run test:e2e -- placements`. Simuloitu mainos ei todista tuotannon täyttöastetta.

## Oracle Cloud

[Jarijahdin päivitysohje](JARIJAHTI.md#olemassa-olevan-oracle-asennuksen-päivitys) koskee jo käytössä olevaa palvelinta. Kilpailuun ja kultakaupan tilitallennukseen tarvitaan versio 12 sekä `gameInventory: true`. Alla olevia siirtovaiheita ei tarvitse toistaa tavallisessa päivityksessä.

API:n osoite on `https://api.fastfishin.com`. Käytä tätä versiota vasta, kun olet varmistanut Oraclen konsolissa, että IP-osoite kuuluu omalle palvelimelle. DNS-tietue yksin ei riitä. GitHub Pages julkaisee edelleen sivuston. Palvelinvaihdon jälkeen käyttäjän täytyy kirjautua uudelleen, sillä eväste on sidottu vanhaan osoitteeseen.

1. Tarkista vanhat Oracle-levyt, palvelut ja varmistukset. Säilytä vanha data erillään. Käytä tyhjää kohdehakemistoa lähdekoodin ulkopuolella. Tallenna nykyinen `ADMIN_USERNAMES` ja mahdolliset muut tuotantoasetukset tiedostoon `/etc/fastfishing/api.env` vain ylläpitäjälle luettavaksi. Älä kopioi Railwayn omia muuttujia.
2. Rakenna API etukäteen. Aseta `FF_DATA_DIR` osoittamaan palautushakemiston absoluuttiseen polkuun. Käytä komentoa `docker compose -f docs/oci/compose.yaml build api`. Varmista, että vain Caddy ottaa vastaan julkisia HTTP- ja HTTPS-pyyntöjä. Express luottaa yhteen välityspalvelimeen.
3. Harjoittele palautus ensin erillisellä kopiolla. Estä vanhan palvelun kirjoitukset ennen lopullista siirtoa, odota keskeneräiset pyynnöt ja pidä lähde suljettuna kirjoituksilta. Käytä SQLite-varmistusrajapintaa ja kopioi myös koko uploads-hakemisto. Älä käytä käynnissä olevan palvelun irrallista tietokantatiedostoa. Vertaa lähteen ja kopion rivimääriä. Pidä alkuperäinen levy tallessa.
4. Muodosta lähdekopiosta tarkisteet komennolla `python3 docs/oci/verify-copy.py record KOPIO MANIFESTI`. KOPIO sisältää tiedoston `fastfishing.db` ja hakemiston `uploads/`. Siirrä kopio ja erillinen manifesti suojatulla yhteydellä. Tarkista ennen käynnistystä komennolla `python3 docs/oci/verify-copy.py check "$FF_DATA_DIR" MANIFESTI`. Ohjelma tarkistaa SQLite-tietokannan eheyden, version, viitteet ja molempien kuvatyyppien siirtymisen.
5. Käynnistä `docker compose -f docs/oci/compose.yaml up -d --wait api`. Tarkista testiympäristössä kirjautuminen, saalisvirta, yksityinen kisa ja kuvat. Kun DNS osoittaa vahvistetulle palvelimelle ja portit 80 ja 443 ovat vapaat, käynnistä `docker compose -f docs/oci/compose.yaml --profile https up -d --wait`. Oletustilassa vain `/api/health` on avoin. Tarkista HTTPS ja terveystiedot.
6. Varmista vielä, ettei Railwayn vanha osoite hyväksy kirjoituksia edes uuden main-julkaisun jälkeen. Aseta `FF_ACCESS=live` käyttöönottoympäristöön ja aja sama Compose-komento uudelleen. Tarkista palvelu ja julkaise vasta sitten selainmuutos. Seuraa virheitä, kuvia ja varmistuksia. Varmista tietokanta ja kuvat myös palvelimen ulkopuolelle.
7. Jos uusi palvelu ei ole vastaanottanut muutoksia, palauta vanha selainversio ja käynnistä vanha palvelu alkuperäisellä levyllä. Jos tietoja on jo kirjoitettu Oracleen, sulje ensin kirjoitukset ja siirrä päivitetty tietokanta ja kuvat takaisin eheystarkistuksineen. Vain yksi palvelin saa hyväksyä muutoksia kerrallaan.

## Railway siirron lähtöpalvelimena

Palvelun `saaliit` lähde on main. Tarkasta muutokset komennolla `railway config plan` ennen infrastruktuurin päivitystä. Tarkista erityisesti olemassa oleva levy ja liitospolku `/data`. Käynnistys keskeytyy, jos Railwayn liitos ei vastaa DATA_DIR-asetusta. Älä korvaa tietokantaa tyhjällä levyllä.

1. Varmista tietokanta ja kuvat ennen skeemamuutoksia. Tarkista palautus erillisessä hakemistossa.
2. Tarkista README:n asetukset. Pidä selaimen API-kohde, palvelimen sallimat alkuperät ja CSP samassa versiossa.
3. Tarkista API ennen siitä riippuvia selainmuutoksia. [Terveystarkistuksessa](https://api.fastfishin.com/api/health) Jarijahdin julkaisu edellyttää vähintään versiota 12. Aja `node scripts/check-jarijahti.mjs https://api.fastfishin.com`. Se tarkistaa myös pelin ja varusteiden tuen, varmistuksen virhelipun sekä kirjautumattoman pelipyynnön 401-vastauksen.
4. Tarkista kirjautuminen, saalisvirta, kisan jäsenyys ja kuvan näkyvyys testiympäristössä. Palaa häiriössä edelliseen skeeman kanssa yhteensopivaan versioon.

Oman palvelimen eväste on SameSite=Lax. Sallitulta ulkoiselta HTTPS-sivulta käytetään Secure-, HttpOnly- ja Partitioned-evästettä. Selain voi estää tallennuksen. FastFishing tarkistaa sen erillisellä istuntopyynnöllä.

## Sää ja kartta

Aseta ulkomaan ennusteille kaupallisen Open-Meteo-tilin `OPEN_METEO_API_KEY` API-palvelimen ympäristöön. Julkaise palvelin ennen käyttöliittymää. Puuttuva avain palauttaa `/api/weather`-hausta HTTP 503. Suomen alueella käytetään FMI:n avointa dataa. Lisätiedot ovat [karttalähteissä](../KARTTALAHTEET.md).

## Kuvat ja tiedot

Sharp poistaa kuvan metatiedot. TinyCLIP ja NSFWJS käsittelevät kuvat paikallisesti. Epäselvä sisältö voi palauttaa 400:n, mallipalvelun häiriö 503:n. Docker rakentaa mallivälimuistin lukitusta lähteestä.

Kuva vanhenee seitsemässä vuorokaudessa, ellei ylläpitäjä kiinnitä sitä. Saalisvirran julkaisu piilotetaan ja tiedosto jonotetaan poistoon. Yksityisen kisakuvan poisto säilyttää mitat ja sijoitukset. Saalisvirrasta tuodun kuvan kiinnitystä hallitaan alkuperäisessä julkaisussa.

Paikalliset SQLite-kopiot ovat samalla levyllä kuin data. S3-varmistus koskee tietokantaa. Säilytä tarvittavat kuvat erikseen ja huomioi säilytysajat palautuksessa.
