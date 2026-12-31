import { quip, catchReaction } from './meemit.js';
import {
  advance,
  eventTime,
  catchTypes,
  level,
  WINDOW,
  special,
  junk,
  aim,
  LOW,
  HIGH
} from './physics.js?v=2';
import { picture, clamp } from './art.js?v=2';
import { spots, contents } from './catalog.js';
import { pond } from './scene.js?v=3';
import { soundtrack, sayings } from './audio.js?v=3';
import { connect, api } from './session.js';
import { menu, $, weight, show as openPanel } from './menu.js?v=4';
import { track, badge, journal } from './menu.js?v=4';

const sound = soundtrack(),
  pondView = pond($('lake')),
  action = $('action');
const buttonText = action.querySelector('span');
const lost = {
  early: 'Liian aikaisin.',
  late: 'Äsken oli iso. Ihan varmasti.',
  slack: 'Siima löystyi. Sinne män.',
  snap: 'Naps! Siima poikki.'
};
const junkLines = {
  saapas: 'Vasen saapas. Oikea jäi järveen.',
  tukki: 'Tämä on jo kerran kaadettu.',
  tolkki: 'Pantti meni vuonna 1984.',
  katiska: 'Naapuri soitteli jo.'
};
const login = '/saaliit/index.html#peli';
let user = null,
  round = null,
  busy = false,
  held = false,
  offset = 0,
  lastSent = -Infinity,
  previousFrame = 0;
let eventUntil = 0,
  needsRetry = false,
  stage = '',
  plup = false,
  drop = false,
  ding = false;
let activePointer = null,
  keyDown = false;
