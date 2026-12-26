import { CITY_FISHING_SPOTS } from '../data/city-spots.js';
import { LOCATIONS } from '../data/locations.js';
import { LURES_TRANS } from '../data/lures.js';
import { FISH_INFO_TRANS, FISH_SEASONS_TRANS } from '../data/seasons.js';
import { scoreForHour } from '../forecast/score.js';

const fish = FISH_INFO_TRANS.fi;
const fold = (text) => String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const speciesPatterns = {
  hauki: /\bhau(?:ki|kea|e(?:n|ll|lt|ss|st|t\b)|ill|iss)/,
  kuha: /\bkuh(?:a|i(?:a|lle|sta|n\b))/,
  ahven: /\b(?:ahven(?!anmaa)|affen|appura)/,
  taimen: /\b(?:meri|jarvi)?taime/,
  sarki: /\bsar(?:ki|kea|je(?:n|ll|lt|ss|st|t\b))/,
  karppi: /\bkarp[pi]/,
  monni: /\bmonn[iy]/,
  mustebassi: /\b(?:mustebass|isosuuahve|black bass)/,
  barbo: /\b(?:barbo|luciobarbus)/
};

export function detectSpecies(question) {
  const q = fold(question);
  return Object.keys(speciesPatterns).find((id) => speciesPatterns[id].test(q));
}

// Use the site's spot directory, never inferred fish populations or exact GPS points.
const aliases = { helsingi: 'helsinki', turu: 'turku', lahde: 'lahti', paijantee: 'paijanne' };
const placeNames = new Set(LOCATIONS.flatMap((loc) => fold(loc.name).split(/ - | \/ /)));
function placeWord(word) {
  if (placeNames.has(word)) return word;
  const stem = word.replace(/(?:ssa|sta|lla|lta|lle|n)$/, '');
  if (Object.hasOwn(aliases, stem)) return aliases[stem];
  if (placeNames.has(stem)) return stem;
  if (stem.endsWith('e') && placeNames.has(stem.slice(0, -1))) return stem.slice(0, -1);
  const lake = stem
    .replace(/jarve$/, 'jarvi')
    .replace(/vede$/, 'vesi')
    .replace(/mere$/, 'meri');
  return placeNames.has(lake) ? lake : null;
}

function spotTip(species, place, loc) {
  const city = place
    ? Object.keys(CITY_FISHING_SPOTS).find((key) => fold(key).split(' - ')[0] === place)
    : loc?.name;
  const spot = CITY_FISHING_SPOTS[city]?.find(
    (s) => !species || speciesPatterns[species].test(fold(s.note))
  );
  if (!spot) return '';
  return (
    'FastFishingin paikkalistalta löytyy ' +
    spot.name +
    ' (' +
    city.split(' - ')[0] +
    '). Tarkista kohteen kalastusrajoitukset ennen lähtöä.'
  );
}

