import assert from 'node:assert/strict';
import test from 'node:test';
import { detectSpecies, tripAnswer } from '../web/chat/trip.js';

const now = Date.parse('2026-07-14T06:10:00+03:00');
function meter() {
  const days = ['2026-07-14', '2026-07-15'];
  return {
    lastSpeciesForDaily: 'kuha',
    lastLocForDaily: { name: 'Turku - Aurajoki / Saaristomeri', lat: 60.45, lon: 22.26 },
    lastWeatherData: {
      timezone: 'Europe/Helsinki',
      fetchedAt: now,
      hourly: {
        time: [
          days[0] + 'T03:00+03:00',
          days[0] + 'T06:00+03:00',
          days[0] + 'T20:00+03:00',
          days[1] + 'T09:00+03:00'
        ],
        pressure_msl: [1010, 1010, 1010, 1010],
        temperature_2m: [16, 17, 18, 19],
        wind_speed_10m: [3, 0, 3, 4],
        cloud_cover: [90, 5, 85, 80]
      },
      daily: {
        time: days,
        sunrise: days.map((day) => day + 'T04:30+03:00'),
        sunset: days.map((day) => day + 'T21:15+03:00')
      }
    }
  };
}

test('Finnish inflections and words that look like fish names', () => {
  for (const [q, id] of Object.entries({
    hauelle: 'hauki',
    haukea: 'hauki',
    hauen: 'hauki',
    kuhalle: 'kuha',
    kuhia: 'kuha',
    ahvenia: 'ahven',
    särkeä: 'sarki',
    särjelle: 'sarki',
    meritaimenta: 'taimen',
    Ahvenanmaalla: undefined,
    kuhina: undefined,
    kalastus: undefined,
    lohi: undefined,
    kirjolohelle: undefined,
    made: undefined,
    siika: undefined
  }))
    assert.equal(detectSpecies(q), id, q);
});

test('species, water conditions and gear carry over, general questions do not', () => {
  const first = tripAnswer('Mikä viehe hauelle kirkkaassa vedessä?');
  assert.match(first.answer, /vaappu/);
  assert.match(first.answer, /puruperuke/);
  const second = tripAnswer('Entä kuha?', first);
  assert.match(second.answer, /helmiäisvalkoinen/);
  assert.match(tripAnswer('Entä sameassa?', second).answer, /keltainen/);
  assert.match(tripAnswer('Miten kalastan ahventa?', second).answer, /kivikon/);
  assert.match(tripAnswer('Mitä väriä hauelle?').answer, /hopea/);
  assert.match(tripAnswer('Kuinka syvältä löydän kuhaa?').answer, /4–8/);
  for (const q of [
    'Miten sidon solmun?',
    'Miten valitsen jigipään?',
    'Miten toimii kaikuluotain?',
    'Mitä väriä kannattaa käyttää?',
    'Miten heitetään?',
    'Millä solmulla liitän kaksi siimaa?',
    'Miten uistellaan?',
    'Mistä saa pizzaa?',
    'Milloin bussi lähtee?',
    'Mikä on Ranskan pääkaupunki?'
  ]) {
    assert.equal(tripAnswer(q, first, meter(), now), null, q);
  }
});

test('ice fishing does not substitute a summer spinning recipe or assume local ice cover', () => {
  const reply = tripAnswer('Miten pilkin ahventa?');
  assert.match(reply.answer, /pystypil/);
  assert.equal(reply.href, '/pilkki.html');
  assert.match(tripAnswer('Entä hauki?', reply).answer, /tasapainopilk/);
  assert.match(tripAnswer(reply.follow, reply).answer, /jigi/);
  assert.match(tripAnswer('Mistä etsin kuhaa syksyllä?').answer, /Syksyllä/);
  assert.doesNotMatch(tripAnswer('Hauki talvella avovedessä').answer, /eläväsyötti|jään alla/i);
});

test('local forecast uses upcoming hours, selected local day, new species and location', () => {
  const selection = meter();
  const timing = tripAnswer('Milloin kuha syö tänään Turussa?', {}, selection, now);
  assert.match(timing.answer, /Turku/);
  assert.match(timing.answer, /14\.7\. klo 20\.00/);
  assert.match(timing.answer, /18 °C/);
  assert.match(timing.answer, /\d+\/100/);
  const next = tripAnswer('Entä huomenna?', timing, selection, now);
  assert.match(next.answer, /15\.7\. klo 09\.00/);
  assert.match(tripAnswer('Entä hauki?', next, selection, now).answer, /Hauki.*\n.*15\.7\./);
  selection.dayView = true;
  selection.selectedDayKey = '2026-07-15';
  assert.match(tripAnswer('Paras aika kalastaa?', {}, selection, now).answer, /15\.7\./);
  assert.match(tripAnswer('Millainen kalakeli nyt?', {}, selection, now).answer, /14\.7\. klo 06\.00/);
});

