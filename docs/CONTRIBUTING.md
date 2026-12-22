# Kehittäminen

Tee muutokset omalla haaralla. Käytä rajattuja Conventional Commits -viestejä. Tarkista muutokset pull requestissa ja odota Quality-tarkistusten onnistumista.

- Pidä laskenta erillään selaimen tapahtumista. Lisää laskentasääntöihin Node-testit ja käyttöpolkuihin Playwright-testit.
- Älä tallenna käyttäjädataa, tarkkoja GPS-sijainteja, evästeitä tai tuotannon avaimia testiaineistoon.
- Tee skeemamuutokset versionoituina migraatioina. Säilytä vanhan tietokannan päivityspolku.
- Muuta sivukohtaisia CSP-tiivisteitä komennolla `node scripts/sync-csp.mjs` sisäisten skriptien muuttuessa.
- Päivitä karttamoduulien versiot komennolla `node scripts/inject-map-analysis-tags.mjs` ja tarkista verkkokatko pilkkipäiväkirjassa.
- Säilytä aineistojen lähteet ja tarkista lupa- ja turvallisuustiedot alkuperäislähteistä.

Paikallinen asennus ja tarkistukset on kuvattu [README-tiedostossa](../README.md).
