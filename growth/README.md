# FastFishin · Kalakelin jako, Omat vedet ja kumppanitarjoukset

Nykyinen etusivun kelimittari lataa React-työkalut ennusteen alle, kun käyttäjä lähestyy osiota. Päivän ja lajin vaihtaminen päivittää näkymän. Linkki avaa palvelimella renderöidyn jaetun ennusteen. Sen kautta pääsee takaisin saman vesistön kelimittariin. Anonyymi vahtilista kuuluu selaimelle ja käyttäjä voi poistaa yksittäisen seurannan.

## 1. Tietokanta ja ajastus

Aja komennot tästä hakemistosta. Käytä paikalliskokeessa Supabase CLI:tä ja Dockeria. Kohdeympäristössä linkitä oikea projekti ja tarkista migraatiot ennen niiden ajoa.

```sh
supabase start
psql postgresql://postgres:postgres@localhost:54322/postgres -v ON_ERROR_STOP=1 -f tests/database.sql
```

Ensimmäinen migraatio luo yksityiset seurannat, käsittelyjonon, kampanjat ja päiväkohtaiset klikkausmäärät. Tauluilla on RLS. Next-palvelin rajaa operaatiot HttpOnly-evästeen satunnaisen tunnisteen tiivisteellä. Push-tilaus ja palvelinavain pysyvät yksityisinä. Toinen migraatio asentaa Cron-ajon. Supabase Vault tarvitsee salaisuudet `ff_growth_supabase_url` ja `ff_growth_worker_secret`. Jälkimmäinen vastaa Edge Functionin ja Next-palvelimen `ALERT_WORKER_SECRET`-arvoa.

## 2. Next-palvelin ja nykyinen kelimittari

Käytä Nodea 22.12 tai uudempaa. Avaa ensimmäinen terminaali repon juuressa ja aja `node scripts/static-server.mjs`. Käynnistä toisessa terminaalissa seuraavat komennot.

```sh
cd growth
npm ci
LEGACY_ORIGIN=http://127.0.0.1:4173 APP_ORIGIN=http://localhost:3000 npm run dev
```

Avaa http://localhost:3000/. Aseta paikalliset ympäristöarvot tiedostoon `.env.local`.

| Muuttuja | Missä ja mihin |
| --- | --- |
| APP_ORIGIN | Next ja Edge. Julkisen sivuston kanoninen origin. Paikallisesti selaimen avaama osoite. |
| CARD_SIGNING_KEY | Next. Vähintään 32 merkkiä satunnaista allekirjoitusavainta. Säilytä sama arvo julkaisuissa, jotta jaetut linkit toimivat jatkossakin. |
| SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Next-palvelimen tietokantayhteys. Edge saa nämä Supabaselta. |
| ALERT_WORKER_SECRET | Next, Edge ja Vault. Vähintään 32 merkkiä satunnaista salaisuutta ajastimen ja sisäisen ennusterajapinnan tunnistamiseen. |
| VAPID_PUBLIC_KEY | Next ja Edge. Sama julkinen Web Push -avain. |
| VAPID_PRIVATE_KEY, VAPID_SUBJECT | Vain Edge. Yksityinen avain ja todellinen ylläpidon mailto- tai HTTPS-yhteystieto. |
| OPEN_METEO_API_KEY | Next. Asiakasrajapinnan avain kaupallisen säätilauksen käyttöön. Ilman avainta kehitystila käyttää avointa rajapintaa. |
| LEGACY_ORIGIN | Valinnainen paikallisen staattisen sivuston osoite. Next lukee uudelleenkirjoitukset koosteessa. |

Luo erilliset satunnaisavaimet esimerkiksi komennolla `openssl rand -hex 32`. VAPID-parin saa komennolla `npx --package web-push@3.6.7 web-push generate-vapid-keys`. Aseta oikeat arvot ympäristön salaisuuksien hallinnassa.

```sh
npm test
npm run build
npm start
```