test('no fake forecast or scores when another city, blank weather or stale data is requested', () => {
  for (const place of [
    'Helsingissä',
    'Tampereella',
    'Naantalissa',
    'Oulussa',
    'Kuhmossa',
    'Kuvitteellisessa'
  ]) {
    const result = tripAnswer('Milloin kuha syö tänään ' + place + '?', {}, meter(), now);
    assert.equal(result.href, '/#keli');
    assert.doesNotMatch(result.answer, /\/100|°C/);
  }
  assert.match(tripAnswer('Onko hyvä kalakeli tänään?', {}, {}, now).answer, /Keli-sivulla/);
  const selection = meter();
  selection.lastWeatherData.fetchedAt = now - 86400000;
  assert.doesNotMatch(
    tripAnswer('Kannattaako lähteä kalaan tänään?', {}, selection, now).answer,
    /\/100/
  );
  selection.lastWeatherData.fetchedAt = now;
  selection.lastWeatherData.hourly.wind_speed_10m.fill(null);
  assert.doesNotMatch(tripAnswer('Milloin kuha syö tänään?', {}, selection, now).answer, /\/100/);
});

test('specific named spots come only from the site guide for a matching city and species', () => {
  const result = tripAnswer('Mistä saa haukea Naantalissa?', {}, meter(), now);
  assert.match(result.answer, /Naantalinaukko/);
  assert.doesNotMatch(result.answer, /Aurajoki/);
});

test('shore and evening advice, Finnish accented text, Helsinki in local time', () => {
  const shore = tripAnswer('Mistä löydän ahventa rannalta?');
  assert.match(shore.answer, /laiturin/);
  assert.match(tripAnswer('Millainen viehe sopisi?', shore).answer, /jigi/);
  assert.match(tripAnswer('Mikä viehe kuhalle illalla?').answer, /Illalla.*jigi.*vaappu/);
  assert.match(tripAnswer('Mistä haukea Helsingissä?').answer, /Helsinki/);
  assert.match(tripAnswer('Entä keväällä?'.normalize('NFD'), shore).answer, /Kutuaikaan/);
  const selection = meter();
  selection.lastLocForDaily = { name: 'Helsinki - Suomenlahti', lat: 60.17, lon: 24.94 };
  assert.match(
    tripAnswer('Milloin kala syö Helsingissä?', {}, selection, now).answer,
    /Helsinki.*\n.*20\.00/
  );
  delete selection.lastWeatherData.daily.sunset;
  assert.doesNotMatch(tripAnswer('Milloin kala syö Helsingissä?', {}, selection, now).answer, /\/100/);
});

test('colloquial water, light and fishing method can be combined in one question', () => {
  const first = tripAnswer('miten saan kuhaa sameesta järvestä iltasin');
  assert.match(first.answer, /Illalla.*järven.*Sameassa.*jigiä.*penkan/);
  const next = tripAnswer('kuinka ison jigin laitan?', first);
  assert.match(next.answer, /8–12 cm.*Sameassa/);
  assert.match(tripAnswer('Entä ahvenelle?', next).answer, /5–8 cm/);
  assert.match(tripAnswer('Minkä kokoinen jigi ahvenelle?').answer, /5–8 cm/);
  assert.match(tripAnswer('Montako senttiä pitkä jigi?', first).answer, /8–12 cm/);
  assert.match(tripAnswer('Jigin koko hauelle').answer, /12–18 cm.*puruperuke/);
  assert.equal(tripAnswer('Minkä kokoinen jigipää?', first), null);
});

test('shore, season and weather details are used when relevant', () => {
  assert.match(
    tripAnswer('Mitä viehettä heitän hauelle rannalta sameassa vedessä?').answer,
    /rannalta.*oranssia.*puruperuke/
  );
  assert.match(tripAnswer('Mistä etsin ahventa keväällä rannalta?').answer, /Kutuaikaan.*laiturin/);
  assert.match(
    tripAnswer('Miten kalastan kuhaa tuulisella kelillä rannalta?').answer,
    /rannalta.*tuulen/
  );
  assert.match(tripAnswer('Miten kalastan haukea sateella?').answer, /Sateen/);
  assert.match(tripAnswer('Entä pilvisellä kelillä?', { species: 'kuha' }).answer, /Pilvisellä/);
  assert.match(tripAnswer('Miten jigaan kuhaa?').answer, /8–12 cm.*vajota pohjaan/);
});

test('do not answer an unrelated species question with generic lure advice', () => {
  for (const question of [
    'Miten kuha hengittää?',
    'Kuinka vanha on metrin hauki?',
    'Miten erotan ahvenen sukupuolen?',
    'Miten taimen lisääntyy?',
    'Mistä löytyy hauen DNA?'
  ]) {
    assert.equal(tripAnswer(question, {}, meter(), now), null, question);
  }
  assert.equal(tripAnswer('Kuinka ison jigin laitan?', { species: 'kirjolohi' }, meter(), now), null);
});
