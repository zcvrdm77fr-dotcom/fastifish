import { quip } from './meemit.js';
import { items, slots, spots, contents } from './catalog.js';
import { TROPHY } from './economy.js';
import { catchTypes, junk } from './physics.js?v=2';
import { angler, pose, scenery } from './scene.js?v=2';
import { draw, local, ink, fish } from './art.js?v=2';
import { lure, skiff } from './waters.js';
import { api } from './session.js';

function node(parent, tag, cls, label = '') {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = label;
  parent.append(n);
  return n;
}
function icon(parent, id) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#i-' + id);
  svg.append(use);
  svg.setAttribute('aria-hidden', 'true');
  parent.append(svg);
}
function money(parent, n) {
  const b = node(parent, 'strong', 'cash');
  b.setAttribute('aria-label', n + ' kultaa');
  icon(b, 'coin');
  b.append(String(n));
}
function canvas(parent, w, h) {
  const n = node(parent, 'canvas', '');
  n.setAttribute('aria-hidden', 'true');
  n.width = w;
  n.height = h;
  const c = n.getContext('2d');
  c.lineCap = c.lineJoin = 'round';
  return c;
}
function thumbnail(parent, id) {
  const c = canvas(parent, 300, 178);
  c.scale(0.3125, 0.3125);
  scenery(c, 570, 252, 455, id);
  if (id === 'pike') skiff(c, 455, 1);
  fish(c, spots[id].target, 655, 353, 394, -0.23, 1);
}
function preview(c, pack, gear) {
  const { p, grad, rect, o, l } = draw(c);
  rect(0, 0, 660, 270, grad(0, 270, '#13628b', '#4bbdbb', '#ffdb87'));
  o(504, 127, 99, 99, '#ffec9d');
  p('M0 186L102 117L149 145L185 130L250 189L380 157L460 179L610 127L660 165V266H0Z', '#267083');
  rect(0, 198, 660, 72, '#085c75');
  for (let i = 0; i < 38; i++)
    rect((i * 121) % 660, 204 + ((i * 19) % 63), 15 + ((i * 37) % 57), 3, '#9bfff49c');
  local(c, 58, 0, 0.74, 0, () => {
    const a = pose({ spot: pack.spot, t: 1, now: 0 }, 410);
    o(208, 351, 168, 18, ink);
    angler(c, 210, 345, a, gear);
    const x = 210 + a.tx,
      y = 345 + a.ty;
    l('M' + x + ' ' + y + 'v70', ink, 5);
    l('M' + x + ' ' + y + 'v70', items[gear.line][3], 2.7);
    if (pack.spot === 'dock') {
      o(x, y + 70, 16, 24, '#ff481f', ink, 4);
      rect(x - 15, y + 69, 30, 9, '#fffada');
    } else lure(c, pack.spot, x, y + 70, 0.2, 1.52);
  });
}
function sampleItem(parent, id, slot) {
  const c = canvas(parent, 110, 86),
    { p, o, l } = draw(c),
    color = items[id][3];
  if (slot === 'reel') {
    l('M31 26l53 17 10 -16M10 15l60 21', ink, 12);
    l('M9 13l61 20', '#d59253', 6);
    o(51, 50, 27, 27, color, ink, 6);
    o(51, 50, 15, 15, ink);
    l('M51 50l25 10', '#f8da88', 6);
    o(79, 61, 6, 9, ink);
  } else if (slot === 'rod') {
    l('M15 66Q71 -1 99 24', ink, 11);
    l('M15 66Q71 -1 99 24', color, 6);
    l('M10 72L33 47', ink, 13);
    l('M10 72L33 47', '#d88a46', 7);
    for (const [x, y] of [
      [48, 39],
      [71, 29],
      [95, 30]
    ])
      o(x, y, 4, 4, null, ink, 3);
  } else if (slot === 'line') {
    p('M23 17H80V66H23Z', color, ink, 5);
    for (let i = 0; i < 5; i++) l('M25 ' + (26 + i * 7) + 'h54', '#112b4150', 3);
    o(52, 17, 34, 11, '#356681', ink, 4);
    o(52, 16, 15, 5, ink);
    l('M22 65h61', ink, 9);
    l('M76 37q26 0 23 32', color, 4);
  } else if (slot === 'coat') {
    p('M35 10L45 22H64L74 10L99 30L86 46L77 39V75H31V39L22 46L10 30Z', color, ink, 5);
    l('M55 23V72M37 53l10 5m16 0 9 -5', ink, 4);
  } else if (slot === 'hat') {
    if (id === 'crown') {
      p('M23 67L9 16L38 35L55 7L72 35L99 16L86 67Z', color, ink, 5);
      l('M28 53h55', '#f5842d', 6);
    } else {
      p('M19 54q1 -43 34 -43t33 43Z', color, ink, 5);
      if (id === 'wool') o(51, 11, 9, 9, '#ffca3f', ink, 4);
      p(id === 'cap' ? 'M21 51H85L105 61H20Z' : 'M15 49H90V67H15Z', color, ink, 5);
    }
  }
}

