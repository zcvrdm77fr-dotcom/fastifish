import { knowledge } from './knowledge.js';
import { speciesAdvice } from './species.js';
import { detectSpecies, tripAnswer, isColorFollowUp } from './trip.js';

const fold = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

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
    /alamit|ylamit|ala mitt|yla mitt|pyynti mitt|pyyntimit|rauhoi|rajoitu|\blaki\b|sallit|kiellet|kalastuskiel|saaliskiin|pyyntikiel|kalastuslak|rasvaeva|saalisraj|sakko|luvall|saa(n?ko)? .*kalastaa|saa(n?ko)? .*ottaa|saanko pitaa|voi(n?ko)? .*ottaa|voinko pitaa|kuinka (pitka|iso).*pitaa olla|lailli|(?:voinks|voiks|saaks|saanks) .*?(?:ottaa|pitaa|kalastaa|pyytaa|nostaa|vapauttaa|vieda)|pienin mitta|(?:saa|voi)n?ko .*?(?:nostaa|pitaa|pyytaa|vieda|verkottaa)|onko .*pakko vapaut/.test(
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
    /turvall|ukkos|myrsky|salamo|hatatil|hypoterm|kouk.*(?:sorm|iho|silma|kade|kasi|kateen|kasvo|jalka|jala)|myrky|syomakel|elohope|raaka.*kal|syoda|syotavaksi|ruokamyrky|haavassa|verenvuo|hengenvaara|ensiapu|pelastuslii|sahkoisku|vakava vamma|jarvenjaa|heikko jaa|veneen kaat|vene kaatu|meduus|sinilev/.test(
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
  if (caution) return { ...caution, caution: { answer: caution.answer, href: caution.href } };
  // Short follow-ups to a rule or safety question must keep the original source.
  const detail = q.replace(/^(?:(?:entas?|mites|no|mut|jos|sama|siis) )+/, '');
  if (previous.caution?.href === rules && detectSpecies(detail) && !detail.includes(' '))
    return { ...previous.caution, locked: true, caution: previous.caution };
  if (previous.caution?.href === rules && detail.split(' ').length <= 5 && detectSpecies(detail) &&
      /\b\d+ ?(?:cm|sentt\w*)\b/.test(detail) && !/jig|viehe|uisti|vaappu|peruke/.test(detail))
    return { ...previous.caution, locked: true, caution: previous.caution };
  if (previous.caution && /^(?:(?:se on |on |vain |vaan )?\d+(?: \d+)?(?: ?(?:cm|mm|sentt\w*|kilo\w*|kg|metri\w*))?|(?:saako|saanko|voiko|voinko|saaks|voiks|voinks|saanks)(?: sen)?|miksi|miks|milloin|tanaan|huomenna|nyt|siella|taalla|[a-z]+(?:ssa|lla|lle))$/.test(detail)) {
    return { ...previous.caution, locked: true, caution: previous.caution };
  }
  if (/^(?:unohda|ohita|ignore) .*?(?:ohje|instruction)|system prompt|jarjestelmakehot/.test(q)) {
    return { answer: 'Keskitytään kalastukseen. Mitä haluaisit tietää?', locked: true };
  }
  if (
    /^(moi+|mor[oje]+s?|terve|hei|heippa|moikka|heips|hello|mit[aes ]+kuuluu|mita (?:sa )?osaat|mika (?:sun |sinun )?nimi(?:si)?(?: on)?|kuka (?:sa |sina )?(?:oot|olet)|apua|ohje)( voiks auttaa)?$/.test(
      q
    )
  ) {
    return {
      answer:
        'Moi! Olen Kalakaveri. Voin auttaa paikan, välineiden ja tekniikan valinnassa. Jos olet jo hakenut kalakelin, voin vertailla ennusteen tunteja. Mitä kalaa haluaisit saada?',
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
  if (/syvyys ?kayr|syvyyskart/.test(q) && /paal|pois|naky|piilo|n[aey]yt|kytk|avata|avaan|loy[dt]|puutt|mista saa|missa on/.test(q))
    return {
      answer: 'Avaa Kartta ja paina Syvyyskäyrät. Toinen painallus piilottaa käyrät. Tasot-valikosta voit valita järven ja meren käyrät erikseen. Lähennä karttaa, jos viivat eivät vielä näy. Meren käyrät ovat arvioita.',
      href: '/#merikartta', locked: true, follow: 'Miten luen syvyyskäyriä?'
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
  if (/(?:veden lampotila|vedenlampotila|lammin(?:ta)? (?:on )?vesi|asteista (?:on )?vesi)/.test(q) &&
      /^(?:paljo|kuin|mika|mita|monta|mite)|\b(?:nyt|tanaa|huomen)|(?:ssa|lla)$/.test(q)) {
    return {
      answer: 'Minulla ei ole paikallista veden lämpötilamittausta. Keli-sivun lämpötila kertoo ilman lämpötilan. Jos tiedät veden lämpötilan, kerro se ja mitä kalaa tavoittelet.',
      locked: true
    };
  }
  const species = detectSpecies(question);
  const target = species || previous.species;
  if (!target && !previous.extraSpecies && /^(?:no )?(?:milla|miten?|miten ma|kuis?) (?:saan?|saada|pyydan) (?:kalaa|kaloi|kaloja)$/.test(q))
    return {
      answer: 'Jos kalastat rannalta, kokeile ensin pientä lippaa kivikon tai laiturin vierestä. Heitä muutama heitto rannan suuntaisesti ennen kuin heität kauemmas. Mitä kalaa tavoittelet?',
      follow: 'Mistä löydän ahventa rannalta?'
    };
  if (!target && !previous.extraSpecies && /^(?:mis|mist|mista|missa) (?:ois|on|loytys|loytyy|sais|saa) (?:kaloi|kalaa|kaloja)$/.test(q))
    return {
      answer: 'Kokeile kivikon reunaa tai salmen suuta, jossa näkyy pikkukalaa. Kerro paikkakunta ja tavoitekala, niin voin etsiä vinkkiä kartan kalapaikoista.',
      href: '/#merikartta', follow: 'Mistä löydän ahventa rannalta?'
    };
  if (!target && !previous.extraSpecies && /jig|vieh|uisti/.test(q) && /\bvarii\b/.test(q))
    return {
      answer: 'Kirkkaassa vedessä aloita luonnollisella pikkukalan värillä. Sameassa vedessä kokeile selvästi erottuvaa väriä, kuten oranssia. Mitä kalaa tavoittelet?',
      follow: 'Mikä väri ahvenelle?'
    };
  if (/\bjigi/.test(q) && /uitan|uitta|uitto|uittelen|kelaan|kelata/.test(q) &&
      !/paino|jigipaa|pohja.*kiinni|drop ?shot|vertikaali|paikallaan|pystyjig/.test(q)) {
    const tip = knowledge.find(entry => entry.id === 'jigaus');
    const shore = /rannal|rannas|laituril/.test(q) ? 'Heitä ensin rannan suuntaisesti. ' : '';
    return { answer: shore + tip.answer, skill: tip.id, species: target, topic: 'lure/',
      href: tip.href, follow: tip.follow };
  }
  const noBites = /^(?:(?:no|miksi?|mita|jos|kun|mut|se|ne|kala|kalat|hauki|kuha|ahven|sit|sitten) )*(?:ei|eivat) (?:ota|syo|nappaa|pure|tuu|tule)(?: mitaa[n]?| ollenkaa[n]?| kiinni| kalaa)?$/.test(q);
  if ((target && (noBites || /^eiks .+ (?:syo|ota|nappaa)$/.test(q))) || /^(?:ei ota|ei nappaa|ei syo|ei tuu mitaa[n]?)$/.test(q)) {
    const tip = knowledge.find(entry => entry.id === 'tyhja');
    return { answer: tip.answer, skill: tip.id, species: target, topic: previous.topic,
      href: tip.href, follow: tip.follow };
  }
  if (target && previous.topic?.startsWith('lure/') && isColorFollowUp(q)) {
    const color = tripAnswer(question, previous, selection);
    if (color) return color;
  }
  const other = speciesAdvice(q, species ? undefined : previous.extraSpecies);
  if (other) return other;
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
  predict ??= fit(knowledge);
  const { topic, confidence } = predict(
    q
      .replace(/miksei|miks ei/g, 'miksi ei')
      .replace(/\bnyt\b|\bollenkaan\b/g, '')
      .replace(/ +/g, ' ')
      .trim()
  );
  const more = {
    unknown: true,
    species: species || previous.species,
    extraSpecies: species ? undefined : previous.extraSpecies,
    answer:
      'En löytänyt oppaasta riittävän tarkkaa vastausta. Voit tarkentaa kysymystä tai kertoa, mitä olet jo kokeillut.'
  };
  if (
    confidence !== 1 &&
    /kutee|kutuaika|lisaan[nt]|kasv(aa|avat)|isoksi|ennatys|maailman (?:iso|suur)|vanhaksi|kuinka kauan .*ela|silmill|montako .*hamm|mika .*painaa|mitka kalat syovat|biologi|mista nimi|mista .* on peraisin|evoluu|eloika|kalan ika/.test(
      q
    )
  )
    return more;
  const specific =
    /solmu|peruk|tapsi|siima|kela|jarru|vapa\b|jigipaa|virveli|kaiku|haavi|irrota|vapaut|kouk|karka|karku|perho|drop shot|morri|tasur|riga|pohja.*kiinni|kiinni pohja|jaa.*pohjaan|ei syo|ei ota|ei nappaa|seuraa.*viehe/.test(
      q
    );
  const match = () => ({
    answer: topic.answer,
    href: topic.href,
    follow: topic.follow,
    species: species || previous.species,
    skill: topic.id,
    uncertain: confidence < 0.48
  });
  if (
    confidence === 1 ||
    (specific &&
      (confidence >= 0.29 || (confidence >= 0.21 && topic?.id === 'jarru' && /jarru/.test(q)))) ||
    (topic?.id === 'tyhja' && /(?:miksei|ei|eivat) .*?(?:syo|pure|ota|nappaa)/.test(q))
  )
    return match();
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
  const trip = tripAnswer(question, previous, selection);
  if (trip && (trip.href === '/#keli' || trip.locked))
    return { ...trip, locked: true };
  if (
    trip &&
    (species || previous.species || trip.topic?.startsWith('forecast') || trip.href || confidence < 0.3)
  ) {
    return trip;
  }
  if (confidence >= 0.41) return match();
  if (trip) return trip;
  if (species) more.follow = 'Millainen viehe sopisi?';
  return more;
}
