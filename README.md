# FastFishing

[FastFishing](https://fastfishin.com) auttaa vertailemaan kalakeliä, etsimään kalapaikkoja ja kirjaamaan saaliita yksin tai porukalla.

- **Keli** yhdistää tuntiennusteet lajikohtaiseen pisteytykseen. [Laskentatapa](https://fastfishin.com/metodologia.html) kuvaa pisteiden rajoitukset.
- **Kartta** näyttää kalapaikkoja, syvyysrakenteita ja väyliä reissun suunnitteluun. Se ei sovellu navigointiin.
- **Pilkkitila** tallentaa reiät ja saaliit selaimeen. Jäätilanne ja pilkkikeli näytetään erikseen.
- **Saalisvirta ja Kalakisa** tukevat kuvia, kommentteja, profiileja ja kutsulla toimivia yksityiskisoja.
- **[Kalakaveri](https://fastfishin.com/#kalakaveri)** vastaa suomeksi kalastuskysymyksiin ja käyttää Keli-sivun valmista ennustetta. Selaimessa toimiva lähimmän naapurin luokitin vertaa kysymystä oppaan esimerkkeihin. Laji, ajankohta ja olosuhteet tarkentavat vastausta. Keskustelu säilyy vain avoimen sivun muistissa.
- [Oppaat](https://fastfishin.com/kalastusoppaat.html) ja [Viehelabra](https://fastfishin.com/viehelabra.html) auttavat valitsemaan tekniikan ja vieheen.

## Paikallinen käynnistys

Käytä Node.js 22:ta tai uudempaa, npm:ää ja Gitiä. SQLite-lisäosan kääntäminen voi vaatia Pythonin, maken ja C++-kääntäjän.

```sh
git clone https://github.com/zcvrdm77fr-dotcom/fastifish.git
cd fastifish
npm ci
npm ci --prefix .railway
npm run model:prepare
npm run dev
```

Avaa [paikallinen etusivu](http://localhost:3000/) tai [saman palvelimen Saaliit](http://localhost:3000/saaliit). Jälkimmäinen käyttää paikallista tietokantaa. Julkisen etusivun saalisvirta käyttää tiedoston `web/feed/feed-config.js` kohdetta. Testit käyttävät eristettyä tietokantaa tai simuloituja vastauksia.

Mallin valmistelu tarvitaan kuvien moderointiin puhtaan asennuksen jälkeen. Sovellus käynnistyy ilman ympäristötiedostoa. Muuta tarvittaessa paikallista kopiota tiedostosta `.env.example`.

## Rakenne

| Polku | Vastuu |
| --- | --- |
| `index.html`, muut HTML-sivut, `sw.js` | GitHub Pagesin suorat osoitteet ja offline-välimuisti |
| `web/main.js`, `web/ui/`, `web/shared/` | Selainkäynnistys, navigointi, teema ja verkkopyynnöt |
| `web/forecast/`, `web/places/`, `web/data/` | FMI, Open-Meteo, sijaintihaku ja sisältö |
| `web/map/`, `app.js`, `inland-depth/` | Leaflet, tarvittaessa ladattavat analyysit ja SYKEn syvyysaineisto |
| `web/ice/`, `web/lures/`, `web/feed/` | Pilkkipäiväkirja, vieheet ja saalisvirta |
| `web/chat/` | Kalakaverin kysymysluokitin, lajien ja ennusteiden käsittely, paikallinen kielimalli ja keskustelunäkymä |
| `saaliit/`, `kisa/` | Kirjautuminen sekä julkiset ja yksityiset kisanäkymät |
| `server.js`, `backend/` | Express 5, SQLite, evästeistunnot, kuvien käsittely, ajastimet |
| `scripts/`, `tests/`, `e2e/` | Aineistot, laaduntarkistukset, Node- ja Playwright-testit |
| `.railway/`, `Dockerfile` | Erillinen npm-projekti infrastruktuurille ja API-kontti |

## Komennot

| Komento | Mitä se tekee |
| --- | --- |
| `npm run dev` tai `npm start` | Käynnistää Expressin |
| `npm run model:prepare` | Tarkistaa TinyCLIPin tiivisteet ja muodostaa tekstivektorit |
| `npm run format` / `npm run format:check` | Muotoilee tai tarkistaa Prettierillä määritetyt tiedostot |
| `npm run lint` | Tarkistaa JavaScriptin syntaksin ja ESLint-säännöt |
| `npm run typecheck` | Tarkistaa Railwayn TypeScriptin ja tsconfigissa nimetyt JavaScript-moduulit tiukasti |
| `npm test` / `npm run test:api` | Ajaa kaikki Node-testit tai API-integraation |
| `npm run test:coverage` | Ajaa Node-testit kattavuusraportilla |
| `npm run test:e2e` | Testaa työpöytä- ja puhelinnäkymän Chromiumilla |
| `npm run build` | Validoi julkaistavat tiedostot, metatiedot, sisäiset linkit ja sivukartan |
| `npm run check` | Ajaa muotoilutarkistuksen, lintin, tyyppitarkistuksen, Node-testit ja buildin |
| `npm run security:audit` | Tarkistaa tuotantoriippuvuudet npm:n tietokannasta |

Asenna selaintesteihin Chromium ja WebKit komennolla `npx playwright install chromium webkit`. Voit määrittää Chromiumin sijainnin muuttujalla `CHROMIUM_PATH`. Selainkoodi toimii suoraan ES-moduuleina. Build ei muodosta erillistä JavaScript-pakettia.

## Asetukset

Kalakaveri toimii ilman API-avainta ja erillistä tekoälypalvelinta. Se etsii ensin vastauksen kalastusoppaasta. Tunnistetut ennusteet, säännöt ja turvallisuuskysymykset käsitellään erikseen. Lisää opasaiheita tiedostoon `web/chat/knowledge.js` ja lajivinkkejä tiedostoon `web/chat/species.js`. Testaa myös uusia sanamuotoja tiedostossa `tests/chat.test.mjs`.

**Kokeile tekoälyä** avaa mallin valinnan. [Qwen3 1.7B Q4_K_M](https://huggingface.co/unsloth/Qwen3-1.7B-GGUF) vie ohjelmistoineen noin 1,12 Gt ja [Gemma 4 E2B](https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF) noin 2,55 Gt. Myös selaimen oma malli on valittavissa, jos selain tukee sitä. Lataus vaatii hyväksynnän. [Wllama](https://github.com/ngxson/wllama) suorittaa ladattavan mallin selaimen taustasäikeessä. Vastauksen nopeus riippuu laitteen suorituskyvystä.

Kun malli on käytössä, se vastaa automaattisesti kysymyksiin, joihin opas ei löydä vastausta. Oppaan vinkin alle voi pyytää lisävinkin painikkeella **Kysy myös tekoälyltä**. Kalakaveri antaa mallille kysymyksen, enintään kaksi aiempaa kysymys–vastausparia ja mahdollisen oppaan vinkin. Tekoälyn vastaus näkyy oppaan vinkin alla omana viestinään. Tekoäly voi erehtyä. Jos mallin käynnistys tai vastaus epäonnistuu, opas jää käyttöön.

**Sulje tekoäly** vapauttaa mallin muistista. **Poista lataukset** poistaa Kalakaverin lataamat mallit ja ohjelmiston sivuston tallennustilasta. Selaimen omaa mallia hallitaan selaimen asetuksissa. **Uusi keskustelu** tyhjentää keskustelun ja sulkee mallin. Viestejä ei lähetetä ulkopuolisille eikä tallenneta pysyvästi.

Malliversion vaihtuessa päivitä kansio, latausosoite, tavumäärä ja tarkistussumma tiedostossa `web/chat/local.js`. Qwen käyttää julkaisijan koko tiedostolle antamaa SHA-256-tiivistettä, jonka [js-sha256](https://github.com/emn178/js-sha256/tree/v0.11.1) laskee paloittain. Gemma käyttää 32 MiB:n lohkoista laskettujen SHA-256-tiivisteiden yhteistä SHA-256-tiivistettä. Moottorin tiedostot tarkistetaan SHA-384:llä. Kalakaveri valitsee selaimen ominaisuuksien perusteella tavallisen tai yhteensopivan WebAssembly-version ja tallentaa sen mallin viereen. Jos selaimen yksityinen tiedostojärjestelmä ei ole käytettävissä, Kalakaveri tarjoaa mallia vain nykyiseen istuntoon. Silloin uudelleenavaus edellyttää uutta latausta.

Tavalliset selaintestit käyttävät testivastauksia. Voit halutessasi kokeilla oikeaa latausta ja vastausta komennolla `KALAKAVERI_LIVE=qwen npx playwright test e2e/kalakaveri-live.spec.js --project=desktop-chromium`. Vaihda projektiksi `--project=kalakaveri-webkit`, kun haluat testata iPhone-näkymää WebKitissä. Testi lataa noin 1,12 Gt tilapäiseen profiiliin. Valinta `KALAKAVERI_LIVE=gemma` testaa suuremman mallin (2,55 Gt).

| Muuttuja | Käyttö |
| --- | --- |
| `NODE_ENV`, `PORT` | Tuotannossa `production`, portin oletus 3000 |
| `ALLOWED_ORIGINS` | Tuotannossa pakolliset HTTPS-alkuperät pilkulla eroteltuina |
| `SERVE_FRONTEND` | 1 julkaisee sallitut selaintiedostot, 0 jättää vain palvelinreitit |
| `DATA_DIR`, `UPLOADS_DIR` | Oletuksena `./data` ja sen `uploads/` |
| `ADMIN_USERNAMES` | Ennalta varmennetut ylläpitotunnukset pilkulla eroteltuina |
| `BACKUP_INTERVAL_HOURS`, `BACKUP_LOCAL_RETENTION` | Oletuksena 24 tuntia ja 7 kopiota |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_REGION`, `BACKUP_S3_PREFIX` | Valinnainen etävarmistus, alueen oletus auto ja etuliite fastfishing |
| `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` | Vain palvelun salaisuuksissa |
| `TRUST_PROXY_HOPS`, `REQUIRE_EXISTING_DB` | Oraclen Docker-ympäristössä molemmat ovat 1. Vain Caddy välittää pyynnöt ja palvelu vaatii siirretyn tietokannan. |
| `RAILWAY_ENVIRONMENT_ID`, `RAILWAY_VOLUME_MOUNT_PATH` | Railwayn välityspalvelimen tunnistus ja levyn liitoksen tarkistus |
| `CI`, `CHROMIUM_PATH` | Playwrightin CI-tila ja valinnainen selaimen sijainti |

## Julkaisu

GitHub Pages julkaisee juuren sivut. API toimii Dockerilla Oracle Cloudissa osoitteessa `https://api.fastfishin.com`. Säilytä molemmat npm-lukitukset, sillä sovellus ja infrastruktuuri asennetaan erikseen. [Julkaisuohje](docs/DEPLOY.md) kattaa tietojen säilytyksen, valvonnan ja palautuksen. Katso myös [kehityskäytäntö](docs/CONTRIBUTING.md).

Projektille ei ole myönnetty erillistä avoimen lähdekoodin lisenssiä. Leafletin lisenssi on hakemistossa `vendor/leaflet/`.