const seasons = [
  /keva|maalisk|huhtik|toukok/,
  /kesa|heinak|elokuu/,
  /syks|syys|lokak|marrask/,
  /talv|jouluk|tammik|helmik/
];
const ice = {
  ahven:
    'Kokeile kivikon tai syvänteen reunaa. Aloita pienellä pystypilkillä pohjan läheltä, pidä taukoja ja nosta pilkkiä vähitellen väliveteen. Vaihda morriin, jos saat vain varovaisia hipaisuja.',
  kuha: 'Etsi kovapohjaisen harjanteen kylkeä. Nosta tasapainopilkkiä hitaasti pohjan läheltä ja pysäytä se välillä kokonaan. Kokeile samaa reunaa uudelleen iltapäivän hämärtyessä.',
  hauki:
    'Aloita kasvuston aukosta tai penkan yläreunalta. Uita isoa tasapainopilkkiä rauhallisin nostoin ja anna sen pysähtyä nostojen välissä. Käytä puruperuketta.',
  sarki:
    'Kokeile toukalla syötitettyä pientä morria aivan pohjan yläpuolella. Pidä vapa herkkänä ja kokeile myös pitkiä pysäytyksiä.'
};
const depth = {
  hauki:
    'Käy ensin läpi kasvuston ulkoreuna 1–3 metrissä. Jos pintavesi on lämmintä, siirry penkan syvemmälle puolelle ja kokeile seuraavaa syvyyskerrosta.',
  kuha: 'Kokeile päivänvalossa 4–8 metrin penkkaa. Hämärässä etsi ensin 2–5 metrin reunaa. Jos näet pikkukalaa välivedessä, uita viehettä parven korkeudella.',
  ahven:
    'Kokeile kivikon tai kasvuston reunaa 2–7 metrissä. Etsi myös välivedestä, jos pikkukaloja näkyy pinnan lähellä.'
};
const shore = {
  ahven:
    'Kokeile ensin laiturin varjopuolta, kivikon ulkoreunaa ja ruovikon aukkoja. Heitä pieni jigi viuhkana rannansuuntaisesti ennen pitkiä heittoja ulos. Jos pinnassa käy pikkukala, kokeile lippaa heti parven vierestä.',
  hauki:
    'Etsi rannalta paikka, josta pääset heittämään lumpeikon tai ruovikon reunaa pitkin. Käy läpi myös kasvuston aukot. Uita lusikkaa rauhallisesti ja käytä puruperuketta.',
  kuha: 'Etsi rannalta jyrkästi syvenevä kivikkoinen kohta tai salmen reuna. Heitä jigi penkan yli ja tunnustele, missä pohja alkaa nousta. Illalla kokeile myös aivan rannan tuntumasta.'
};
const evening = {
  kuha: 'Illalla kokeilisin ensin 10–12 cm jigiä penkan reunalla. Kun hämärtää, vaihda matalalla uivaan kapeaan vaappuun ja kelaa hitaasti matalikon reunaa pitkin.',
  hauki:
    'Kokeile iltahämärässä matalalla uivaa shadia kasvuston reunalla. Anna sen vajota hetkeksi aukkojen kohdalla. Käytä puruperuketta.',
  ahven:
    'Illalla kokeile 5–7 cm jigiä tai pientä lippaa. Jos pikkukalaparvi rikkoo pintaa, heitä parven ohi ja kelaa sen laitaa pitkin.'
};
const method = {
  hauki:
    'Heitä kasvuston reunaa pitkin ja pysäytä viehe aukkojen kohdalla. Jos hauki vain seuraa, vaihda heittokulmaa ja pidennä taukoa.',
  kuha: 'Heitä penkan poikki. Anna jigin vajota pohjaan ja kelaa pari kierrosta. Seuraa siimaa vajotuksen aikana, sillä tärppi voi näkyä pelkkänä siiman löystymisenä.',
  ahven:
    'Heitä jigi kivikon reunalle ja pomputa sitä lyhyin nostoin. Kun saat tärpin, heitä heti uudestaan samaan suuntaan ja samaan syvyyteen.',
  taimen:
    'Heitä viistosti virran poikki ja anna vieheen ajautua virtasauman läpi. Kokeile seuraavalla heitolla eri kulmaa ennen kuin vaihdat viehettä.',
  sarki:
    'Aloita pienellä madonpalalla koho-ongessa. Säädä syötti ensin lähelle pohjaa ja nosta sitä vähitellen, kunnes löydät parven.'
};

// Avoid passing off the last selected forecast as a new location.
function otherPlace(q, places, loc) {
  const selected = fold(loc?.name || '');
  if (places.some((place) => !selected.includes(place))) return true;
  return q
    .split(/[^a-z]+/)
    .some(
      (w) =>
        /(?:ssa|sta|lla|lta)$/.test(w) &&
        w.length > 4 &&
        !/^(?:aamu|illa|ilta|paiva|yo|taalla|huomen|nykyise|valitu|keli|mittari|kelimittari|kalakelimittari|mere|jarve|ranna|venee|kala|syonni|ennuste|saa|vede|mista|missa|milla|parasta)/.test(
          w
        ) &&
        !detectSpecies(w) &&
        !selected.includes(w.replace(/(?:ssa|sta|lla|lta)$/, '')) &&
        !placeWord(w)
    );
}

