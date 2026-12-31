// Local reactions only. The server still decides the catch, reward and score.
export const lines = {
  early: [
    'Ei vielä! Hätänen ku mökkiläinen.',
    'Liian aikasin. Kahvi on kesken.',
    'Varaslähtö! Viisi sekuntia saunaa.',
    'Malta ny. Ei se oo tarjousämpäri.'
  ],
  late: [
    'Myöhästyit. Kala otti Fölin.',
    'Juna meni. Ja kala.',
    'Hidas ku mökkinetti.',
    'Kala ehti jo Turkuun.'
  ],
  snap: [
    'Naps! Motonet kutsuu.',
    'Siima poikki. Isä ei tiedä vielä.',
    'Naps. Se oli sit siinä.',
    'Siima irtisanoi sopimuksen.'
  ],
  slack: [
    'Löysää! Kala lähti torille.',
    'Siima löysällä ku verkkarit.',
    'Sinne män. Kelaa vähän!',
    'Löysä siima. Selitys valmis.'
  ],
  saapas: [
    'Vasen saapas. Oikea jäi järveen.',
    'Nokia. Se vedenkestävä.',
    'Koko 46. Oma ennätys.',
    'Saappaanheiton SM-kisat löyty.'
  ],
  tukki: [
    'Nyt on halko hinnassaan.',
    'Saunapuut tuli kotiinkuljetuksella.',
    'Tämä on jo kerran kaadettu.',
    'Metsänomistaja hetkessä.'
  ],
  tolkki: [
    'Pantti meni vuonna 1984.',
    'Tölkki! Eläkesäästöön.',
    'Kylmä oli. Tyhjä kans.',
    'Kaupan kautta kotiin.'
  ],
  katiska: [
    'Naapuri soitteli jo.',
    'Tää tais olla mökkinaapurin.',
    'Pyydys pyydystetty.',
    'Laita takas ennen ku Pena näkee.'
  ],
  jari: [
    'JARI! Nyt loppu saunavuoro!',
    'Jari löyty! Peru etsintäpartio.',
    'Jari, sinut pittää ny tappaa!',
    'Jari. Järven viimeinen pomo.'
  ],
  kaksi: ['Kahen kilon siika!', 'Se on kuulkaa SIIKA!', 'Kaks kiloa. Ei grammaakaan lisää.'],
  suurhauki: ['Krokotiili Naantalissa!', 'Haavi jäi pieneks.', 'Tilatkaa lossikuljetus!'],
  hauki: ['Hauki on kala. Asia selvä.', 'Hammaskalusto kunnossa.', 'Hauki kävi. Peruke jäi.'],
  kuha: ['Kuha on kala.', 'Kuha nyt jotain tuli.', 'Kuha ei mee yli laidan.'],
  sarki: ['Särki käteen ja järki päähän.', 'Järki hoi, särki ui!', 'Särki. Ei se oo niin justiinsa.'],
  ahven: ['Kansalliskala, olkaa hyvä.', 'Pannu kuumaks!', 'Raidallinen mökkipoliisi.'],
  kiiski: ['Kiiski. Älä istu päälle.', 'Vastarannan kiiski!', 'Piikit tuli kaupan päälle.'],
  made: ['Made in Finland.', 'Liukas ku mökkilaituri.', 'Made. Nyt on soppa valmis.'],
  siika: ['Siika! Missä ne kaks kiloo?', 'Siika tuli, kamera käy!', 'Siikaa pukkaa!'],
  lohi: ['Nyt on kallis kauppakassi.', 'Lohikeitto pelastettu!', 'Pakkaseen ennen sukulaisia.'],
  rautu: ['Lapin kultaa haavissa!', 'Rautu tuli etelään.', 'Tunturilta suoraan pannulle.'],
  taimen: [
    'Taimen! Nyt hiljaa siellä.',
    'Joku soittaa jo kalakaverille.',
    'Tässä se mökkireissun syy on.'
  ],
  record: [
    'TORILLE!',
    'Nyt saa tuulettaa!',
    'Suomi mainittu!',
    'Ei tätä usko kukaan.',
    'Kuva äkkiä sukuryhmään!',
    'Äiti! Mä oon telkkarissa!'
  ],
  combo: [
    'Löylyä lisää!',
    'Kuka päästi tän irti?',
    'Ei mee edes tuurilla enää.',
    'Kahvitauko peruttu!',
    'Kyllä lähtee!'
  ],
  sale: [
    'Nyt on massia.',
    'Kahvirahat kasassa.',
    'Kela maksoi kerrankin.',
    'Joko saa sen ämpärin?',
    'Tili tuli!'
  ],
  perfect: ['Just eikä melkein!', 'Nyt osu!', 'Sinnepäin. Eli keskelle.', 'Noin ikään!']
};

export function reactions(random = Math.random) {
  const decks = new Map();
  return function next(key) {
    const pool = lines[key];
    if (!pool) return '';
    let deck = decks.get(key);
    if (!deck?.left.length) {
      const left = pool.slice();
      for (let i = left.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [left[i], left[j]] = [left[j], left[i]];
      }
      if (left.at(-1) === deck?.last) [left[0], left[left.length - 1]] = [left.at(-1), left[0]];
      deck = { left };
      decks.set(key, deck);
    }
    deck.last = deck.left.pop();
    return deck.last;
  };
}

export const quip = reactions();

export function catchReaction(card, combo) {
  const { id, why, grams, record } = card;
  if (why) return [why, why === 'snap' || why === 'early' ? 'scratch' : 'boing'];
  if (['saapas', 'tukki', 'katiska', 'tolkki'].includes(id))
    return [id, id === 'tukki' ? 'boom' : 'duck'];
  if (id === 'jari' || id === 'suurhauki') return [id, 'boom'];
  if (id === 'kaksi') return [id, 'horn'];
  if (record || grams >= 5000) return ['record', 'boom'];
  if (combo >= 3 && combo % 3 === 0) return ['combo', 'horn'];
  return [id, ''];
}
