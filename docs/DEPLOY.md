# FastFishingin tuotantodeploy

FastFishingin frontend julkaistaan GitHub Pagesissa osoitteessa `https://fastfishin.com`.
Saaliit-painike avaa [julkisen kalafeedin](https://fastfishin.com/#saaliit).
[Kirjautumissivu](https://fastfishin.com/saaliit/) toimii ilman mainosskriptejä ja palaa saalisvirtaan vasta istunnon tarkistuksen jälkeen. Railway tarjoaa API:n ja kuvat.

API käyttää SQLite-tietokantaa ja paikallisia kuvatiedostoja, joten tuotannon data pitää aina
säilyttää pysyvällä levyllä. Railwayssa SQLite ja kuvat ovat levyllä `/data`. Vanhassa Oracle-asennuksessa hostin hakemisto
`/opt/fastfish-data` mountataan containeriin polkuun `/data`.

## Saalisfeedin julkaisu Railwayhin

Railway Free voi ajaa repon Dockerfilen ja säilyttää saaliit 0,5 Gt:n levyllä.
Kun kuukausikiintiö loppuu, palvelu pysähtyy seuraavaan laskutusjaksoon.
Palvelu voi nukkua käyttökertojen välillä. Jos aloitat Trial-tilassa, vaihda
sen päättyessä Free-tilaan ja julkaise palvelu uudelleen.
[Tarkista Free-tilin rajat](https://docs.railway.com/pricing/free-plan).

1. Kirjaudu Railwayhin ja käytä henkilökohtaista Free- tai maksutonta Trial-työtilaa.
   Luo tyhjä projekti juuri tälle feedille. Korttia ei tarvita.
2. Asenna Railway CLI ja aja seuraavat komennot tämän repon juuressa.
   Valitse linkityksessä juuri luomasi projekti. Suunnitelmassa pitää näkyä yksi
   palvelu ja yksi levy, joka liitetään polkuun `/data`.
   [CLI:n asennus](https://docs.railway.com/cli)

   ```sh
   npm ci --prefix .railway
   railway login
   railway link
   railway config plan
   railway config apply
   railway domain --service saaliit --port 3000
   ```

3. Avaa komennon antamasta HTTPS-osoitteesta ensin `/api/health` ja sitten
   `/saaliit`. Terve palvelin palauttaa `"ok":true`. Saaliit-sivu käyttää
   oman palvelimensa API:a, joten kirjautumiseväste toimii samalla osoitteella.
4. Kun julkaiseminen ja kuvan näkyminen on tarkistettu, aseta uuden palvelun HTTPS-osoite
   `web/feed/feed-config.js`-tiedoston `feedOrigin`-arvoksi ja tarkista API:n CORS sekä etusivun ja `saaliit/index.html`-sivun CSP. Railwayn pysyvä Free-tila
   tarjoaa oman `up.railway.app`-osoitteen. Vanhan `api.fastfishin.com`-osoitteen
   käyttö Railwayn omana mukautettuna domainina vaatii eri tilauksen.

Railwayn levy aloitti tyhjänä. Jos saat vanhan Oraclen datan takaisin, ota ensin
varmuuskopio Railwayn tietokannasta ja kuvista. Yhdistä vanhat tiedot erillisessä
kopiossa, jotta uudet tilit, saaliit ja kuvat säilyvät.

## Oracle Cloud -deploy Dockerilla

Aja komennot Oracle VM:llä repositorion hakemistossa.

```bash
git fetch origin
git checkout main
git pull --ff-only origin main

git rev-parse --short HEAD
sudo docker build --pull -t fastfish .
```

Tarkista ennen vanhan containerin poistamista sen asetukset:

```bash
sudo docker inspect fastfish \
  --format 'ENV={{json .Config.Env}} MOUNTS={{json .Mounts}} PORTS={{json .HostConfig.PortBindings}} RESTART={{json .HostConfig.RestartPolicy}}'
```

Nykyisen tuotantoasennuksen olennaiset asetukset ovat:

- container: `fastfish`
- image: `fastfish`
- host-portti: `3000`
- persistent data: `/opt/fastfish-data:/data`
- restart policy: `unless-stopped`

Kun uusi image on rakennettu onnistuneesti:

```bash
sudo docker stop fastfish
sudo docker rm fastfish

sudo docker run -d \
  --name fastfish \
  --restart unless-stopped \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e DATA_DIR=/data \
  -e SERVE_FRONTEND=0 \
  -e ALLOWED_ORIGINS=https://fastfishin.com,https://www.fastfishin.com \
  -e ADMIN_USERNAMES=<ADMINIT_PILKULLA_EROTELTUNA> \
  -e BACKUP_INTERVAL_HOURS=24 \
  -e BACKUP_LOCAL_RETENTION=7 \
  -p 3000:3000 \
  -v /opt/fastfish-data:/data \
  fastfish
```

Älä poista `/opt/fastfish-data`-hakemistoa deployn yhteydessä. Siellä ovat SQLite-data,
saaliskuvat ja paikalliset backupit.

`CROSS_SITE_COOKIES`-asetusta ei käytetä enää. FastFishingin istunto käyttää
HttpOnly- ja Secure-evästettä. Sallittu ulkoinen HTTPS-alkuperä saa erillisen
`__Host-ff_feed`-evästeen (SameSite=None, Partitioned). Palvelimen oman sivun
`ff_session` säilyttää SameSite=Lax-asetuksen. Istuntotunnusta ei palauteta JavaScriptille.

## Tuotannon ympäristömuuttujat

| Muuttuja | Tuotantoarvo / esimerkki | Selitys |
|---|---|---|
| `NODE_ENV` | `production` | Aktivoi tuotantovalidoinnit ja Secure-cookien. |
| `PORT` | `3000` | Express-palvelimen sisäinen portti. |
| `DATA_DIR` | `/data` | SQLite, kuvat ja paikalliset backupit containerissa. |
| `SERVE_FRONTEND` | `0` | Oracle API ei tarjoile repositorion frontend-lähteitä. |
| `ALLOWED_ORIGINS` | `https://fastfishin.com,https://www.fastfishin.com` | Sallitut selain-origin-osoitteet. |
| `ADMIN_USERNAMES` | käyttäjänimet pilkulla eroteltuna | Vain ennalta luodut ja omistajaltaan tarkistetut tilit. Nimet varataan myös rekisteröinnissä. |
| `BACKUP_INTERVAL_HOURS` | `24` | Paikallisen SQLite-snapshotin väli. |
| `BACKUP_LOCAL_RETENTION` | `7` | Säilytettävien paikallisten backupien määrä. |

Valinnainen S3-yhteensopiva offsite-backup käyttää lisäksi:

```text
BACKUP_S3_ENDPOINT
BACKUP_S3_BUCKET
BACKUP_S3_REGION
BACKUP_S3_ACCESS_KEY_ID
BACKUP_S3_SECRET_ACCESS_KEY
BACKUP_S3_PREFIX
```

Offsite-backupia ei pidä merkitä valmiiksi ennen kuin kohde on oikeasti konfiguroitu ja
palautus on testattu käytännössä.

## Deployn tarkistus

Tarkista ensin container:

```bash
sudo docker ps
sudo docker logs --tail 100 fastfish
```

Tarkista API paikallisesti Oracle VM:ltä:

```bash
curl http://127.0.0.1:3000/api/health
```

Ja lopuksi julkisen reverse proxyn kautta:

```bash
curl https://api.fastfishin.com/api/health
```

Nykyisen version health-vastauksessa pitää näkyä vähintään:

```json
{
  "ok": true,
  "postMetadata": true,
  "cookieOnlySessions": true,
  "rateLimitStore": "sqlite",
  "schemaVersion": 5
}
```

GitHub Actionsin `Production health` tarkistaa saman julkisen endpointin tunnin välein ja
myös `main`-pushien jälkeen.

Huom: `schemaVersion` nousi 4 → 5 (migraatio `rate_limits`). Health palauttaa `ok: false`
siihen asti kunnes uusi versio on deployattu, joten aja deploy ennen kuin tulkitset
hälytystä ongelmaksi. Migraatio ajetaan automaattisesti palvelimen käynnistyessä.

## Jos `git pull --ff-only` ei onnistu

Jos Oracle VM:llä on paikallisia muutoksia, älä aja suoraan `git reset --hard`.
Vanhemmalla Git-versiolla turvallinen tapa on:

```bash
git status --short
git stash save -u "oracle-before-deploy"
git pull --ff-only origin main
```

Älä palauta stashia automaattisesti uuden tuotantokoodin päälle. Tarkista ensin mitä siellä oli:

```bash
git stash list
git stash show --stat stash@{0}
git stash show -p stash@{0}
```

## Paikallinen kehitys

```bash
npm install
npm run model:prepare
npm start
```

Paikallisesti API voi käyttää oletushakemistoa `./data` ja frontend voidaan tarjoilla samasta
Express-palvelimesta. Tuotannossa frontend tulee GitHub Pagesista ja Oracle-containerissa
`SERVE_FRONTEND=0`.

## Kalafeedin suojaus

Palvelin hyväksyy vain riittävän selvän kalakuvan. TinyCLIP vertaa kuvan sisältöä kiinteisiin kuvauksiin kaloista, vieheistä, ihmisistä, maisemista ja muista aiheista. Vertailu ei varmista lajia, kuvan alkuperää tai aitoutta. Epäselvä kuva palauttaa HTTP 400. Jos kalantunnistus tai NSFWJS ei toimi, palvelin palauttaa HTTP 503 eikä tallenna kuvaa. Vanhoja julkaisuja ei käsitellä uudelleen.

Dockerin rakennusvaiheessa `npm run model:prepare` hakee [TinyCLIP-mallin ja sanaston](https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/tree/9463a9c508a344c837ffefe9d724f3827bf2dc79) lukitusta versiosta, varmistaa SHA-256-tiivisteet ja muodostaa tekstivektorit. Välimuisti on hakemistossa `node_modules/.cache/fastfishing/`. Kuvaa tai tekstiä ei lähetetä ulkopuoliselle palvelulle. Mallit ajetaan yksi kerrallaan erillisissä prosesseissa. Kalantunnistuksen rajat ovat tiedostossa `backend/fish-check.js`. Luvut ovat kosinisamankaltaisuuksia, eivät todennäköisyyksiä.

FastFishing kutsuu Railwayn API:a selaimesta. Muutospyynnössä
pitää olla oma tai sallittu `Origin` tai sen puuttuessa vastaava `Referer`. Palvelin
luottaa yhteen välityspalvelimeen vain Railway-ympäristössä.

Kun muokkaat HTML-sivun sisäistä JavaScriptiä, päivitä tiivisteet komennolla
`node scripts/sync-csp.mjs` ja aja `npm run check`. Lisää uudet julkiset tiedostot
luetteloon `backend/public-assets.js`. Railway ei suorita ulkoisia mainosskriptejä.

Paikalliset kopiot ovat samalla levyllä kuin tuotannon tietokanta. Erillinen kopio
vaatii yksityisen HTTPS-tallennuskohteen ja palautuksen testauksen eristetyssä
ympäristössä. Säilytä avaimet vain palvelun salaisuuksissa.

## Mainokset FastFishinissä

Kelimittarin tulosten alapuolella ja 11 oppaassa lukujen välissä on paikka yhdelle
responsiiviselle Display-mainokselle. Sivukohtainen mainos ladataan vasta käyttäjän
lähestyessä paikkaa. Saaliit toimii edelleen omassa osoitteessaan ilman mainoksia.

- `placements.js` sisältää paikkojen `forecast` ja `guide` asetukset. Kumpikin ottaa
  AdSensen responsiivisen Display-yksikön `data-ad-slot`-numeron merkkijonona.
  Tyhjä arvo poistaa kyseisen paikan käytöstä. Julkaisijatunnus tulee sivun metatiedoista.
- Pidä fastfishin.comin automaattiset mainokset pois päältä, jos haluat vain nämä
  paikat. AdSensen automaattiset sijoittelut toimivat erillään sivuston koodista.
- Tarkista AdSensessa, että Euroopan suostumusviesti on julkaistu fastfishin.comille.
  Tarkista valintojen muuttaminen myös tietosuojasivulta.
- `npm run test:e2e -- placements` simuloi mainosvastaukset paikallisesti.
