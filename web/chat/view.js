import { selection } from '../state.js';
import { sharing } from '../forecast/share.js';
import { promptAction } from '../ui/prompt.js';

const page = document.getElementById('kalakaveri');
const welcome = document.getElementById('kkWelcome');
const log = document.getElementById('kkLog');
const next = document.getElementById('kkNext');
const form = document.getElementById('kkForm');
const field = document.getElementById('kkQuestion');
const send = form.querySelector('button');
const clear = document.getElementById('kkClear');
const model = document.getElementById('kkModel');
const status = document.getElementById('kkStatus');
const launch = document.querySelector('.ask-fish');
const history = [];
let previous = {};
let pending;
let native;
let probing = false;
let support;
let setup;
let session;

function showSupport() {
  model.hidden = !support || support === 'unavailable';
  model.textContent =
    setup && !session
      ? 'Keskeytä lataus'
      : session
        ? 'Poista kielimalli käytöstä'
        : support === 'downloadable'
          ? 'Lataa laitteen kielimalli'
          : 'Käytä laitteen kielimallia';
}

// The rest of the site should load without needing either model.
async function onView() {
  const active = page.classList.contains('active');
  if (active) launch.setAttribute('aria-current', 'page');
  else launch.removeAttribute('aria-current');
  if (!active || probing || !globalThis.LanguageModel) return;
  probing = true;
  try {
    native = await import('./native.js');
    support = await native.detectNative();
    showSupport();
  } catch {
    // All browsers can still use the local fishing guide.
    probing = false;
  }
}
document.addEventListener('ff-view', onView);
onView();

function stopModel() {
  setup?.abort();
  setup = session = null;
  showSupport();
}

model.addEventListener('click', async () => {
  if (setup) {
    stopModel();
    status.textContent = '';
    return;
  }
  if (
    support === 'downloadable' &&
    !(await promptAction(
      'Selain voi ladata useita gigatavuja kieli- ja käännösmalleja. Kalakaveri toimii myös ilman latausta. Ladataanko mallit tälle laitteelle?'
    ))
  )
    return;
  setup = new AbortController();
  const { signal } = setup;
  showSupport();
  status.textContent = 'Käynnistetään kielimallia…';
  try {
    const ready = await native.createNative((message) => {
      status.textContent = message;
    }, signal);
    if (signal.aborted) return;
    session = ready;
    support = 'available';
    status.textContent = 'Laitteen kielimalli on käytössä. Vastaukset voivat sisältää virheitä.';
    showSupport();
  } catch {
    if (signal.aborted) return;
    stopModel();
    status.textContent = 'Kielimalli ei käynnistynyt. Voit jatkaa kalastusoppaan kanssa.';
  }
});

function sizeField() {
  field.style.height = 'auto';
  field.style.height = Math.min(130, field.scrollHeight + 2) + 'px';
  send.disabled = Boolean(pending) || !field.value.trim();
}

function element(tag, text, name) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (name) el.className = name;
  return el;
}

function readMore(href) {
  const labels = {
    '/#keli': 'Valitse paikka ja laji',
    '/#merikartta': 'Avaa kartta',
    '/#saaliit': 'Avaa saalisvirta',
    '/kisa/': 'Avaa Kalakisa',
    '/pilkki.html': 'Avaa pilkkitila',
    'https://kalastusrajoitus.fi/': 'Kalastusrajoitus.fi',
    'https://www.eraluvat.fi/kalastus': 'Tarkista luvat',
    'https://112.fi/hatanumero112': 'Hätäkeskuslaitos',
    'https://viisaastivesilla.fi/jaalla/': 'Viisaasti vesillä'
  };
  const title = labels[href] || (href.startsWith('/#uistimet/') ? 'Katso vieheet' : 'Lue opas');
  const link = element('a', title + ' →');
  link.href = href;
  if (!href.startsWith('/#')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

function suggest(text) {
  if (!text) return;
  const button = element('button', text);
  button.type = 'button';
  button.addEventListener('click', () => ask(text));
  next.append(button);
}

async function ask(text) {
  const question = text.trim().slice(0, 800);
  if (!question || pending) return;
  pending = new AbortController();
  const { signal } = pending;
  page.classList.add('kk-thread');
  clear.hidden = log.hidden = false;
  welcome.hidden = true;
  next.replaceChildren();
  const turn = document.createElement('div');
  turn.className = 'kk-turn';
  turn.append(element('p', question, 'kk-ask'));
  log.append(turn);
  log.scrollTop = log.scrollHeight;
  field.value = '';
  model.disabled = true;
  sizeField();
  status.textContent = session ? 'Kalakaveri pohtii…' : 'Etsin vinkkiä…';
  let response;
  let generated = false;
  try {
    const { respond } = await import('./brain.js');
    if (signal.aborted) return;
    response = respond(question, previous, sharing.shareLoading || !selection.lastInfo ? {} : selection);
    if (session && !response.locked) {
      try {
        const answer = await session.answer(
          question,
          response.unknown ? '' : response.answer,
          history,
          signal
        );
        response = { ...response, answer, follow: response.unknown ? null : response.follow };
        generated = true;
      } catch {
        // Keep the guide answer when an optional on-device model fails.
      }
    }
  } catch {
    response = {
      answer: 'En saanut kalastusopasta auki. Tarkista yhteys ja kokeile uudelleen.',
      follow: question,
      error: true
    };
  }
  if (signal.aborted) return;
  status.textContent = '';
  const reply = document.createElement('div');
  reply.className = 'kk-reply';
  const label = generated ? 'Kalakaveri · laitteen kielimalli' : 'Kalakaveri';
  reply.append(
    launch.querySelector('svg').cloneNode(true),
    element('strong', label),
    element('p', response.answer)
  );
  if (response.href) reply.append(readMore(response.href));
  turn.append(reply);
  if (!response.error) {
    previous = { species: response.species, topic: response.topic, skill: response.skill };
    history.push({ question, answer: response.answer });
    if (history.length > 2) history.shift();
  }
  pending = null;
  model.disabled = false;
  sizeField();
  suggest(response.follow);
  if (response.species && response.topic?.startsWith('lure')) suggest('Kuinka syvältä?');
  if (log.children.length > 50) log.firstElementChild.remove();
  if (page.classList.contains('active')) {
    log.scrollTop += turn.getBoundingClientRect().top - log.getBoundingClientRect().top;
    if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
  }
}

field.addEventListener('input', sizeField);
field.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  ask(field.value);
});
for (const button of welcome.querySelectorAll('button')) {
  button.addEventListener('click', () => ask(button.textContent));
}
clear.addEventListener('click', () => {
  pending?.abort();
  pending = null;
  stopModel();
  model.disabled = false;
  history.length = 0;
  previous = {};
  log.replaceChildren();
  next.replaceChildren();
  status.textContent = field.value = '';
  clear.hidden = log.hidden = true;
  welcome.hidden = false;
  page.classList.remove('kk-thread');
  sizeField();
  field.focus({ preventScroll: true });
});
