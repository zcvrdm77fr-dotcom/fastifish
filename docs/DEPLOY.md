# FastFishingin julkaisu

## Julkinen sivusto

GitHub Pages palvelee verkkotunnusta fastfishin.com. Pidä HTML-osoitteet, `CNAME`, robots.txt, ads.txt, sivukartta ja palvelutyöntekijä juuressa. `_config.yml` rajaa palvelin- ja kehitystiedostot pois. Päivitä selaimen resurssit myös tiedostoon `backend/public-assets.js`. Muuttuneet offline-tiedostot tarvitsevat uuden välimuistiversion tiedostossa `sw.js`.

Saalisvirta avautuu reitillä `/#saaliit`. Erillinen `/saaliit/` tarkistaa kirjautumisen evästeellä ennen paluuta. Kutsut ovat URL-fragmentteja. AdSense ladataan vain pitkissä kalastusoppaissa. Poista automaattiset mainokset koko sivustolta AdSensessa (Mainokset → Sivuston mukaan → fastfishin.com → kynä → Automaattiset mainokset pois → Käytä sivustolla). Tarkista myös GTM. Pidä manuaalinen oppaiden yksikkö 2995074124 ja ETA-viesti käytössä. Testaa suostumuksen peruuttaminen oppaan kautta. Pidä Google CMP:n valinnat erillään sijaintiluvasta. Testaa paikat komennolla `npm run test:e2e -- placements`. Simuloitu mainos ei todista tuotannon täyttöastetta.

## Railway

Palvelun `saaliit` lähde on main. Tarkasta muutokset komennolla `railway config plan` ennen infrastruktuurin päivitystä. Tarkista erityisesti olemassa oleva levy ja liitospolku `/data`. Käynnistys keskeytyy, jos Railwayn liitos ei vastaa DATA_DIR-asetusta. Älä korvaa tietokantaa tyhjällä levyllä.

1. Varmista tietokanta ja kuvat ennen skeemamuutoksia. Tarkista palautus erillisessä hakemistossa.
2. Tarkista README:n asetukset. Pidä selaimen API-kohde, palvelimen sallimat alkuperät ja CSP samassa versiossa.
3. Tarkista API ennen siitä riippuvia selainmuutoksia. [Terveystarkistuksessa](https://saaliit-production.up.railway.app/api/health) odotetaan arvoja `ok`, `postMetadata` ja `cookieOnlySessions` tosina sekä skeemaversiota vähintään 9.
4. Tarkista kirjautuminen, saalisvirta, kisan jäsenyys ja kuvan näkyvyys testiympäristössä. Palaa häiriössä edelliseen skeeman kanssa yhteensopivaan versioon.

Oman palvelimen eväste on SameSite=Lax. Sallitulta ulkoiselta HTTPS-sivulta käytetään Secure-, HttpOnly- ja Partitioned-evästettä. Selain voi estää tallennuksen. FastFishing tarkistaa sen erillisellä istuntopyynnöllä.

## Sää ja kartta

Aseta ulkomaan ennusteille kaupallisen Open-Meteo-tilin `OPEN_METEO_API_KEY` Railwayn `saaliit`-palvelun salaisuuksiin. Julkaise palvelin ennen käyttöliittymää. Puuttuva avain palauttaa `/api/weather`-hausta HTTP 503. Suomen alueella käytetään FMI:n avointa dataa. Lisätiedot ovat [karttalähteissä](../KARTTALAHTEET.md).

## Kuvat ja tiedot

Sharp poistaa kuvan metatiedot. TinyCLIP ja NSFWJS käsittelevät kuvat paikallisesti. Epäselvä sisältö voi palauttaa 400:n, mallipalvelun häiriö 503:n. Docker rakentaa mallivälimuistin lukitusta lähteestä.

Kuva vanhenee seitsemässä vuorokaudessa, ellei ylläpitäjä kiinnitä sitä. Saalisvirran julkaisu piilotetaan ja tiedosto jonotetaan poistoon. Yksityisen kisakuvan poisto säilyttää mitat ja sijoitukset. Saalisvirrasta tuodun kuvan kiinnitystä hallitaan alkuperäisessä julkaisussa.

Paikalliset SQLite-kopiot ovat samalla levyllä kuin data. S3-varmistus koskee tietokantaa. Säilytä tarvittavat kuvat erikseen ja huomioi säilytysajat palautuksessa.