Deployaa Next Node -ajoympäristöön. Repon juuren lähteiden täytyy olla käytettävissä koosteessa, sillä valmisteluskripti lukee vesistöt, lajit ja pisteytyksen nykyisestä app.js-tiedostosta. Reititä julkisen FastFishin-verkkotunnuksen polut `/keli/*`, `/api/keli/*`, `/api/og/weather-card` ja `/_next/*` Next-palvelimelle. Muu sivusto jatkaa nykyisellä staattisella palvelimella. Julkaise saman muutoksen etusivu, app.js ja sw.js yhdessä reitityksen kanssa. Pelkkä GitHub Pages ei suorita kuvageneraattoria tai tietokantarajapintoja.

## 3. Jako, seuranta ja tarjoukset

- **Jaa kalakeli.** Palvelin pisteyttää nimetyn vesistön valmispisteen säätunnit kelimittarin laskennalla. Se valitsee kahden peräkkäisen, alkavan tunnin parhaan keskiarvon Suomen paikallispäivältä. Pisteet, laji, vesistötunnus ja aloitusaika lukitaan allekirjoitettuun linkkiin. Jos oma paikka on GPS-piste tai yhdistelmäkohde, käyttäjä valitsee jaettavan vesistön erikseen.
- **Kuvareitti.** `GET /api/og/weather-card?c=…` palauttaa vaakakortin (1 200 × 628). `format=story` palauttaa 1 080 × 1 920 PNG:n. `/keli/jako?c=…` sisältää palvelimella renderöidyn Open Graph -metadatan. WhatsApp-linkki, natiivi tiedostojako ja PNG-lataus käyttävät samaa allekirjoitettua ennustetta.
- **Omat vedet.** Seuranta tallennetaan ilmoitusluvan jälkeen. Käyttäjä valitsee lauantain, sunnuntain tai molemmat. Push vaatii HTTPS:n tai paikallisen localhost-kehitysympäristön. Selaimen evästeen poistaminen katkaisee listan hallintayhteyden. Käyttäjä voi myös peruuttaa koko sivuston ilmoitusluvan selaimesta.
- **Kauppias.** Lisää vasta sovittu kampanja Supabasen taulueditorissa. Anna kauppias, tuotteen nimi, HTTPS-ostoslinkki, kohdelajin tunnus, ehto ja voimassaoloaika. Vaihda `active` päälle, kun kauppa on ottanut koodin FASTFISHING ja 10 % alennuksen käyttöön. Ehdot ovat `murky`, `clear`, `windy`, `cloudy`, `bright` ja `any`. Ensisijaisia ovat käyttäjän ilmoittama veden kirkkaus ja sen jälkeen nykyinen tuuli ja pilvisyys. Samassa ryhmässä suurin prioriteetti voittaa.
- **Mittaus.** `GET /keli/kauppa/{id}` tarkistaa kampanjan voimassaolon, kasvattaa päivän laskuria ja ohjaa kauppaan UTM-tiedoilla. Klikkauksista ei tallenneta henkilötunnisteita. Toteutuneet ostot ja provisio täsmäytetään kumppanin UTM- ja alennuskoodiraporttiin.

## 4. Viikonloppuilmoitukset

Deployaa `supabase functions deploy weekend-alerts` ja määritä yllä olevat salaisuudet. Funktio tunnistaa ajastimen omalla salaisuudellaan. Se aloittaa torstaina klo 15 Suomen aikaa. Perjantain varmistusajo käsittelee tilapäisiä virheitä sekä uusia seurantoja. Yksi erä lunastaa enintään 16 työtä viideksi minuutiksi. Samassa erässä sama ennuste haetaan vain kerran. Päällekkäisten ajojen lukitukset ja viikonlopun toimitusrivi estävät tavanomaiset kaksoislähetykset. Epävarman verkkokuittauksen uusinta käyttää samaa ilmoitustunnistetta.

Ilmoitus lähtee, kun lajin parhaan kahden tunnin keskiarvo ylittää 75/100. Puuttuva säätunti estää kyseisen tuntiparin vertailun. Tyhjää päivää tai sääpalvelun virhettä yritetään uudelleen. Push-palvelun vastaukset 404 ja 410 poistavat vanhentuneen tilauksen. Käyttäjän peruutus poistaa myös siihen liittyvät jonorivit.