const now = () => performance.now() + offset;
const live = () => round && round.phase !== 'done';
function text(node, s) {
  if (node.textContent !== s) node.textContent = s;
}
function show(id, on) {
  const n = $(id);
  if (n.hidden === !!on) n.hidden = !on;
}
function label(phase, copy) {
  if (action.dataset.phase !== phase) action.dataset.phase = phase;
  text(buttonText, copy);
}
function warn(e) {
  text($('error'), e?.message || '');
  show('error', !!e);
}
function loseGrip() {
  activePointer = null;
  keyDown = false;
  held = false;
  action.classList.remove('pressed');
}
function popup(line, duration = 1100) {
  text($('caption'), line);
  show('caption', true);
  eventUntil = performance.now() + duration;
}
$('journal').onclick = () => {
  if (!user?.joined || live() || busy) return;
  openPanel('Jahtipäiväkirja');
  journal(user, $('body'), weight);
};
function home() {
  show('touchLake', false);
  show('angler', false);
  const joined = user?.joined,
    done = round?.phase === 'done';
  show('lobby', true);
  show('play', false);
  show('intro', true);
  document.body.classList.remove('playing');
  for (const id of ['hud', 'signal', 'card', 'finish', 'caption']) show(id, false);
  show('user', !!user);
  $('oldEnough').checked = false;
  show('age', !!user && !joined);
  text(
    $('ageInfo'),
    user?.practice
      ? 'Olen täyttänyt 13 vuotta. Harjoitukseni ei näy muille.'
      : 'Olen täyttänyt 13 vuotta. Muut pelaajat näkevät nimimerkkini ja tulokseni.'
  );
  show('accountHint', !user);
  show('extra', joined);
  show('staff', user?.admin && joined);
  show('board', joined && !user.practice);
  show('task', joined && !done);
  show('mode', !!user);
  show('switch', user?.ranked && !user?.round);
  text($('switch'), user?.practice ? 'Kilpaile' : 'Harjoittele');
  text($('status'), user?.practice ? 'Harjoittelu · tallennus selaimeen' : 'Kilpailu · 75 s');
  show('overview', joined);
  show('journal', joined);
  if (joined) text($('journal'), badge(user, done));
  show('welcome', !joined || done);
  show('subtitle', !joined || done);
  show('sell', false);
  for (const id of ['avatar', 'shop', 'market', 'travel']) $(id).disabled = !!user?.round;
  if (user?.round) text($('status'), 'Kierros kesken · jatka tai palaa satamaan');
  show('result', done);
  if (user) text($('user').querySelector('span'), user.username);
  if (joined) {
    const s = user.stats;
    const pack = s.pack;
    const place = spots[pack.spot];
    text($('spot'), place.title);
    text($('lure'), (place.water === 'boat' ? 'Vene · ' : '') + place.lure);
    text($('gold'), String(pack.gold));
    $('gold').parentNode.setAttribute('aria-label', pack.gold + ' kultaa');
    const total = contents(pack.basket);
    show('count', total.count);
    text($('count'), String(total.count));
    if (done && total.count) {
      show('sell', true);
      text($('sell').querySelector('span'), 'Myy saaliit · ' + total.count + ' kpl');
      text($('sell').querySelector('b'), String(total.value));
    }
    text($('goal'), s.today >= s.goal ? 'Valmis!' : s.today + ' / ' + s.goal + ' kalaa');
    $('daily').max = s.goal;
    $('daily').value = s.today;
  }
  text(
    $('welcome'),
    done ? (round.score ? round.score + ' pistettä!' : 'Kalat jäivät järveen.') : 'Saatko Jarin kiinni?'
  );
  text(
    $('subtitle'),
    done
      ? round.count +
          ' kalaa · ' +
          (round.grams ? 'isoin ' + weight(round.grams) : 'ensi kerralla sitten') +
          ' · paras kombo ×' +
          round.maxCombo
      : 'Kalasta 75 sekuntia, myy saalis ja avaa uusia kalapaikkoja.'
  );
  label(
    'home',
    !user
      ? 'Kirjaudu pelaamaan'
      : !joined
        ? 'Liity peliin'
        : done
          ? 'Uusi kierros'
          : user.round
            ? 'Jatka kierrosta'
            : 'Aloita kierros'
  );
  action.disabled = false;
  stage = '';
}
async function load(device = false) {
  busy = true;
  warn(null);
  needsRetry = false;
  round = null;
  user = null;
  action.disabled = true;
  label('connecting', 'Yhdistetään…');
  show('extra', false);
  show('overview', false);
  show('journal', false);
  show('touchLake', false);
  show('angler', false);
  show('lobby', false);
  try {
    user = await connect(device);
    home();
  } catch (e) {
    home();
    if (e.status !== 401) {
      warn(e);
      label('retry', 'Yritä uudelleen');
      needsRetry = true;
    }
  } finally {
    busy = false;
  }
}
function displayCard(card) {
  if (!card || card.why) {
    show('card', false);
    return;
  }
  const { id, grams, points, challenge, record, first } = card;
  show('card', true);
  picture($('portrait'), id);
  text($('species'), catchTypes[id]);
  $('card').classList.toggle('rare', special(id) || record);
  text($('worth'), card.value ? 'Arvo ' + card.value + ' kultaa' : '');
  text($('weight'), junk(id) ? '0 p' : weight(grams) + ' · +' + points + ' p');
  text(
    $('ribbon'),
    [
      special(id) ? 'Harvinainen' : '',
      record ? 'Oma ennätys' : first ? 'Uusi löytö' : '',
      challenge ? 'Haaste valmis' : ''
    ]
      .filter(Boolean)
      .join(' · ') || 'Saalis'
  );
}
function arrived(card) {
  const { id, grams, record, why } = card;
  const [key, effect] = catchReaction(card, round.combo);
  const line = sound.prefs.memes ? quip(key) : '';
  const played = sound.meme(effect);
  if (why) {
    popup(line || lost[why], 1550);
    if (!played) sound.cue('miss');
    return;
  }
  if (junk(id)) popup(line || junkLines[id], 1650);
  else {
    const who = id === 'jari' ? 'jari' : ['pohjanmaa', 'turku', 'stadi'][(round.count - 1) % 3];
    if (card.reward) {
      const title = card.challenge && card.trophy ? 'Tuplapotti' : card.challenge ? 'Päivän haaste' : 'Kohdekala';
      popup((line || title) + ' · +' + card.reward + ' kultaa!', 1900);
    } else if (line) popup(line, 1750);
    else if (record || special(id) || grams >= 5000) popup(sayings[who], 1250);
    if (!played && (id === 'jari' || record || special(id) || grams >= 5000)) sound.cue(who);
    const bubble = $('score').parentNode;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      bubble.animate?.([{ scale: 1 }, { scale: 1.16, color: '#ffdb5b' }, { scale: 1 }], {
        duration: 420
      });
    if (!played) {
      sound.cue('combo', round.combo);
      if (special(id)) sound.cue('rare');
      else if (record) sound.cue('record');
    }
  }
  pondView.hit(special(id) || grams >= 5000, !junk(id));
}
function accept(data, sent) {
  // The clock is only used for presentation. Scoring uses server arrival times.
  const before = round;
  offset = data.now + (performance.now() - sent) * 0.5 - performance.now();
  round = data.round;
  const earned = track(user, round);
  if (earned && round.phase === 'ready' && round.card?.id) {
    displayCard(round.card);
    text($('ribbon'), '★ Uusi tähti · ' + $('ribbon').textContent);
  }
  if (data.stats) user.stats = data.stats;
  if (before?.phase !== round.phase || round.id !== before?.id) {
    if (round.phase === 'fight' && before?.phase === 'wait') {
      held = activePointer !== null || keyDown;
      action.classList.toggle('pressed', held);
    } else loseGrip();
    stage = '';
    if (round.card && (!before?.card || round.card.at !== before.card.at)) arrived(round.card);
    if (round.phase === 'wait') {
      show('caption', false);
      drop = plup = ding = false;
      sound.cue('cast');
    } else if (round.phase === 'fight') {
      pondView.hit(true);
      if (round.fight.perfect) {
        popup('Salamaisku!', 720);
        sound.cue('perfect');
      } else show('caption', false);
      sound.cue('savo');
    } else if (round.phase === 'done') {
      if (round.count) sound.cue('win');
      user.round = null;
      home();
      if (round.card?.id === 'jari' && before?.phase === 'fight') popup(sayings.jari, 2100);
      text($('result'), 'Paras kierros ' + user.stats.record + ' p');
      const finished = round;
      if (user.practice) {
        text($('result'), 'Paras harjoitus ' + user.stats.record + ' p');
        return;
      }
      api('board?period=day&metric=score')
        .then(({ mine }) => {
          if (round === finished)
            text(
              $('result'),
              'Paras kierros ' +
                user.stats.record +
                ' p · ' +
                (mine ? 'Tänään sijalla ' + mine.position + '.' : 'Ei vielä sijoitusta')
            );
        })
        .catch(() => {
          if (round === finished) text($('result'), 'Sijoitus ei juuri nyt lataudu.');
        });
      return;
    }
  }
  if (!before || before.phase === 'done') {
    for (const id of ['intro', 'lobby', 'accountHint', 'staff', 'extra', 'overview']) show(id, false);
    for (const id of ['play', 'hud', 'finish', 'touchLake']) show(id, true);
    show('journal', false);
    document.body.classList.add('playing');
    action.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    // Publish the command and HUD in the same frame as the playing surface.
    drawUI(now(), round.fight);
  }
}
async function send(command) {
  if (busy) return;
  busy = true;
  warn(null);
  try {
    if (command === 'join') {
      if (!$('oldEnough').checked) {
        $('oldEnough').focus();
        throw Error('Peliin voi liittyä, kun olet täyttänyt 13 vuotta.');
      }
      const { stats } = await api('join', { age13: true });
      user.joined = true;
      user.stats = stats;
      home();
      return;
    }
    const sent = performance.now();
    lastSent = sent;
    const data =
      command === 'start'
        ? await api('start', {})
        : await api('action', { round: round.id, seq: round.seq, action: command });
    accept(data, sent);
    if (command === 'tease' && round.teased && round.phase === 'wait') {
      sound.cue('plup');
      pondView.hit(false, false, spots[round.spot].water === 'ice' ? 558 : 710);
    }
  } catch (e) {
    if (e.status === 401) {
      user = null;
      round = null;
      home();
      warn(Error('Istunto päättyi. Kirjaudu uudelleen.'));
    } else if (command === 'join') warn(e);
    else {
      loseGrip();
      needsRetry = true;
      label('retry', 'Yhdistä uudelleen');
      warn(e);
    }
  } finally {
    busy = false;
  }
}
function press() {
  sound.unlock();
  if (needsRetry) {
    load(!!user?.practice);
    return;
  }
  if (!live()) {
    if (busy) return;
    if (!user) {
      location.assign(login);
      return;
    }
    send(user.joined ? 'start' : 'join');
    return;
  }
  if (round.phase === 'fight') {
    held = true;
    action.classList.add('pressed');
    return;
  }
  if (busy) return;
  if (round.phase === 'ready' && now() >= round.readyAt + 30) send('cast');
  if (round.phase === 'wait') {
    if (now() >= round.bite) send('strike');
    else if (stage === 'tease') send('tease');
  }
}
function lift() {
  held = false;
  action.classList.remove('pressed');
}
for (const surface of [action, $('touchLake')]) {
  surface.addEventListener('pointerdown', (e) => {
    if (surface !== action && (!live() || needsRetry)) return;
    if (e.button !== 0 || !e.isPrimary || keyDown || activePointer !== null) return;
    activePointer = e.pointerId;
    surface.setPointerCapture(e.pointerId);
    e.preventDefault();
    press();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    surface.addEventListener(event, (e) => {
      if (activePointer === e.pointerId) {
        activePointer = null;
        lift();
      }
    });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
}
action.addEventListener('click', (e) => {
  if (e.detail !== 0 || busy) return;
  if (round?.phase === 'fight' && !needsRetry) {
    held = !held;
    action.classList.toggle('pressed', held);
  } else press();
});
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || $('dialog').open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target !== action && e.target.closest?.('button,a,input')) return;
  e.preventDefault();
  if (e.repeat || keyDown || activePointer !== null) return;
  keyDown = true;
  press();
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    keyDown = false;
    lift();
  }
});
window.addEventListener('blur', loseGrip);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    loseGrip();
    if (!busy && !needsRetry && round?.fight?.held) send('release');
  }
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) load();
});
function change(next) {
  stage = next;
  const place = spots[round.spot || 'dock'],
    ice = place.water === 'ice';
  show('signal', next === 'bite');
  show('tackle', next === 'fight');
  show('hint', next === 'ready');
  show('aim', next === 'ready');
  if (next !== 'ready' && next !== 'rest') show('card', false);
  text($('phase'), place.title + ' · ' + place.lure);
  if (next === 'fight') {
    const extra = round.fight.widen || 0;
    const zone = $('meter').querySelector('span');
    zone.style.left = LOW - extra + '%';
    zone.style.width = HIGH - LOW + 2 * extra + '%';
    text(
      $('phase'),
      catchTypes[round.fight.id] + ' · ' + (junk(round.fight.id) ? 'Pohjan aarre' : 'Väsytä kala')
    );
    label(next, 'Kelaa pitämällä');
  } else if (next === 'tease' || next === 'wait') {
    text(
      $('prompt'),
      next === 'tease' ? 'Nopeuta tärppiä' : round.teased ? 'Nyt se kiinnostui…' : 'Odota tärppiä…'
    );
    label(next, next === 'tease' ? (ice ? 'Nypytä' : 'Houkuttele') : 'Odota…');
  } else if (next === 'bite') {
    show('caption', false);
    text($('prompt'), 'Paina nyt!');
    label(next, 'Nykäise!');
  } else {
    if ($('card').hidden || !round.card) displayCard(round.card);
    text(
      $('prompt'),
      next === 'rest'
        ? round.card?.why
          ? 'Karkasi!'
          : round.card?.value
            ? 'Kala sumpussa!'
            : 'Pohjan aarre!'
        : ice
          ? 'Pilkki avantoon'
          : 'Tähtää keskelle'
    );
    text(
      $('hint'),
      round.count ? 'Kultainen osuma nostaa kalan arvoa +5' : 'Paina järveä tai nappia. Tähtää kultaan!'
    );
    label(next, next === 'rest' ? 'Hetkinen…' : ice ? 'Laske pilkki' : 'Heitä');
  }
}
function drawUI(t, f) {
  const secs = eventTime(t, round);
  text($('time'), String(secs));
  $('time').parentNode.classList.toggle('urgent', secs <= 10);
  text($('score'), String(round.score));
  show('combo', round.combo >= 2);
  if (round.combo >= 2) text($('combo'), '×' + round.combo + ' kombo');
  let next = round.phase,
    finish = false;
  if (next === 'ready' && t < round.readyAt + 30) next = 'rest';
  if (next === 'ready') $('pointer').style.left = aim(t - round.readyAt) + '%';
  if (next === 'wait') {
    if (!round.teased && t >= round.cast + 630 && t < round.bite - 690) next = 'tease';
    if (!drop && t >= round.cast + 630) {
      drop = true;
      sound.cue('drop');
      pondView.hit(false, false, spots[round.spot || 'dock'].water === 'ice' ? 558 : 710);
      if (round.bullseye) {
        popup(sound.prefs.memes ? quip('perfect') : 'Nappiosuma!', 820);
        sound.cue('perfect');
      }
    }
    if (!plup && t >= round.bite - 650) {
      plup = true;
      sound.cue('plup');
    }
    if (t >= round.bite) {
      next = 'bite';
      finish = t > round.bite + WINDOW + 30;
      if (!ding) {
        ding = true;
        pondView.hit(true);
        sound.cue('ding');
      }
    }
  }
  if (next !== stage) change(next);
  const info = $('angler');
  show('angler', !!f || next === 'bite' || next === 'ready');
  if (f || next === 'bite' || next === 'ready') {
    const risk = f && (f.tension < LOW - (f.widen || 0) || f.tension > HIGH + (f.widen || 0));
    const pct = f
      ? level(f)
      : next === 'bite'
        ? clamp(1 - (t - round.bite) / WINDOW, 0, 1)
        : Math.min(1, round.combo / 3);
    info.classList.toggle('risk', !!risk);
    info.classList.toggle('strike', next === 'bite');
    info.style.setProperty('--progress', Math.round(pct * 100) + '%');
    text(
      info,
      f
        ? (risk ? (f.tension < 50 ? 'Kelaa!' : 'Löysää!') : 'Väsytys') +
            ' · ' +
            Math.floor(pct * 100) +
            '%'
        : next === 'bite'
          ? 'Iske · ' + (Math.ceil((pct * WINDOW) / 100) / 10).toFixed(1).replace('.', ',') + ' s'
          : round.count + (round.count === 1 ? ' kala' : ' kalaa') + ' · Kombo ×' + round.combo
    );
  }
  if (f) {
    const n = Math.round(clamp(f.tension, 0, 100));
    $('needle').style.left = n + '%';
    $('meter').setAttribute('aria-valuenow', String(n));
    $('pull').value = level(f);
    text(
      $('prompt'),
      n >= 63 ? 'Päästä irti!' : n <= 43 ? 'Kelaa nyt!' : held ? 'Hyvä veto!' : 'Pidä vihreällä'
    );
    label('fight', held ? (n >= 63 ? 'Irrota ote' : 'Kelaat…') : 'Kelaa pitämällä');
  }
  if (!busy && performance.now() - lastSent > 145) {
    if (!secs || finish || f?.out) send('sync');
    else if (f && held !== f.held) send(held ? 'hold' : 'release');
  }
}
$('finish').onclick = () => {
  if (!live() || busy || needsRetry) return;
  if (confirm('Päätetäänkö kierros? Nostetut saaliit säilyvät.')) send('finish');
};
$('switch').onclick = () => {
  if (!busy) load(!user.practice);
};

function frame(ms) {
  requestAnimationFrame(frame);
  const rate = live() ? 16 : 50;
  if (ms - previousFrame < rate - 1) return;
  previousFrame = ms;
  const t = now(),
    f = round?.fight ? advance({ ...round.fight }, Math.min(t, round.ends)) : null;
  if (live() && !needsRetry) drawUI(t, f);
  sound.tick(needsRetry ? 'idle' : round?.phase, f);
  if (needsRetry) show('angler', false);
  if (ms > eventUntil) show('caption', false);
  pondView.frame({
    pack: user?.stats?.pack,
    t: ms / 1000,
    now: t,
    round,
    fight: f,
    splash: () => sound.cue('splash')
  });
}
menu(sound, () => user, home);
load();
requestAnimationFrame(frame);
