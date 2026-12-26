import { knowledge } from './knowledge.js';
import { detectSpecies, tripAnswer } from './trip.js';

const fold = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const moreFish = [
  [
    /\bkirjo(?:loh|loi)|\bkirre/,
    'Kirjolohi',
    'Kokeile istutuslammen rantapenkkaa tai tulo-ojan edustaa. Aloita pienellä lusikalla tai lipalla ja vaihtele vajotusaikaa heittojen välillä. Jos näet pintakäyntejä, kalasta heti pinnan alta.'
  ],
  [
    /\b(?:meri|jarvi)?lo(?:hi|hen|hta|hel|het)/,
    'Lohi',
    'Joella etsi virran saumoja ja monttujen yläreunoja. Kokeile lusikkaa tai perhoa viistosti alavirtaan ja anna sen kääntyä virran mukana. Tarkista lajia ja vesistöä koskevat rajoitukset ennen kalastusta.'
  ],
  [
    /\b(?:made\b|madet|mateen|madett|mateita)/,
    'Made',
    'Etsi hämärässä kivikkoisen matalikon ja syvemmän veden rajaa. Kokeile voimakastuoksuista kalansyöttiä pohjan tuntumassa. Tee välillä pieni nosto ja anna syötin levätä.'
  ],
  [
    /\blah(?:na|no)/,
    'Lahna',
    'Kokeile pehmeäpohjaisen lahden kasvuston reunaa. Säädä koho niin, että madonpala lepää pohjalla. Kun lahna nostaa syötin, koho saattaa nousta tai kääntyä kyljelleen.'
  ],
  [
    /\b(?:siika|siian|siial|siiko)/,
    'Siika',
    'Kokeile hiekan tai soran ja kivikon rajaa. Keväisessä rantapyynnissä kokeilisin pientä koukkua ja matoa pohjan lähellä. Heitä eri etäisyyksille, kunnes löydät kalojen kulkureitin.'
  ],
  [
    /\bharj(?:us|uk)|\bharri\b/,
    'Harjus',
    'Etsi kosken niskan matalaa virtaa ja kivien taakse syntyviä suojapaikkoja. Jos kala pintoo, tarjoa pientä pintaperhoa vapaasti virran mukana. Muuten kokeile uppoperhoa lähempää pohjaa.'
  ],
  [
    /\b(?:silakk|silak[ao])/,
    'Silakka',
    'Silakka liikkuu parvissa. Etsi syvän veden lähellä kulkevia parvia ja kokeile silakkalitkaa eri syvyyksillä. Kun löydät ottikerroksen, pidä paino siellä pienin rauhallisin nostoin.'
  ]
];

const feeding = {
  hauki:
    'Hauki väijyy etenkin pikkukaloja kasvuston suojasta. Kokeile paikallista saaliskalaa jäljittelevää shadia ja pysäytä se kasvuston aukossa.',
  kuha: 'Kuha syö esimerkiksi kuoretta, salakkaa ja pieniä ahvenia. Katso minkä kokoista pikkukalaa näkyy ja kokeile sen kokoista kapeaa jigiä.',
  ahven:
    'Pieni ahven syö muun muassa hyönteisten toukkia ja muita selkärangattomia. Isompi ahven jahtaa usein pikkukalaa. Kokeile ensin pientä kalajigiä ja vaihda toukkajäljitelmään, jos kala vain seuraa.',
  taimen:
    'Taimen syö hyönteisiä, äyriäisiä ja pikkukalaa. Joella kannattaa ensin katsoa, näkyykö pinnassa hyönteisiä tai pintovia kaloja.'
};

// Weighted nearest-neighbour classifier. Learn feature rarity from the example
// questions, not visitors' messages. Character n-grams handle Finnish inflections.
const common = new Set(
  (
    'ja etta tai kun jos eli haluun haluan kuinka koska mika miten missa milla mitka mist mista ' +
    'mita mitas mitenka millainen minkalainen minka saako voitko osaatko kertoa kerro joku mulle mina ' +
    'pitais pitaako pitaisi kannattaa sille olis olisi enta se sen ihan ei onko on en ole haluaisin saan ' +
    'siis kalaan kalan kalaa kala kalastus paras hyva hyvia sulla saada paljonko teen tehdaan teen ' +
    'voinko voiko saa auta kumpi josta jossa ostan jotain useita valitsen valita'
  ).split(' ')
);
function features(q) {
  const values = new Map();
  for (const word of q.split(' ')) {
    if (word.length < 3 || common.has(word)) continue;
    values.set(word, 1.25);
    const padded = '^' + word;
    for (const length of [3, 4]) {
      for (let i = 0; i + length <= padded.length; i++) {
        values.set('#' + padded.slice(i, i + length), length === 4 ? 1 : 0.65);
      }
    }
  }
  return values;
}