// Meter hours are ISO strings in the forecast location's civil time. Compare
// date and hour in that same zone, including when a visitor is abroad.
function forecast(q, selection, species, places, now, period) {
  const { lastWeatherData: data, lastLocForDaily: loc, dayView, selectedDayKey } = selection;
  const h = data?.hourly;
  const message = {
    href: '/#keli',
    species,
    topic: 'forecast/' + period,
    follow: 'Millainen viehe sopisi?'
  };
  const reselect =
    'Valitse paikka ja laji Keli-sivulla ja odota ennusteen latautumista. Kysy sitten uudestaan, niin vertailen tuntiennusteita.';
  if (
    !loc?.name ||
    !Array.isArray(h?.time) ||
    !Array.isArray(data.daily?.time) ||
    !Array.isArray(data.daily.sunrise) ||
    !Array.isArray(data.daily.sunset) ||
    data.stale ||
    (Number.isFinite(data.fetchedAt) && now - data.fetchedAt > 6 * 3600000)
  ) {
    return { ...message, answer: reselect };
  }
  if (otherPlace(q, places, loc)) {
    return { ...message, answer: 'Käytössä on vain paikan ' + loc.name + ' ennuste. ' + reselect };
  }
  let localNow;
  try {
    localNow = new Intl.DateTimeFormat('sv-SE', {
      timeZone: data.timezone || 'Europe/Helsinki',
      dateStyle: 'short',
      timeStyle: 'short',
      hourCycle: 'h23'
    })
      .format(now)
      .replace(' ', 'T');
  } catch {
    return { ...message, answer: reselect };
  }
  const today = localNow.slice(0, 10);
  const tomorrow = new Date(Date.parse(today + 'T12:00Z') + 86400000).toISOString().slice(0, 10);
  const day = period === 'tomorrow' ? tomorrow : period === 'today' ? today : dayView && selectedDayKey;
  const start = localNow.slice(0, 13);
  const end = new Date(Date.parse(start + ':00Z') + 86400000).toISOString().slice(0, 13);
  const current = /\bnyt\b|talla hetkella/.test(q) && !/milloin|paras|monelta/.test(q);
  let best;
  for (const [i, time] of h.time.entries()) {
    if (typeof time !== 'string' || !Number.isFinite(Date.parse(time))) continue;
    const hour = time.slice(0, 13);
    if (hour < start || (current && hour !== start) || (day ? !time.startsWith(day) : hour >= end))
      continue;
    const n = Number(hour.slice(-2));
    if ((q.includes('aamu') && (n < 5 || n >= 12)) || (/ilta|illall/.test(q) && n < 18)) continue;
    if (
      ![
        h.pressure_msl?.[i],
        h.pressure_msl?.[Math.max(0, i - 6)],
        h.temperature_2m?.[i],
        h.wind_speed_10m?.[i],
        h.cloud_cover?.[i]
      ].every(Number.isFinite)
    )
      continue;
    const point = scoreForHour(data, i, species, loc);
    if (!best || point.score > best.score) best = point;
  }
  if (!best)
    return {
      ...message,
      answer: 'Pyydetylle ajalle ei ole enää käytettävissä tuntiennustetta. ' + reselect
    };
  const d = best.localTime;
  const time =
    Number(d.slice(8, 10)) + '.' + Number(d.slice(5, 7)) + '. klo ' + d.slice(11, 16).replace(':', '.');
  const value = (n) => n.toLocaleString('fi-FI', { maximumFractionDigits: 1 });
  const name = species === 'taimen' ? 'Taimen' : fish[species].title;
  return {
    ...message,
    answer:
      loc.name +
      ' · ' +
      name +
      '\n' +
      (current ? 'Nykyinen tunti' : 'Vertailun paras tunti alkaa') +
      ' ' +
      time +
      ' paikallista aikaa. ' +
      'Kalakelipisteet ' +
      best.score +
      '/100. Ilma ' +
      value(best.temp) +
      ' °C, tuuli ' +
      value(best.wind) +
      ' m/s ja pilvisyys ' +
      Math.round(best.cloud) +
      ' %. Pisteet kuvaavat olosuhteita, eivät saalisvarmuutta.'
  };
}