// Only celebrate a sale once the updated balance is confirmed.
function coins(wallet) {
  if (!wallet.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 9; i++) {
    const n = node(wallet, 'span', 'coinPop');
    icon(n, 'coin');
    const x = 25 + i * 18;
    const flight = n.animate(
      [
        { transform: 'translate(' + x + 'px, 85px) scale(.5)', opacity: 0 },
        { transform: 'translate(' + x * 0.64 + 'px, -10px) scale(1.2)', opacity: 1, offset: 0.48 },
        { transform: 'translate(0,0) scale(.5)', opacity: 0.8 }
      ],
      { duration: 520, delay: i * 33, easing: 'ease-out', fill: 'both' }
    );
    flight.onfinish = () => n.remove();
  }
  wallet.animate([{ color: '#fff' }, { color: '#ffdb5b' }], { duration: 750 });
}
export function store({ getUser, home, sound, show, body, modal, weight }) {
  let lock = false,
    view,
    chosen,
    slot;
  const notice = document.getElementById('notice');
  function button(parent, cls, copy, action) {
    const b = node(parent, 'button', cls, copy);
    b.onclick = () => {
      if (!lock) action();
    };
    return b;
  }
  async function order(action, id) {
    if (lock) return;
    sound.unlock();
    const user = getUser();
    const rev = user.stats.pack.rev;
    const pos = modal.scrollTop;
    notice.textContent = '';
    lock = true;
    body.inert = true;
    try {
      const data = await api('trade', { action, id, rev });
      if (user !== getUser()) return;
      user.stats = data.stats;
      home();
      const plus = data.delta > 0;
      if (plus) {
        if (!sound.meme('cash')) sound.cue('sale');
      } else sound.cue(action === 'travel' ? 'travel' : 'equip');
      if (!modal.open || !body.querySelector('.shophead')) return;
      if (action === 'travel') {
        modal.close();
        return;
      }
      paint();
      modal.scrollTop = plus ? 0 : pos;
      if (plus) coins(body.querySelector('.shophead .cash'));
      notice.textContent = plus
        ? 'Myyty! +' + data.delta + ' kultaa' + (sound.prefs.memes ? ' · ' + quip('sale') : '')
        : data.delta < 0
          ? 'Ostettu ja käytössä'
          : 'Käytössä';
      notice.animate?.(
        [
          { opacity: 0, translate: '0 8px' },
          { opacity: 1, translate: '0 0' }
        ],
        { duration: 240 }
      );
    } catch (e) {
      notice.textContent = e.message;
    } finally {
      body.inert = false;
      lock = false;
    }
  }
  const wallet = (pack) => {
    const row = node(body, 'div', 'shophead');
    money(row, pack.gold);
    const pile = contents(pack.basket);
    if (view !== 'market' && pile.count)
      button(row, 'link', 'Sumppu · ' + pile.count, () => open('market'));
    else if (view === 'market') button(row, 'link', 'Varustekauppa →', () => open('shop'));
    else node(row, 'span', '', getUser().practice ? 'Harjoittelu' : 'Kilpailu');
  };
  function market(pack) {
    const piles = Object.entries(pack.basket);
    const total = contents(pack.basket);
    if (!piles.length) {
      const empty = node(body, 'div', 'empty');
      const c = canvas(empty, 300, 165);
      fish(c, 'ahven', 156, 93, 217, -0.15);
      node(empty, 'h3', '', 'Sumppu on tyhjä');
      node(empty, 'p', '', 'Tuo kalat tänne kierroksen jälkeen.');
      button(empty, 'buy', 'Takaisin vesille', () => modal.close());
      return;
    }
    const sell = button(body, 'buy', 'Myy kaikki · ' + total.count + ' kpl', () => order('sell', 'all'));
    money(sell, total.value);
    sell.id = 'sellAll';
    node(body, 'p', 'sub', 'Kalakirjan ennätykset säilyvät myynnin jälkeen.');
    for (const [id, pile] of piles) {
      const row = node(body, 'div', 'tray');
      const c = canvas(row, 188, 115);
      fish(c, id, 94, 68, 155, -0.15);
      const n = node(row, 'div', 'info');
      node(n, 'b', '', catchTypes[id] + ' × ' + pile.count);
      node(n, 'span', '', weight(pile.grams));
      money(
        button(row, 'smallbuy', 'Myy', () => order('sell', id)),
        pile.value
      );
    }
  }
  function places(pack) {
    node(body, 'p', 'sub', 'Avaa kerran, palaa ilmaiseksi. Paikan viehe kuuluu hintaan.');
    for (const [id, s] of Object.entries(spots)) {
      const here = pack.spot === id,
        owned = pack.open.includes(id);
      const row = node(
        body,
        'section',
        'spotrow' + (here ? ' current' : '') + (id === 'pike' ? ' legend' : '')
      );
      const top = node(row, 'div', 'spotmain');
      thumbnail(top, id);
      const box = node(top, 'div', 'info');
      node(
        box,
        'small',
        '',
        id === 'pike'
          ? 'Legendaarinen · vene'
          : s.water === 'ice'
            ? 'Pilkki'
            : id === 'rapid'
              ? 'Koski'
              : 'Laituri'
      );
      node(box, 'b', '', s.title);
      node(box, 'span', '', s.lure);
      const details = node(row, 'div', 'spotfoot');
      const trophy = pack.trophies.includes(id);
      const task = node(details, 'span', 'target', (trophy ? '✓ ' : '') + catchTypes[s.target]);
      if (!trophy) money(task, '+' + TROPHY);
      const go = button(details, 'smallbuy', here ? 'Täällä' : owned ? 'Matkusta' : 'Avaa', () =>
        order('travel', id)
      );
      go.dataset.id = id;
      if (!owned) money(go, s.price);
      go.disabled = here || (!owned && pack.gold < s.price);
      const list = node(row, 'details', '');
      node(list, 'summary', '', 'Kalalajit');
      node(
        list,
        'p',
        '',
        Object.keys(s.fish)
          .filter((k) => !junk(k))
          .map((k) => catchTypes[k])
          .join(' · ')
      );
    }
  }
  function closet(pack) {
    const gear = { ...pack.gear, [slot]: chosen };
    const hero = node(body, 'div', 'gearhero');
    preview(canvas(hero, 660, 270), pack, gear);
    const tabs = node(body, 'div', 'tabs closet');
    const groups = view === 'avatar' ? ['body', 'skin', 'hair', 'hat', 'coat'] : ['rod', 'reel', 'line'];
    for (const k of groups) {
      const tab = button(tabs, '', slots[k], () => {
        slot = k;
        chosen = pack.gear[slot];
        paint();
      });
      tab.setAttribute('aria-pressed', String(slot === k));
    }
    const grid = node(body, 'div', 'variants');
    for (const [id, [kind, title, price, color]] of Object.entries(items)) {
      if (kind !== slot) continue;
      const owned = pack.owned.includes(id);
      const pick = button(grid, 'variant', '', () => {
        chosen = id;
        paint();
      });
      pick.dataset.id = id;
      pick.setAttribute('aria-pressed', String(chosen === id));
      if (slot === 'skin' || slot === 'hair') {
        const swatch = node(pick, 'i', 'swatch');
        swatch.style.backgroundColor = color;
      } else if (slot !== 'body') sampleItem(pick, id, slot);
      else {
        const c = canvas(pick, 120, 88);
        local(c, 53, 151, 0.46, 0, () =>
          angler(c, 0, 0, pose({ t: 0, now: 0 }, 450), { ...gear, body: id })
        );
      }
      node(pick, 'b', '', title);
      if (!owned) money(pick, price);
      else node(pick, 'span', '', pack.gear[slot] === id ? '✓ Päällä' : 'Omistat');
    }
    const [, name, price, , detail] = items[chosen],
      owned = pack.owned.includes(chosen);
    node(
      body,
      'p',
      'sub perk',
      detail || (view === 'avatar' ? 'Ulkonäkö ei vaikuta kalastukseen.' : 'Perusvaruste')
    );
    const current = pack.gear[slot] === chosen,
      short = !owned && pack.gold < price;
    const buy = button(
      body,
      'buy',
      current
        ? name + ' käytössä'
        : short
          ? 'Puuttuu ' + (price - pack.gold) + ' kultaa'
          : owned
            ? 'Ota käyttöön'
            : 'Osta ja ota käyttöön',
      () => order('equip', chosen)
    );
    buy.id = 'equip';
    buy.disabled = current || short;
    if (!owned && !short) money(buy, price);
  }
  function paint() {
    const pack = getUser().stats.pack;
    body.replaceChildren();
    notice.textContent = '';
    wallet(pack);
    if (view === 'market') market(pack);
    else if (view === 'travel') places(pack);
    else closet(pack);
  }
  function open(which) {
    if (lock || getUser().round) return;
    view = which;
    slot = which === 'avatar' ? 'body' : 'rod';
    chosen = getUser().stats.pack.gear[slot];
    show(
      { market: 'Sumppu', shop: 'Varustekauppa', avatar: 'Oma kalastaja', travel: 'Kalapaikat' }[which]
    );
    paint();
  }
  for (const which of ['travel', 'market', 'avatar', 'shop'])
    document.getElementById(which).onclick = () => open(which);
  document.getElementById('sell').onclick = () => open('market');
}