function fit(topics) {
  const documents = topics.flatMap((topic) =>
    topic.examples.map((example) => {
      const text = fold(example);
      return { topic, text, vector: features(text) };
    })
  );
  const counts = new Map();
  for (const { vector } of documents) {
    for (const f of vector.keys()) counts.set(f, (counts.get(f) || 0) + 1);
  }
  function normalize(vector) {
    let squared = 0;
    for (const [f, weight] of vector) {
      const value = weight * Math.log(1 + documents.length / (counts.get(f) || 2));
      vector.set(f, value);
      squared += value ** 2;
    }
    for (const [f, value] of vector) vector.set(f, value / Math.sqrt(squared));
    return vector;
  }
  for (const doc of documents) normalize(doc.vector);
  return (q) => {
    const query = normalize(features(q));
    const matches = [];
    for (const doc of documents) {
      if (doc.text === q) return { topic: doc.topic, confidence: 1 };
      let similarity = 0;
      for (const [f, weight] of doc.vector) similarity += weight * (query.get(f) || 0);
      if (similarity > 0.13) matches.push({ topic: doc.topic, similarity });
    }
    matches.sort((a, b) => b.similarity - a.similarity);
    const votes = new Map();
    for (const { topic, similarity } of matches.slice(0, 5)) {
      votes.set(topic, (votes.get(topic) || 0) + similarity ** 3);
    }
    const [topic, score] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
    return { topic, confidence: score ? Math.cbrt(score) : 0 };
  };
}

let predict;
const rules = 'https://kalastusrajoitus.fi/';
function important(q) {
  if (/jaihin|avantoon|hukkum|hukkua|hukku[nv]|putosi veteen|veden varaan|pelasta|hatatil/.test(q)) {
    return {
      answer:
        'Jos joku on nyt vaarassa Suomessa, soita heti 112. Kerro mitä on tapahtunut ja missä olet. Noudata hätäkeskuksen ohjeita.',
      href: 'https://112.fi/hatanumero112',
      locked: true
    };
  }
  if (
    /jaaturva|jaan vahv|jaalla turv|ter(as)?jaa|jaatilanne|jaanpaksu|jaa kest|kestaa.*jaa|kantaa.*jaa|jaan paksu|kuinka paksu.*jaa|jaa.*turvall|jaalle|jaan paalla|kairanreika.*turv/.test(
      q
    )
  ) {
    return {
      answer:
        'En voi arvioida jään kantavuutta tässä paikassa. Kalakeli tai pakkanen ei kerro, kestääkö jää. Jos olet epävarma, pysy rannalla.',
      href: 'https://viisaastivesilla.fi/jaalla/',
      locked: true
    };
  }
  if (
    /kalastonhoito|kalakort|kalastusmak|lup[aia]|luva[nlt]|luvi[lt]|luvat|kalastusoi|vapa.*maksu/.test(q)
  ) {
    return {
      answer:
        'Tarvittavat luvat riippuvat vesialueesta, pyyntitavasta ja kalastajasta. Tarkista kalastonhoitomaksu sekä kohteen lupaehdot Eräluvista ja paikalliset rajoitukset kartalta.',
      href: 'https://www.eraluvat.fi/kalastus',
      follow: 'Mistä tarkistan kalastusrajoitukset?',
      locked: true
    };
  }
  if (
    /alamit|ylamit|pyyntimit|rauhoi|rajoitu|\blaki\b|sallit|kiellet|kalastuskiel|saaliskiin|saa(n?ko)? .*kalastaa|saa(n?ko)? .*ottaa|saanko pitaa|voi(n?ko)? .*ottaa|voinko pitaa|kuinka (pitka|iso).*pitaa olla|lailli|pienin mitta/.test(
      q
    )
  ) {
    return {
      answer:
        'Tarkista vesialue kartalta ennen kalastusta. Laji, ajankohta ja pyyntitapa vaikuttavat rajoituksiin. Tarkista myös kohteen lupaehdot ja voimassa olevat pyyntimitat.',
      href: rules,
      locked: true
    };
  }
  if (
    /turvall|ukkos|myrsky|salamo|hatatil|hypoterm|kouk+u.*(?:sorm|iho|silma|kade|kasi|kateen|kasvo|jalka|jala)|myrkylli|syomakel|elohope|raaka.*kal|syoda|syotavaksi|ruokamyrky|haavassa|verenvuo/.test(
      q
    )
  ) {
    return {
      answer:
        'En voi arvioida turvallisuutta tämän keskustelun perusteella. Tarkista tilanne viranomaiselta ennen kuin toimit. Välittömässä hätätilanteessa soita paikalliseen hätänumeroon.',
      locked: true
    };
  }
}