export function tripAnswer(question, previous = {}, selection = {}, now = Date.now()) {
  const q = fold(question).trim();
  const explicit = detectSpecies(q);
  const species =
    explicit || [previous.species, selection.lastSpeciesForDaily].find((id) => Object.hasOwn(fish, id));
  const prior = previous.topic || '';
  const followUp =
    /^(?:enta|entas|mites|mitenkas|miten olisi|entapa|mitas)\b/.test(q) || !q.includes(' ');
  const condition = /same|sume|tumma|ruskea|mutai/.test(q)
    ? 'murky'
    : /kirkk?a|selke/.test(q)
      ? 'clear'
      : /kylm|viile/.test(q)
        ? 'cold'
        : '';
  const season = seasons.findIndex((pattern) => pattern.test(q));
  const places = q
    .split(/[^a-z]+/)
    .map(placeWord)
    .filter(Boolean);
  const lure =
    /vieh[eat]|uistin|uistim|syott|mita heit/.test(q) ||
    (explicit && /\bmilla\b/.test(q)) ||
    (previous.species && /milla varill|minka varin/.test(q));
  const where =
    /\b(mista|missa|minne|mihin|milla alue|mist)\b|kalapaik|paikk[aoi]|loyda|loyta|etsi[na]/.test(q);
  const when = /milloin|millon|monelta|mihin aikaan|paras aika|syontia|kellonai|\byolla\b/.test(q);
  const live =
    /kalakeli|ennuste|saa tanaan|kannattaako lahtea|lahtisin kalaan/.test(q) ||
    (places.length && /\bkeli\b/.test(q)) ||
    (/\b(tanaan|tana iltana|nyt|huomenna|huomis\w*)\b/.test(q) &&
      /kala|syo|tuul|saa|keli|tarp|nappa|lahte/.test(q)) ||
    (prior.startsWith('forecast') && followUp) ||
    (previous.species && followUp && /huomen|tanaan/.test(q));
  if (!explicit && !live && !/kala|syonti|vieh|uisti[nm]/.test(q)) {
    if (
      !previous.species ||
      (!followUp &&
        !lure &&
        !/kellonai|yolla|syvyy|syval|pilki/.test(q) &&
        !/^(?:mista etsia|mista sita|missa se|mihin aikaan|milloin se|monelta|kuinka syva|miten sita)/.test(
          q
        ))
    )
      return null;
  }
  let topic;
  if (/pilk[kie]|jaan alta|jaan alla|jaalta/.test(q)) topic = 'ice';
  else if (/avove|sula/.test(q)) topic = season === 3 ? 'lure/cold' : 'how';
  else if (/syvy|syva|metri/.test(q)) topic = 'depth';
  else if (
    lure ||
    (condition && (explicit || followUp || prior.startsWith('lure'))) ||
    (explicit && /vari|jigi|jigaa|vaappu|lusikka|lippa/.test(q))
  ) {
    topic = 'lure/' + (condition || (/\b(?:ilta|illall|hamar)/.test(q) ? 'evening' : ''));
  } else if (season >= 0 && (explicit || previous.species)) topic = 'season/' + season;
  else if (when || live) {
    const period = /huomen|huomis/.test(q)
      ? 'tomorrow'
      : /tanaan|tana iltana|\bnyt\b/.test(q)
        ? 'today'
        : prior.startsWith('forecast/') && followUp
          ? prior.split('/')[1]
          : 'selected';
    if (live || (when && selection.lastWeatherData)) {
      if (!species)
        return {
          answer:
            'Mille kalalle haetaan sopivaa aikaa? Valitse paikka ja laji Keli-sivulla, jotta voin verrata tunteja.',
          href: '/#keli',
          follow: 'Milloin kuha syö?',
          topic: 'forecast/' + period
        };
      return forecast(q, selection, species, places, now, period);
    }
    topic = 'when';
  } else if (/rannal|rannas/.test(q) && (explicit || previous.species)) topic = 'where/shore';
  else if (where) topic = 'where';
  else if (explicit && /miten|kuinka|tekniik|pyyt|pyyd|kalast|saan/.test(q)) topic = 'how';
  else if (explicit && followUp) topic = prior || 'general';
  else if (explicit && /kerro|vink|neuvo|kala|haluan|lahden/.test(q)) topic = 'general';
  else return null;

  const spot =
    topic.startsWith('where') &&
    spotTip(
      species,
      places[0],
      otherPlace(q, places, selection.lastLocForDaily) ? undefined : selection.lastLocForDaily
    );
  if (!species) {
    if (spot) return { answer: spot, href: '/#merikartta', follow: 'Mistä etsin ahventa?', topic };
    if (!/kala|vieh|uisti/.test(q)) return null;
    return {
      answer:
        'Mitä kalaa tavoittelet? Voin tarkentaa neuvoa esimerkiksi hauelle, kuhalle tai ahvenelle.',
      topic,
      follow: 'Entä ahven?'
    };
  }
  const info = fish[species];
  const result = {
    species,
    topic,
    href: '/#uistimet/' + species,
    follow: 'Mistä sitä kannattaa etsiä?'
  };
  const title = species === 'taimen' ? 'Taimen' : info.title;
  const reply = (answer, extra = {}) => ({ ...result, answer: title + ' · ' + answer, ...extra });
  if (topic === 'ice' || (topic === 'season/3' && ice[species])) {
    return reply(
      ice[species]
        ? 'Pilkille sopiva lähtökohta. ' + ice[species]
        : FISH_SEASONS_TRANS.fi[species][3].text,
      { href: '/pilkki.html', follow: 'Entä avovedellä?' }
    );
  }
  if (topic.startsWith('season/'))
    return reply(FISH_SEASONS_TRANS.fi[species][Number(topic.slice(-1))]?.text || info.when);
  if (topic.startsWith('lure/')) {
    if (topic === 'lure/evening' && evening[species]) return reply(evening[species]);
    const options = LURES_TRANS.fi[species];
    const choice = options[topic.split('/')[1]];
    if (!choice && /vari/.test(q))
      return reply(
        'Kirkkaassa vedessä kokeile tätä. ' +
          options.clear.desc +
          ' Jos vesi on sameaa, vaihda tyyliä. ' +
          options.murky.desc
      );
    const answer = choice
      ? choice.desc + (species === 'hauki' ? ' Käytä puruperuketta.' : '')
      : info.start + (method[species] ? ' ' + method[species] : '');
    return reply(answer, { follow: choice ? 'Mistä sitä kannattaa etsiä?' : 'Entä sameassa vedessä?' });
  }
  if (topic === 'when') return reply(info.when, { follow: 'Millainen viehe sopisi?' });
  if (topic.startsWith('where') || topic === 'depth') {
    const tip = topic === 'depth' ? depth[species] : topic === 'where/shore' && shore[species];
    return reply((tip || info.where) + (spot ? ' ' + spot : ''), {
      href: '/#merikartta',
      follow: 'Millainen viehe sopisi?'
    });
  }
  if (topic === 'how')
    return reply(info.start + (method[species] ? ' ' + method[species] : ' ' + info.where));
  return reply(info.where + ' ' + info.start, { follow: 'Milloin se syö?' });
}
