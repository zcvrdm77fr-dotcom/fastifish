export const STRUCTURE_META = {
  reedbed: {
    species: ['hauki', 'ahven', 'kuha'],
    kindFi: 'Kaislikon / ruovikon reuna', kindEn: 'Reed-bed edge',
    nameFi: 'Kaislikon reuna', nameEn: 'Reed-bed edge',
    reasonFi: 'Kasvillisuuden reuna muodostaa selkeän suojan ja saalistuslinjan. Ahven, hauki ja kuha liikkuvat usein avoimen veden ja kasvillisuuden rajalla.',
    reasonEn: 'The vegetation edge forms a clear cover and feeding line. Perch, pike and zander often patrol the boundary between open water and reeds.',
    warningFi: 'Kasvillisuus voi olla hyvin matalaa ja pohjassa voi olla runsaasti takertuvaa kasvustoa.',
    warningEn: 'Vegetation can be extremely shallow and snaggy.'
  },
  shoal: {
    species: ['ahven', 'hauki', 'kuha', 'siika'],
    kindFi: 'Matalikko', kindEn: 'Shoal',
    nameFi: 'Matalikko', nameEn: 'Shoal',
    reasonFi: 'Matalikon reuna ja päällä lämpenevä vesi keräävät pikkukalaa. Syvän ja matalan veden vaihdos on vahva petokalojen ruokailurakenne.',
    reasonEn: 'A shoal and its depth transition can gather baitfish and create a strong feeding structure for predators.',
    warningFi: 'Matalikko on veneelle vaarallinen. Älä käytä tätä pistettä navigointiin.',
    warningEn: 'Shoals are a boating hazard. Do not use this point for navigation.'
  },
  reef: {
    species: ['ahven', 'kuha', 'siika', 'taimen'],
    kindFi: 'Riutta / karikko', kindEn: 'Reef / rocky shoal',
    nameFi: 'Riutta tai karikko', nameEn: 'Reef or rocky shoal',
    reasonFi: 'Kova pohja, kivien välit ja ympäröivä syvyysvaihtelu tarjoavat ravintoa ja suojapaikkoja monille kaloille.',
    reasonEn: 'Hard bottom, gaps between rocks and nearby depth variation create feeding and holding water for many fish species.',
    warningFi: 'Karikko voi olla erittäin vaarallinen veneelle. Lähesty vain virallisen merikartan ja paikallistuntemuksen avulla.',
    warningEn: 'Rocky shoals can be extremely dangerous to boats. Use an official nautical chart and local knowledge.'
  },
  rock: {
    species: ['ahven', 'kuha', 'siika', 'taimen'],
    kindFi: 'Vedenalainen kivi / kari', kindEn: 'Underwater rock / skerry',
    nameFi: 'Kivi tai kari', nameEn: 'Rock or skerry',
    reasonFi: 'Yksittäinen vedenalainen kivi rikkoo tasaista pohjaa, tarjoaa suojaa pikkukalalle ja voi muodostaa hyvän väijyntäpisteen.',
    reasonEn: 'An isolated underwater rock breaks up uniform bottom, shelters baitfish and can create a useful ambush point.',
    warningFi: 'Kivi voi olla aivan pinnassa tai veden alla. Piste ei ole navigointiohje.',
    warningEn: 'The rock may be awash or submerged. This point is not navigational guidance.'
  },
  rock_cluster: {
    species: ['ahven', 'hauki', 'kuha', 'siika', 'taimen'],
    kindFi: 'Kivikko / karikko', kindEn: 'Rock field / skerry',
    nameFi: 'Kivikkoinen alue', nameEn: 'Rocky area',
    reasonFi: 'Usean lähekkäisen kiven muodostama kivikko tarjoaa paljon reunaa, rakoja ja kovaa pohjaa. Se on selvästi vahvempi rakenne kuin yksittäinen kivi.',
    reasonEn: 'Several nearby rocks create many edges, gaps and hard-bottom transitions, making a stronger structure than a single isolated rock.',
    warningFi: 'Kivikko on veneelle vaarallinen. Älä aja pisteeseen suoraan karttamerkin perusteella.',
    warningEn: 'Rock fields are hazardous to boats. Do not drive directly to this point based on the marker.'
  },
  islet_edge: {
    species: ['ahven', 'hauki', 'kuha', 'taimen'],
    kindFi: 'Luodon / pienen saaren reuna', kindEn: 'Islet edge',
    nameFi: 'Luodon reuna', nameEn: 'Islet edge',
    reasonFi: 'Pienen luodon ympärillä pohja muuttuu usein nopeasti ja tuuli sekä virtaus kiertävät reunan kautta. Tämä tekee reunasta luonnollisen kalojen kulku- ja syöntipaikan.',
    reasonEn: 'Bottom shape, wind and current often change around a small islet, creating a natural travel and feeding edge.',
    warningFi: 'Ranta voi olla yksityinen ja ympärillä voi olla näkymättömiä kiviä. Pidä veneellä turvaetäisyys.',
    warningEn: 'The shore may be private and hidden rocks may surround the islet. Keep a safe boating distance.'
  }
};
