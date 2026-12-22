const SPECIES_TRANS = {
  fi: [
    {id:"hauki", name:"Hauki"},
    {id:"kuha", name:"Kuha"},
    {id:"ahven", name:"Ahven"},
    {id:"taimen", name:"Taimen / lohi"},
    {id:"sarki", name:"Särkikalat"},
    {id:"karppi", name:"Karppi"},
    {id:"monni", name:"Monni"},
    {id:"mustebassi", name:"Mustebassi"},
    {id:"barbo", name:"Toutain"}
  ],
  en: [
    {id:"hauki", name:"Pike"},
    {id:"kuha", name:"Zander"},
    {id:"ahven", name:"Perch"},
    {id:"taimen", name:"Trout / Salmon"},
    {id:"sarki", name:"Coarse Fish / Roach"},
    {id:"karppi", name:"Carp"},
    {id:"monni", name:"Wels Catfish"},
    {id:"mustebassi", name:"Black Bass"},
    {id:"barbo", name:"Barbel"}
  ]
};

// Karkea arvio siitä, missä maissa kutakin kalalajia yleisesti tavataan (ISO 3166-1
// alpha-2 -maakoodit). Tarkoitus on rajata kalalajivalikko todennäköisiin lajeihin
// käyttäjän sijainnin perusteella - EI tyhjentävä tai tieteellisesti tarkka lista,
// vaan käytännön nyrkkisääntö. Maat, joita ei löydy tästä taulukosta, näyttävät
// edelleen koko lajivalikoiman (turvallinen oletus). Listaa voi laajentaa lisäämällä
// uusia maakoodeja kunkin lajin taulukkoon.
const SPECIES_COUNTRY_MAP = {
  // Hauki (Pike) - laajalti Euroopassa, Pohjois-Amerikassa; ei Australiassa/Uudessa-Seelannissa
  hauki:  ["FI","SE","NO","DK","EE","LV","LT","DE","NL","BE","FR","ES","IT","AT","CH","PL","CZ","SK","HU","RO","GB","IE","US","CA"],
  // Kuha (Zander/Pikeperch) - Keski- ja Itä-Eurooppa sekä istutettuna monin paikoin Länsi-Euroopassa
  kuha:   ["FI","SE","DE","NL","BE","FR","IT","PL","CZ","SK","HU","RO","AT","DK","EE","LV","LT","GB"],
  // Ahven (Perch) - hyvin laajalle levinnyt Euroopassa, myös Pohjois-Amerikan "yellow perch" ja Australian/Uuden-Seelannin istutuskannat
  ahven:  ["FI","SE","NO","DK","EE","LV","LT","DE","NL","BE","FR","ES","IT","AT","CH","PL","CZ","SK","HU","RO","GB","IE","US","CA","AU","NZ","PT"],
  // Taimen/lohi (Trout/Salmon) - lähes maailmanlaajuinen istutusten ansiosta
  taimen: ["FI","SE","NO","DK","EE","LV","LT","DE","NL","BE","FR","ES","IT","AT","CH","PL","CZ","SK","HU","RO","GB","IE","US","CA","AU","NZ","PT"],
  // Särkikalat (Coarse fish/Roach) - Euroopassa yleisiä, harvinaisempia/vieraslajeja muualla
  sarki:  ["FI","SE","NO","DK","EE","LV","LT","DE","NL","BE","FR","IT","AT","PL","CZ","SK","HU","RO","GB","IE","AU"],
  // Maakohtaiset lisälajit ja -laajennukset. Toistaiseksi tehty valmiiksi: Ranska, Portugali
  // (lisätään muita maita myöhemmin yksi kerrallaan, jotta sisältö - viehevinkit, kalatiedot
  // jne - ehditään kirjoittaa kunnolla kummallakin kielellä).
  // Karppi - Ranskassa erittäin suosittu ja runsas kohdelaji; Portugalissa yleinen padoissa ja joissa
  karppi: ["FR","PT"],
  // Monni (Silure/Wels-monni) - kotiutunut vahvasti mm. Ranskan Rhôneen, Saôneen ja Seineen sekä Portugalin Tejo-jokeen
  monni: ["FR","PT"],
  // Mustebassi (Black bass / Micropterus salmoides) - suosittu urheilukalastuslaji Etelä- ja Keski-Ranskan
  // järvissä sekä erityisesti Portugalin Alqueva-tekojärvellä, joka tunnetaan maailmanlaajuisesti bassivetenä
  mustebassi: ["FR","PT"],
  // Toutain/Barbo (Iberian barbel, Luciobarbus spp.) - Portugalin joki- ja patoalueiden perinteinen kohdelaji
  barbo: ["PT"]
};

export { SPECIES_TRANS, SPECIES_COUNTRY_MAP };
