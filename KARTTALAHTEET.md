# Kartan ja sään lähteet

Tarkistettu 24.12.2026. **Ei virallinen navigointikartta.** Kartta on tarkoitettu retken suunnitteluun. Symbolit, ryhmät, luokittelu, poiminnat ja pisteytys ovat FastFishingin tekemiä. Syvyyttä, nopeusrajoitusta tai karikkoa koskevan tiedon puuttuminen ei osoita kulkukelpoisuutta. Tarkista ajantasainen virallinen merikartta ja paikalliset määräykset.

## Julkaistavat aineistot

| Taso | Lähde ja käyttöehdot | Kattavuus ja käsittely |
|---|---|---|
| Tausta ja rakenteet | [OpenStreetMapin tekijät](https://www.openstreetmap.org/copyright), ODbL 1.0, [karttalaattojen ehdot](https://operations.osmfoundation.org/policies/tiles/), [Overpass](https://overpass-api.de/api/interpreter) | Tausta latautuu katselun mukaan. Kiviluodot, matalikot ja karikot ovat vapaaehtoisten osittain kartoittamia. Alueesta näytetään edustava piste. Kalapaikkojen peruspoiminta 28.8.2026, täydentävä haku lähennettäessä. |
| Väylät ja merkit | Väyläviraston [OGC API](https://avoinapi.vaylapilvi.fi/vaylatiedot/ogc/features/v1/collections), [väylät](https://www.avoindata.fi/data/fi/dataset/vayla-vesivaylaaineisto), [turvalaitteet](https://www.avoindata.fi/data/fi/dataset/merenkulun-turvalaitteet-vesivaylaaineisto), [rajoitusalueet](https://www.avoindata.fi/data/fi/dataset/vesivaylien-rajoitusalueet-vesivaylaaineisto), CC BY 4.0 | Suomen vesiväylien rekisteri. Kokoelmat `vaylat_uusi`, `turvalaitteet_uusi` ja `vesivaylien_nopeusrajoitusalueet`. Lähteen irrotuspäivä näkyy saatavilla olevista vastauksista. Kartta näyttää rekisterin väylät erillisenä tasona. Mittaus näyttää kaksi pistettä ja linnuntie-etäisyyden. Se ei laske tai piirrä reittiä. Nopeusalueessa tarkistetaan monikulmion sisäpuoli. |
| Syvyys sisävesillä | [Suomen ympäristökeskus](https://ckan.ymparisto.fi/dataset/jarvien-ja-jokien-syvyysaineisto), [WMS](https://paikkatiedot.ymparisto.fi/geoserver/inspire_el/wms?service=WMS&request=GetCapabilities), CC BY 4.0 | Vain osa järvistä. EL.ContourLine, EL.SpotElevation ja pisteen EL.Syvyysalue. Alueelta esitetään syvyysväli. Malli käyttää lisäksi paikallista Syke-poimintaa. |
| Syvyys merellä | [EMODnet Bathymetry](https://ows.emodnet-bathymetry.eu/wms?service=WMS&request=GetCapabilities), [käyttöehdot](https://emodnet.ec.europa.eu/en/terms-use-emodnet-online-services-data-and-data-products) | Tuotteen on tuottanut EMODnet, sen omistaa Euroopan unioni, lisenssi CC BY 4.0. Yleistetyt käyrät `emodnet:contours` ja malliarvo `emodnet:mean` noin 125 m ruudusta. Vain negatiivinen korkeus muunnetaan syvyysarvioksi. Tarkka luotaustieto voi poiketa merkittävästi. |
| Laskupaikat | [Jyväskylän yliopisto, LIPAS](https://www.jyu.fi/en/lipas-sport-facility-gis-database), [API-kuvaus](https://api.lipas.fi/v2/openapi.json), CC BY 4.0 | [Aktiiviset satamat](https://api.lipas.fi/v2/sports-sites?type-codes=203&statuses=active&page-size=100&page=1), kaikki sivut 24.12.2026. Vain `boat-launching-spot?` = true, 421 kohdetta, 423 pistettä. `web/map/ramps.json` sisältää tunnisteen, leveys- ja pituusasteen, nimen ja muutospäivän. Sataman piste voi sijaita etäällä luiskasta. Käyttöoikeus, maksut ja sopivuus on tarkistettava erikseen. |
| Pohja ja elinympäristöt | GTK, [pohja 1](https://hakku.gtk.fi/fi/locations?id=193), [pohja 2](https://hakku.gtk.fi/fi/locations?id=137), [elinympäristöt](https://hakku.gtk.fi/fi/locations?id=158), CC BY 4.0 | Alueellinen taustatieto kalapaikka-arvioihin saatavuuden mukaan. |
| Tuuli, lämpö ja syöntiarvion sää | [Ilmatieteen laitos](https://www.ilmatieteenlaitos.fi/avoin-data-lisenssi), [avoin rajapinta](https://opendata.fmi.fi/wfs), CC BY 4.0 | Suomen piste-ennusteet. Mittaririvi käyttää kartan keskustaa ja kohdekortti valittua pistettä. Ennusteaika on Suomen aikaa. Aallokkoa ei johdeta tuulesta. GPS-nopeus on laitteen hetkellinen arvo. |
| Maailmanhaku | [Open-Meteon ehdot](https://open-meteo.com/en/terms), [asiakaspalvelin ja hinnasto](https://open-meteo.com/en/pricing) | Mainosrahoitteinen käyttö on kaupallista. Kansainvälisestä ennusteesta vastaa oma `/api/weather` ja palvelimella asetettava `OPEN_METEO_API_KEY`. Ilman avainta haulle palautuu 503. Ilmaisrajapintaan ei siirrytä. |

[CC BY 4.0 -lisenssi](https://creativecommons.org/licenses/by/4.0/deed.fi). Aineiston päivämäärä ja tekninen tarkistuspäivä ovat eri asioita. Puuttuvaa aineistopäivää ei korvata hakupäivällä.

## Luvat ja rajaukset

- [Traficomin avoimet rajapinnat](https://traficom.fi/en/transport-system/geoinformationsmaterial/interfaces) ja annetut [WMS](https://julkinen.traficom.fi/inspirepalvelu/avoin/wms?request=getcapabilities) sekä [WFS](https://julkinen.traficom.fi/inspirepalvelu/avoin/wfs?request=getcapabilities) vastasivat tarkistuksessa HTTP 200. Palvelukuvauksen saatavuus ei anna merikarttaotteen julkaisulupaa. [Traficomin ohje](https://www.traficom.fi/fi/merikartoitus/merikarttojen-aineistopalvelut/merikartta-aineistojen-kaytto-ja-luvat) edellyttää lupaa merikarttaotteille ja muulle siinä mainitulle materiaalille. Julkaisussa käytetään erikseen avoimiksi lisensoituja tietueita ja omia merkkejä. Traficomin karttaotteita tai rastereita ei ole mukana. Vanha mahdollisten syvyystasojen automaattihaku poistettiin. Selvitä uudet käyttötavat etukäteen osoitteesta copyright@traficom.fi.
- [Kalastusrajoitus.fi](https://kalastusrajoitus.fi/) avautuu kohdekortista ja kartalta. Uudelleenjulkaisulupaa tietylle ajantasaiselle tasolle ei vahvistettu.
- [Maanmittauslaitoksen avoin WMTS](https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/WMTSCapabilities.xml) on vaihtoehto Suomen taustakartalle. Käyttö edellyttää avainta ja palvelun käyttöehtojen noudattamista. Sitä ei ole otettu käyttöön.

## Tarkistukset

Kartan kaksi tilaa käytiin läpi selaimessa koossa 390 × 844 ja 1440 × 960 seuraavissa keskipisteissä.

| Alue | Leveysaste | Pituusaste |
|---|---:|---:|
| Näsijärvi | 61.55 | 23.75 |
| Päijänne | 61.55 | 25.45 |
| Saimaa | 61.13 | 28.30 |
| Turun saaristo | 60.294 | 21.946 |
| Iidesjärvi, puuttuvan syvyystiedon testi | 61.4866 | 23.8088 |

Kuvat ovat paikallisesta käyttöliittymästä. Karttalaatat ja syvyyskäyrät haettiin palveluista ja käytettiin selaintestissä uudelleen. Väylä-, syvyys- ja säävastauksia toistettiin testialueiden tallennetuista vastauksista. Täydentävien GTK-, Overpass- ja Railway-hakujen puuttumista sekä puuttuvia sääsoluja simuloitiin. Overpassin karikkohaku ei vastannut luotettavasti myöskään suorassa tarkistuksessa. Kartan tyhjä kohta ei osoita esteiden puuttumista. Erillisessä pistehaussa Syke palautti Särkijärvelle syvyysvälin ja EMODnet merialueelle negatiivisen korkeuden. Tarkistus ei vahvista kaikkien aineistojen kattavuutta tai toimintaa tuotannossa.
