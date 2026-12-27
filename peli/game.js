import { advance, eventTime, catchTypes, level, WINDOW, special, junk } from './physics.js';
import { picture, clamp } from './art.js';
import { pond } from './scene.js';
import { soundtrack, lyrics, sayings } from './audio.js';
import { connect, api } from './session.js';
import { menu, $, weight } from './menu.js';

const sound = soundtrack(),
  pondView = pond($('lake')),
  action = $('action');
const buttonText = action.querySelector('span');
const words = lyrics.map((word, i) => {
  const span = document.createElement('span');
  span.textContent = word;
  if (i) $('lyric').append(' ');
  $('lyric').append(span);
  return span;
});
const lost = {
  early: 'Hätänen mies. Ei syö vielä.',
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
const idles = [
  'Hyttyset syö. Entäs kalat?',
  'Ei syö. Ei sitten millään.',
  'Saunassa olisi jo löylyt.',
  'Äsken oli iso.'
];
const login = '/saaliit/index.html#peli';
let user = null,
  round = null,
  busy = false,
  held = false,
  offset = 0,
  lastSent = -Infinity,
  previousFrame = 0;
let dialogue = '',
  needsRetry = false,
  castCount = 0,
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
function home() {
  const joined = user?.joined,
    done = round?.phase === 'done';
  show('lobby', true);
  show('play', false);
  show('intro', true);
  document.body.classList.remove('playing');
  for (const id of ['hud', 'signal', 'card', 'keys', 'lyric']) show(id, false);
  show('user', !!user);
  $('oldEnough').checked = false;
  show('age', !!user && !joined);
  show('accountHint', !user);
  show('extra', joined);
  show('staff', user?.admin && joined);
  show('board', joined && !user.practice);
  show('task', joined);
  show('result', done);
  if (user) text($('user').querySelector('span'), user.username);
  if (joined) {
    const s = user.stats;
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
      : 'Heitä, nappaa tärppi ja pidä siima vihreällä.'
  );
  if (done) text($('result'), 'Paras kierros ' + user.stats.record + ' p · Päivän sijoitus haetaan…');
  text(
    $('caption'),
    done
      ? round.count
        ? 'Se karkuun päässyt oli isompi.'
        : 'Ei syö, vaikka kuinka tarjoo.'
      : 'Järven kuningas on taas nähty.'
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
  if (card.why) {
    dialogue = lost[card.why];
    sound.cue('miss');
    return;
  }
  const { id, grams, record } = card;
  if (junk(id)) dialogue = junkLines[id];
  else {
    const who = id === 'jari' ? 'jari' : ['pohjanmaa', 'turku', 'stadi'][(round.count - 1) % 3];
    dialogue = sayings[who];
    sound.cue(who);
    sound.cue('combo', round.combo);
    if (special(id)) sound.cue('rare');
    if (record) sound.cue('record');
  }
  pondView.hit(special(id) || grams >= 5000, !junk(id));
}
function accept(data, sent) {
  // The clock is only used for presentation. Scoring uses server arrival times.
  const before = round;
  offset = data.now + (performance.now() - sent) * 0.5 - performance.now();
  round = data.round;
  if (data.stats) user.stats = data.stats;
  if (before?.phase !== round.phase || round.id !== before?.id) {
    loseGrip();
    stage = '';
    if (round.card && (!before?.card || round.card.at !== before.card.at)) arrived(round.card);
    if (round.phase === 'wait') {
      castCount++;
      drop = plup = ding = false;
      dialogue = idles[(castCount - 1) % idles.length];
      sound.cue('cast');
    } else if (round.phase === 'fight') {
      pondView.hit(true);
      dialogue = sayings.savo;
      sound.cue('savo');
    } else if (round.phase === 'done') {
      if (round.count) sound.cue('win');
      user.round = null;
      home();
      if (round.card?.id === 'jari' && before?.phase === 'fight') text($('caption'), sayings.jari);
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
    for (const id of ['intro', 'lobby', 'accountHint', 'staff', 'extra']) show(id, false);
    for (const id of ['play', 'hud', 'keys', 'lyric']) show(id, true);
    document.body.classList.add('playing');
    action.focus({ preventScroll: true });
    if (round.phase === 'ready' && !round.card) dialogue = 'Vesi on märkää. Hyvä alku.';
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
    load();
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
  if (round.phase === 'wait') send('strike');
}
function lift() {
  held = false;
  action.classList.remove('pressed');
}
action.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || keyDown || activePointer !== null) return;
  activePointer = e.pointerId;
  action.setPointerCapture(e.pointerId);
  e.preventDefault();
  press();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  action.addEventListener(event, (e) => {
    if (activePointer === e.pointerId) {
      activePointer = null;
      lift();
    }
  });
action.addEventListener('contextmenu', (e) => e.preventDefault());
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
  show('signal', next === 'bite');
  show('tackle', next === 'fight');
  show('hint', next !== 'fight');
  if (next !== 'ready' && next !== 'rest') show('card', false);
  text($('caption'), dialogue);
  if (next === 'fight') {
    text($('phase'), 'Väsytä saalis');
    label(next, 'Kelaa pitämällä');
  } else if (next === 'wait') {
    text($('phase'), 'Koho vedessä');
    text($('prompt'), 'Odota tärppiä…');
    text($('hint'), 'Kun koho sukeltaa, paina heti kerran.');
    label(next, 'Odota…');
  } else if (next === 'bite') {
    text($('phase'), 'Nyt nykäisee');
    text($('prompt'), 'Tee vastaisku!');
    text($('hint'), 'Paina kerran ja päästä irti.');
    label(next, 'Nykäise!');
  } else {
    if ($('card').hidden || !round.card) displayCard(round.card);
    text($('phase'), round.card ? 'Seuraava heitto' : 'Vapa valmiina');
    text($('prompt'), round.card?.why ? 'Karkasi!' : round.card ? 'Vielä ehtii!' : 'Tähtää järveen.');
    text($('hint'), 'Heitä painamalla kerran. Odota sitten tärppiä.');
    label(next, next === 'rest' ? 'Hetkinen…' : 'Heitä');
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
  if (next === 'wait') {
    if (!drop && t >= round.cast + 630) {
      drop = true;
      sound.cue('drop');
      pondView.hit();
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
        dialogue = 'Nyt!';
      }
    }
  }
  if (next !== stage) change(next);
  if (f) {
    const n = Math.round(clamp(f.tension, 0, 100));
    $('needle').style.left = n + '%';
    $('meter').setAttribute('aria-valuenow', String(n));
    $('pull').value = level(f);
    text($('prompt'), n >= 63 ? 'Päästä irti!' : n <= 43 ? 'Kelaa nyt!' : 'Pidä vihreällä');
    label('fight', held ? (n >= 63 ? 'Irrota ote' : 'Kelaat…') : 'Kelaa pitämällä');
  }
  if (!busy && performance.now() - lastSent > 145) {
    if (!secs || finish || f?.out) send('sync');
    else if (f && held !== f.held) send(held ? 'hold' : 'release');
  }
}
let lastWord = -1;
function frame(ms) {
  requestAnimationFrame(frame);
  const rate = live() ? 33 : 50;
  if (ms - previousFrame < rate - 1) return;
  previousFrame = ms;
  const t = now(),
    f = round?.fight ? advance({ ...round.fight }, Math.min(t, round.ends)) : null;
  if (live() && !needsRetry) drawUI(t, f);
  const idx = sound.tick(needsRetry ? 'idle' : round?.phase, f);
  if (idx !== lastWord) {
    for (const [i, w] of words.entries()) w.classList.toggle('on', i === idx);
    lastWord = idx;
  }
  pondView.frame({
    pack: user?.stats?.pack,
    t: ms / 1000,
    now: t,
    round,
    fight: f,
    splash: () => sound.cue('splash')
  });
}
menu(sound, () => user);
load();
requestAnimationFrame(frame);
