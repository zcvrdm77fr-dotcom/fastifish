import { catchTypes, junk } from './physics.js?v=2';
import { store } from './store.js';
import { api } from './session.js';
import { picture } from './art.js?v=2';

export const $ = (id) => document.getElementById(id);
export const weight = (g) =>
  g < 1000
    ? g + ' g'
    : (g / 1000).toLocaleString('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + ' kg';
function el(tag, parent, text = '', cls = '') {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  parent.append(e);
  return e;
}
const body = $('body'),
  modal = $('dialog');
let version = 0;
function show(title) {
  $('dtitle').textContent = title;
  $('notice').textContent = '';
  body.replaceChildren();
  modal.showModal();
  modal.scrollTop = 0;
  version++;
}
function error(e) {
  $('notice').textContent = e.message;
}
function line(name) {
  const target = el('div', body, '', 'row');
  el('strong', target, name);
  return target;
}
function button(parent, label, fn) {
  const b = el('button', parent, label);
  b.onclick = async () => {
    b.disabled = true;
    const v = version;
    try {
      await fn(b);
    } catch (e) {
      if (version === v) error(e);
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function collection(stats) {
  const entries = Object.entries(catchTypes);
  const count = Object.keys(stats.book).length;
  show('Kalakirja · ' + count + ' / ' + entries.length);
  el('h3', body, 'Saavutukset');
  for (const [ok, title, description] of [
    [stats.biggest > 0, 'Vapa taipuu', 'Nappaa ensimmäinen kala.'],
    [stats.streak >= 3, 'Putkessa', 'Kolme kalaa peräkkäin.'],
    [stats.biggest >= 5000, 'Vaaka narisee', 'Vähintään 5 kg.'],
    [stats.book.kaksi, 'Tasapeli', 'Juuri se kahden kilon siika.'],
    [stats.book.jari, 'Järven valtias', 'Nappaa Jari.'],
    [stats.pack.trophies.length === 5, 'Viiden veden mestari', 'Nappaa jokaisen paikan kohdekala.'],
    [
      entries.filter(([id]) => !junk(id)).every(([id]) => stats.book[id]),
      'Lajimestari',
      'Kaikki kalat kirjassa.'
    ]
  ]) {
    const row = el('div', body, '', 'line' + (ok ? '' : ' lock'));
    el('span', row, ok ? '✓' : '○').setAttribute('aria-label', ok ? 'Ansaittu' : 'Kesken');
    el('b', row, title);
    el('span', row, description);
  }
  for (const trash of [false, true]) {
    el('h3', body, trash ? 'Pohjan aarteet' : 'Omat ennätyskalat');
    const grid = el('div', body, '', 'stamps');
    for (const [id, title] of entries.filter(([id]) => junk(id) === trash)) {
      const found = stats.book[id];
      const item = el('article', grid, '', found ? '' : 'lock');
      const canvas = el('canvas', item);
      canvas.width = 320;
      canvas.height = 244;
      picture(canvas, id);
      el('strong', item, title);
      el('span', item, found ? (trash ? 'Löytyi' : weight(found)) : 'Puuttuu');
    }
  }
}
async function reports() {
  show('Nimimerkki-ilmoitukset');
  const v = version;
  const { rows } = await api('reports');
  if (v !== version) return;
  if (!rows.length) el('p', body, 'Ei käsiteltäviä ilmoituksia.');
  for (const { name, reports: count } of rows) {
    const row = line(name + ' × ' + count);
    for (const action of ['dismiss', 'remove'])
      button(row, action === 'remove' ? 'Poista' : 'Hylkää', async () => {
        if (
          action === 'remove' &&
          !confirm('Poistetaanko ' + name + ' tuloslistoilta ja estetäänkö hänen pelaamisensa?')
        )
          return;
        await api('moderate', { name, action });
        row.remove();
      });
  }
}
function board(name) {
  show('Tulostaulu');
  const v = version;
  let period = 'day',
    metric = 'score',
    request = 0;
  function tabs(items, change) {
    const group = el('div', body, '', 'tabs');
    for (const [value, title] of items) {
      const b = el('button', group, title);
      b.setAttribute('aria-pressed', String(group.children.length === 1));
      b.onclick = () => {
        for (const node of group.children) node.setAttribute('aria-pressed', String(node === b));
        change(value);
        load();
      };
    }
  }
  tabs(
    [
      ['day', 'Tänään'],
      ['week', 'Viikko'],
      ['all', 'Kaikki ajat']
    ],
    (x) => (period = x)
  );
  tabs(
    [
      ['score', 'Pisteet'],
      ['grams', 'Isoin kala']
    ],
    (x) => (metric = x)
  );
  const mine = el('div', body);
  mine.id = 'mine';
  mine.setAttribute('role', 'status');
  const list = el('div', body);
  async function load() {
    const req = ++request;
    $('notice').textContent = '';
    mine.textContent = 'Haetaan sijoitusta…';
    list.replaceChildren();
    const format = (n) => (metric === 'grams' ? weight(n) : n + ' p');
    try {
      const data = await api('board?period=' + period + '&metric=' + metric);
      if (req !== request || v !== version) return;
      mine.textContent =
        'Oma sijasi · ' +
        (data.mine ? data.mine.position + '. / ' + format(data.mine.value) : 'Ei vielä tulosta');
      if (!data.rows.length) el('p', list, 'Tällä listalla on tilaa ensimmäiselle kalalle.');
      for (const r of data.rows) {
        const row = el('div', list, '', 'row');
        el('span', row, r.position + '.');
        el('strong', row, r.name);
        el('span', row, format(r.value));
        if (r.name !== name) {
          const b = button(row, 'Ilmoita', async () => {
            if (!confirm('Ilmoitetaanko nimimerkki ' + r.name + ' ylläpidolle sopimattomana?')) return;
            await api('report', { name: r.name });
            b.replaceWith('Ilmoitettu');
          });
          b.setAttribute('aria-label', 'Ilmoita nimimerkki ' + r.name);
        }
      }
      el(
        'p',
        list,
        '20 parasta. Jokaiselta paras kierros tai painavin kala. Viikko alkaa maanantaina Suomen aikaa.'
      );
    } catch (e) {
      if (v === version && req === request) mine.textContent = e.message;
    }
  }
  load();
}
export function menu(sound, getUser, home) {
  store({ getUser, home, sound, show, body, modal, weight });
  const p = sound.prefs;
  function update() {
    const m = $('mute');
    m.querySelector('use').setAttribute('href', p.mute ? '#i-mute' : '#i-sound');
    m.setAttribute('aria-pressed', String(p.mute));
    m.setAttribute('aria-label', p.mute ? 'Äänet päälle' : 'Mykistä kaikki');
  }
  update();
  $('mute').onclick = () => {
    p.mute = !p.mute;
    sound.unlock();
    sound.volume();
    update();
  };
  $('close').onclick = () => modal.close();
  modal.onclose = () => {
    version++;
  };
  $('help').onclick = () => {
    show('Näin pelaat');
    const list = el('ol', body);
    for (const text of [
      'Aikaa on 75 sekuntia. Heitä tai laske pilkki painamalla. Osuma kultaiselle alueelle nostaa kalan myyntihintaa viidellä kullalla.',
      'Voit houkutella kalaa kerran nopeuttaaksesi tärppiä.',
      'Kun näet ”Tärppi!”, nykäise heti. Nopea vastaisku tuo kalaan viisi kultaa lisää.',
      'Pidä pohjassa, niin siima kiristyy. Päästä irti ennen punaista ja paina uudelleen. Väsytä kala vihreällä.',
      'Peräkkäiset kalat kasvattavat komboa ja kalan arvoa. Romusta ei saa pisteitä.',
      'Myy kalat sumpusta. Avaa kullalla paikkoja ja hanki varusteita tai vaatteita. Asut ovat vain ulkonäköä.',
      'Paikan ensimmäisestä kohdekalasta saat 20 kultaa. Päivän haasteesta saat 25 kultaa.'
    ])
      el('li', list, text);
    el(
      'p',
      body,
      'Käytä isoa painiketta tai välilyöntiä. Kello käy myös valikossa. Peli tarvitsee verkkoyhteyden.'
    );
    el(
      'p',
      body,
      getUser()?.practice
        ? 'Harjoitus tallentuu tähän selaimeen. Kilpailussa on omat varusteet, kulta ja tulokset. Harjoitukset eivät näy muille.'
        : 'Kilpailet muiden pelaajien tuloksia vastaan. Pelikalat eivät näy Saalisvirrassa.'
    );
  };
  $('mix').onclick = () => {
    sound.unlock();
    show('Ääniasetukset');
    for (const [id, title] of [
      ['music', 'Humppa'],
      ['fx', 'Tehosteet ja puhe']
    ]) {
      const row = el('div', body, '', 'mix');
      const label = el('label', row, title);
      label.htmlFor = id;
      const ctl = el('button', row);
      const input = el('input', row);
      input.id = id;
      input.type = 'range';
      input.min = 0;
      input.max = 100;
      input.value = p[id];
      const k = id + 'Off';
      function paint() {
        ctl.textContent = p[k] ? 'Ääni päälle' : 'Mykistä';
        ctl.setAttribute('aria-pressed', String(p[k]));
        label.textContent = title + ' ' + p[id] + ' %';
      }
      input.oninput = () => {
        p[id] = Number(input.value);
        paint();
        sound.volume();
      };
      ctl.onclick = () => {
        p[k] = !p[k];
        paint();
        sound.volume();
      };
      paint();
    }
    el('p', body, p.mute ? 'Yläpalkin mykistys on päällä.' : 'Asetukset säilyvät tässä selaimessa.');
  };
  $('collection').onclick = () => collection(getUser().stats);
  $('board').onclick = () => board(getUser().username);
  $('staff').onclick = () => reports().catch(error);
}