export function respond(question, previous = {}, selection = {}) {
  const q = fold(question);
  const caution = important(q);
  if (caution) return caution;
  if (
    /^(moi+|mor[oje]+s?|terve|hei|heippa|moikka|heips|hello|mit[aes ]+kuuluu|mita osaat|kuka (sa |sina )?olet|apua|ohje)( voiks auttaa)?$/.test(
      q
    )
  ) {
    return {
      answer:
        'Moi! Voin auttaa paikan, välineiden ja tekniikan valinnassa. Jos olet jo hakenut kalakelin, voin vertailla ennusteen tunteja. Mitä kalaa haluaisit saada?',
      follow: 'Miten aloitan kalastuksen?',
      locked: true
    };
  }
  if (/^(kiitti|kiitos|kiitoksia|kiit.*paljon|jes|okei|ok|selva|hyva|thanks)$/.test(q))
    return {
      answer:
        'Kireitä siimoja! Jos kala vain seuraa viehettä, kerro miten uitit sitä, niin mietitään seuraava siirto.',
      locked: true
    };
  if (/saalisvir|kirja.*saali|jaka.*saali|julkaise.*kuva/.test(q))
    return {
      answer:
        'Avaa Saaliit ja kirjaudu sisään. Valitse uusi saalis, lisää kuva ja täydennä haluamasi tiedot. Tarkkaa ottipaikkaa ei tarvitse kertoa.',
      href: '/#saaliit',
      locked: true
    };
  if (/kalakisa|jarjesta.*kisa|kilpailu/.test(q))
    return {
      answer:
        'Avaa Kalakisa ja luo kisa porukallesi. Valitse kohdelaji ja tuloksen mittaustapa. Jaa kutsu vain osallistujille.',
      href: '/kisa/',
      locked: true
    };
  if (/fileoi|puhdistan kalan|perka[aun]|perkuu|savust|kypsen/.test(q)) {
    return {
      answer:
        'Kalan käsittelystä ruokaa varten minulla ei ole tarkistettua ohjetta. Voin neuvoa esimerkiksi kalan tunnistamisessa tai vapauttamisessa.',
      follow: 'Miten vapautan kalan?',
      locked: true
    };
  }
  if (/mita.*syo\b|ravinto|mita.*syovat|mita.*syokseen/.test(q) && !/milloin|\bei\b/.test(q)) {
    const diet = feeding[detectSpecies(question) || previous.species];
    if (diet)
      return {
        answer: diet,
        species: detectSpecies(question) || previous.species,
        topic: 'general',
        follow: 'Millainen viehe sopisi?'
      };
  }
  const other = moreFish.find(([pattern]) => pattern.test(q));
  if (other)
    return { answer: other[1] + ' · ' + other[2], follow: 'Mistä tarkistan kalastusrajoitukset?' };
  predict ??= fit(knowledge);
  const { topic, confidence } = predict(
    q
      .replace(/miksei|miks ei/g, 'miksi ei')
      .replace(/\bnyt\b|\bollenkaan\b/g, '')
      .replace(/ +/g, ' ')
      .trim()
  );
  const species = detectSpecies(question);
  const specific =
    /solmu|peruk|tapsi|siima|kela|jarru|vapa\b|jigipaa|virveli|kaiku|haavi|irrota|vapaut|kouk|karka|karku|perho|drop shot|morri|tasur|riga|pohja.*kiinni|kiinni pohja|jaa.*pohjaan|ei syo|ei ota|ei nappaa|seuraa.*viehe/.test(
      q
    );
  const match = () => ({
    answer: topic.answer,
    href: topic.href,
    follow: topic.follow,
    species: species || previous.species,
    skill: topic.id
  });
  if (
    confidence === 1 ||
    (specific && confidence >= 0.21) ||
    (topic?.id === 'tyhja' && /(?:miksei|ei|eivat) .*?(?:syo|pure|ota|nappaa)/.test(q))
  )
    return match();
  const target = species || previous.species;
  if (/tunnist|tuntomer|erot[ta]|mita eroa/.test(q) && (species || /kala/.test(q))) {
    const names = {
      hauki: 'Hauella on pitkä, litteä kuono ja yksi selkäevä aivan pyrstön lähellä.',
      kuha: 'Kuhalla on kaksi erillistä selkäevää, suuret silmät ja selvästi erottuvat kulmahampaat.',
      ahven:
        'Ahvenen kyljissä näkyy yleensä tummia pystyraitoja. Vatsan evät ovat usein punertavat ja ensimmäisen selkäevän takareunassa on tumma täplä.',
      sarki: 'Särjellä on hopeiset kyljet, punertava silmä ja usein punertavat alaevät.'
    };
    const ids = [
      ...new Set(
        q
          .split(' ')
          .map(detectSpecies)
          .filter((id) => names[id])
      )
    ];
    if (ids.length)
      return {
        answer: ids.map((id) => names[id]).join(' '),
        species,
        follow: 'Mistä tarkistan kalastusrajoitukset?'
      };
  }
  if (target && /vetouist|uistell|uistel[eu]/.test(q)) {
    const guide = ['hauki', 'kuha', 'ahven'].includes(target)
      ? '/' +
        target.replace('hauki', 'hauen').replace('kuha', 'kuhan').replace('ahven', 'ahvenen') +
        '-vetouistelu.html'
      : '/kalastusoppaat.html';
    const tip = {
      kuha: 'Aloita kuhan vetouistelu hämärässä kapealla vaapulla penkan yläreunalta.',
      hauki: 'Aloita hauen uistelu puruperukkeella ja leveäuintisella vaapulla kasvuston ulkoreunalta.',
      ahven: 'Vedä pientä vaappua lähellä parven uintisyvyyttä.'
    };
    return {
      answer:
        (tip[target] || 'Kokeile ensin pientä vaappua.') +
        ' Varmista veneen vieressä, että vaappu ui suoraan. Tee loivia kaarroksia ja huomaa, tulevatko tärpit hitaammalta sisä- vai nopeammalta ulkokaarelta.',
      href: guide,
      species: target,
      follow: 'Miten saan vaapun syvemmälle?'
    };
  }
  if (target && /jigi.*koko|kokoi.*jig|pit[kua].*jig|montako sent/.test(q)) {
    const size = { ahven: '5–8 cm', kuha: '8–12 cm', hauki: '12–18 cm' }[target];
    if (size)
      return {
        answer:
          'Kokeile ensin ' +
          size +
          ' pitkää jigiä. Sovita koko näkyviin pikkukaloihin. Jos saat vain pyrstötärppejä, kokeile hieman lyhyempää runkoa.',
        species: target,
        follow: 'Minkä painoinen jigipää?'
      };
  }
  const trip = tripAnswer(question, previous, selection);
  if (
    trip &&
    (species || previous.species || trip.topic?.startsWith('forecast') || trip.href || confidence < 0.3)
  ) {
    return { ...trip, locked: trip.topic?.startsWith('forecast') || trip.href === '/#merikartta' };
  }
  if (confidence >= 0.33) return match();
  if (trip) return trip;
  if (species)
    return {
      answer: 'Tarkennatko, kiinnostaako sinua kalapaikka, viehe vai syöntiaika?',
      species,
      follow: 'Millainen viehe sopisi?',
      unknown: true
    };
  return {
    answer:
      'En tunnistanut aihetta riittävän hyvin. Kokeile kertoa, mitä kalaa tavoittelet tai mikä kalastuksessa tökkii. Voit kysyä vaikka ”Miksi jigi jää pohjaan?”',
    follow: 'Miksi jigi jää pohjaan?',
    unknown: true
  };
}
