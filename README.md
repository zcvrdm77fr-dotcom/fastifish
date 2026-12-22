# FastFishing

**Kalakeli, kalapaikkakartta, kalastusoppaat ja saalisyhteisö suomalaisille kalastajille.**

[🌐 Avaa FastFishing](https://fastfishin.com) · [📚 Kalastusoppaat](https://fastfishin.com/kalastusoppaat.html) · [🧪 Metodologia](https://fastfishin.com/metodologia.html)

![Quality](https://github.com/zcvrdm77fr-dotcom/fastifish/actions/workflows/quality.yml/badge.svg)

## Mikä FastFishing on?

FastFishing on harrastusprojekti, joka kokoaa ennen kalareissua tarvittavia työkaluja yhteen palveluun. Tavoitteena on auttaa käyttäjää löytämään nopeasti **milloin kannattaa lähteä, mistä kalaa kannattaa etsiä ja millä vieheellä kannattaa aloittaa**.

Palvelussa on tällä hetkellä mm.:

- 🎣 Kelimittari ja seitsemän vuorokauden kalakeliennuste
- 🗺️ kalapaikkakartta, syvyysrakenteita ja kalastuksen kannalta kiinnostavia paikkoja
- 🐟 Saalisvirta käyttäjien saaliskuville, kommenteille ja tykkäyksille
- 👤 kalastajaprofiilit ja viikoittaiset saalistrendit
- 📚 omat oppaat hauelle, ahvenelle, kuhalle, jigikalastukseen, vetouisteluun ja vieheen valintaan
- 🌦️ Open-Meteo-pohjainen säädata ja avoimesti dokumentoitu kalakelimalli

> Kalakelipiste on heuristinen vertailuarvo, ei saalistodennäköisyys tai saalistakuu. Mallin laskenta ja rajoitukset on kuvattu [metodologiasivulla](https://fastfishin.com/metodologia.html).

## Kalakisa
Avaa [Kalakisa](https://fastfishin.com/kisa/) Saaliit-tunnuksella. Luo kisa, valitse laji, mittari ja kesto ja jaa kutsu omalle porukalle. Vain jäsenet näkevät tulokset. Kisa alkaa heti tai valittuna ajankohtana. Kenttä `created` kertoo kisajakson alun. Enintään 40 osallistujaa ja 50 kirjausta osallistujaa kohden. Oma paras ratkaisee, tasatuloksilla sijoitus jaetaan.

Käsin kirjatut mitat ovat ilmoittajan vastuulla. Saalisvirrasta voi tuoda vain oman, kisan aikana julkaistun, mitatun saaliin. Kutsu on linkin fragmentissa. Vaihtamalla linkin järjestäjä voi estää vanhalla kutsulla liittymisen. Migraatio 7 lisää kolme kisataulua. Migraatio 8 lisää erillisen taulun kisakuville. Vapaaehtoinen kuva (enintään 8 Mt) tarkistetaan, käännetään oikein ja tallennetaan ilman EXIF-tietoja enintään 200 KiB:n JPEG-kuvana. Kuvaa saa pyytää vain jäsenen istunnolla, ja se poistuu saaliin mukana. Julkinen /kisa/ käyttää sivuston AdSense-koodia. Kutsut ja kisan yksityiset tiedot avautuvat /kisa/omat.html-sivulla ilman mainoskoodia. Käyttöönotossa päivitä API ennen kisalinkin jakamista.

## Saaliskuvien säilytys

Migraatio 9 laskee myös vanhojen Saalisvirran ja kalakisan kuvien poistoajan alkuperäisestä lähetysajasta (7 × 24 h). Aikaraja koskee myös kuvalinkkejä. Palvelin tarkistaa vanhentuneet kuvat käynnistyksessä ja minuutin välein. Se piilottaa julkaisun, jonottaa tiedoston poistettavaksi pysyvään poistojonoon ja poistaa vanhentuneen yksityisen kuvan kisataulusta. Kisan mitat ja sijoitukset säilyvät.

Ylläpitäjä voi valita Saalisvirrassa tai kisan avatussa kuvassa **Kiinnitä**. Saalisvirrasta tuotua kuvaa hallitaan alkuperäisessä julkaisussa. Yksityistä kuvaa hallitaan vain kisan jäsenenä. **Vapauta** palauttaa alkuperäisen määräajan ennen viikon täyttymistä. Sen jälkeen kiinnitetty kuva poistetaan erikseen. Kiinnitetty kisakuva on vapautettava tai poistettava ennen siihen liittyvän kirjauksen, jäsenyyden tai kisan poistamista.

## Demo

Tuotantoversio: **https://fastfishin.com**

API:n health check: **https://api.fastfishin.com/api/health**

## Tekninen rakenne

FastFishing on tarkoituksella melko kevyt kokonaisuus:

- frontend: HTML, CSS ja JavaScript
- kartta- ja kalastuslogiikka: selaimessa ajettavat JavaScript-moduulit
- backend: Node.js + Express
- tietokanta: SQLite / `better-sqlite3`
- kuvat: palvelimen uploads-hakemisto, kuvien käsittely `sharp`illa
- moderointi: paikallinen kalantunnistus (TinyCLIP) ja sopimattomien kuvien suodatus (NSFWJS)
- sää: Open-Meteo
- merialueiden syvyysrakenteet: Traficomin avoin WFS-data
- staattinen frontend: GitHub Pages
- API: erillinen Node-palvelu osoitteessa `api.fastfishin.com`

## Paikallinen kehitys

### Vaatimukset

- Node.js 22 suositeltu
- npm
- Git

### 1. Kloonaa repo

```bash
git clone https://github.com/zcvrdm77fr-dotcom/fastifish.git
cd fastifish
```

### 2. Asenna riippuvuudet

Lukitun dependency-version mukaan:

```bash
npm ci
npm run model:prepare
```

Jälkimmäinen komento hakee kalantunnistusmallin ennen ensimmäistä kuvalähetystä. Aja se uudestaan, jos asennat riippuvuudet puhtaasti. Docker tekee tämän automaattisesti.

Jos olet muuttamassa riippuvuuksia, käytä normaalisti:

```bash
npm install
```

### 3. Ympäristömuuttujat

Paikallinen perusajo toimii ilman pakollisia ympäristömuuttujia. Halutessasi kopioi mallipohja:

```bash
cp .env.example .env
```

Tärkeimmät tuotantoasetukset ovat:

```env
DATA_DIR=/var/data
ALLOWED_ORIGINS=https://fastfishin.com,https://www.fastfishin.com
CROSS_SITE_COOKIES=1
NODE_ENV=production
ADMIN_USERNAMES=oma-kayttajanimi
```

Katso tarkemmat deploy-ohjeet tiedostosta [`docs/DEPLOY.md`](docs/DEPLOY.md).

### 4. Käynnistä

```bash
npm start
```

Palvelin käynnistyy oletuksena osoitteeseen:

```text
http://localhost:3000
```

API health check:

```text
http://localhost:3000/api/health
```

## Testit ja tarkistukset

Aja kaikki tärkeimmät tarkistukset:

```bash
npm run check
```

Erikseen:

```bash
npm test       # Node-testit
npm run build  # JS-syntaksi + sivuston SEO/linkki/sitemap-validointi
npm run lint   # JS-syntaksi ja ESLint
```

GitHub Actionsin **Quality**-workflow ajaa testit ja buildin pull requesteille sekä `main`-branchin muutoksille.

## Projektin tärkeimmät tiedostot

GitHub Pages julkaisee selaimessa käytettävät tiedostot projektin juuresta. Railway käynnistää palvelimen tiedostosta `server.js`. Palvelimen moduulit ovat kansiossa `backend/`, jonka `_config.yml` rajaa pois Pages-julkaisusta.

| Tiedosto | Tarkoitus |
| --- | --- |
| `index.html` | Pääsivu ja vanhempi frontend-rakenne |
| `web/ui/navigation.js` | Selkeämpi navigaatio ja UI-parannuksia |
| `web/feed/profiles.js` | Kalastajaprofiilit ja viikoittaiset saalistrendit |
| `web/forecast/forecast.js` | Aikavyöhykkeet, säädatan validointi, välimuisti ja uusimman paikkavalinnan hallinta |
| `web/forecast/fishing-advice.js` | Testattava lajikohtainen suosituslogiikka |
| `web/forecast/score-calibration.js` | Käyttäjälle näytettävän kalakelipisteen kalibrointi |
| `web/map/depth-structures.js` | Syvyysdatan käsittely ja kalastusrakenteiden tunnistus |
| `server.js` | Express-palvelin ja API-reititys |
| `backend/auth.js` | Kirjautuminen, sessiot ja rate limiting |
| `backend/posts.js` | Saalisvirran julkaisut, kuvat, tykkäykset ja kommentit |
| `backend/profiles.js` | Julkiset kalastajaprofiilit |
| `backend/insights.js` | Saalisvirran viikoittaiset aggregaatit |
| `backend/security.js` | Security headers ja rate limiter |
| `scripts/validate-site.mjs` | Sisältö-, SEO-, linkki- ja sitemap-tarkistukset |
| `tests/` | Node-testit |

## Tietosuoja ja sisältö

FastFishingin käyttäjien tarkkoja kalapaikkoja ei julkaista automaattisesti aggregaateissa. Ladattujen kuvien EXIF-GPS-metatiedot poistetaan kuvankäsittelyssä.

- [Tietosuojaseloste](https://fastfishin.com/tietosuoja.html)
- [Lähteet ja toimitusperiaatteet](https://fastfishin.com/toimitusperiaatteet.html)
- [Tietoa projektista](https://fastfishin.com/tietoa-meista.html)

## Tunnetut kehityskohteet

Avoimet tekniset ja tuoteasiat pidetään GitHub Issues -osiossa. Esimerkiksi Traficomin WFS-syvyysdatan virhetilanteiden diagnostiikka on kirjattu omaksi issuekseen, jotta rajapintariippuvuus ei jää hiljaiseksi tekniseksi velaksi.

## Commit- ja PR-käytäntö

Pidä commitin ensimmäinen rivi lyhyenä ja toiminnallisena:

```text
Fix Traficom WFS fallback
```

Jos muutos tarvitsee lisäselityksen, jätä tyhjä rivi ja kirjoita pidempi kuvaus sen alle. Tarkemmat ohjeet ovat tiedostossa [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md).

## Versiointi

FastFishing käyttää semanttista versiointia (`MAJOR.MINOR.PATCH`). Ensimmäinen koottu julkaisu on `v1.0.0`. Isommat käyttäjälle näkyvät ominaisuudet nostavat minor-version ja yhteensopimattomat muutokset major-version.

## Lisenssi

Repositoriossa ei tällä hetkellä ole erillistä avoimen lähdekoodin lisenssiä. Kaikki oikeudet säilyvät tekijällä, kunnes lisenssi lisätään erikseen.
