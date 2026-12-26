import { canInstall, createLocal, savedModel, removeModel } from './local.js';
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
let session;
let last;
let installed = false;
let builtIn;
let checking = false;
let boot;
let generating = false;
const remove = document.getElementById('kkDelete');
const dialog = document.getElementById('kkInstall');

function showSupport() {
  model.hidden = !builtIn && !installed && !canInstall();
  model.disabled = Boolean(pending) && !generating;
  model.textContent = generating
    ? 'Keskeytä vastaus'
    : boot && !session
      ? 'Keskeytä lataus'
      : session
        ? 'Sulje tekoäly'
        : installed || builtIn === 'available'
          ? 'Avaa tekoäly'
          : 'Kokeile tekoälyä';
  model.classList.toggle('running', Boolean(session));
  remove.hidden = !installed || Boolean(boot);
}

async function onView() {
  const active = page.classList.contains('active');
  if (active) launch.setAttribute('aria-current', 'page');
  else launch.removeAttribute('aria-current');
  if (!active || checking || boot) return;
  checking = true;
  installed = await savedModel();
  showSupport();
  if (globalThis.LanguageModel) {
    try {
      native = await import('./native.js');
      const available = await native.detectNative();
      if (available !== 'unavailable') builtIn = available;
    } catch {
      /* No built-in model. The optional download still works. */
    }
  }
  showSupport();
  checking = false;
}
document.addEventListener('ff-view', onView);
onView();

function stopModel() {
  boot?.abort();
  boot = session = null;
  generating = false;
  showSupport();
}

function confirmInstall() {
  return new Promise((resolve) => {
    dialog.returnValue = '';
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.showModal();
  });
}

async function startModel() {
  if (boot || pending) return;
  const useBuiltIn = builtIn && !installed;
  if (
    useBuiltIn &&
    builtIn === 'downloadable' &&
    !(await promptAction(
      'Selain voi ladata useita gigatavuja kieli- ja käännösmalleja. Kalakaveri toimii myös ilman latausta. Ladataanko mallit tälle laitteelle?'
    ))
  )
    return;
  if (!useBuiltIn && !installed && !(await confirmInstall())) return;
  boot = new AbortController();
  const { signal } = boot;
  const progress = (message) => {
    if (!signal.aborted) status.textContent = message;
  };
  showSupport();
  progress('Käynnistetään tekoälyä…');
  try {
    const ready = useBuiltIn
      ? await native.createNative(progress, signal)
      : await createLocal(progress, signal, !installed);
    if (signal.aborted) return;
    session = ready;
    if (useBuiltIn) builtIn = 'available';
    else installed = true;
    progress('Tekoäly täydentää opasta. Tarkista tärkeät tiedot.');
    showSupport();
    if (last && !last.response.locked && !last.generated && !pending) await generate(last);
  } catch (error) {
    if (signal.aborted) return;
    if (useBuiltIn) builtIn = null;
    installed = await savedModel();
    if (signal.aborted) return;
    stopModel();
    status.textContent =
      error.message === 'space'
        ? 'Tallennustila ei riitä. Kokeile tavallisessa selainikkunassa tai vapauta tilaa.'
        : error.message === 'unsupported'
          ? 'Tämä selain ei tue ladattavaa mallia. Opas toimii edelleen.'
          : 'Tekoäly ei käynnistynyt. Tarkista yhteys ja laitteen muisti. Voit jatkaa oppaan kanssa.';
  }
}

model.addEventListener('click', () => {
  if (boot) {
    if (generating) {
      pending?.abort();
      pending = null;
      if (last) last.guide.hidden = false;
      sizeField();
    }
    stopModel();
    status.textContent = '';
    if (last) suggestions(last);
    return;
  }
  startModel();
});

remove.addEventListener('click', async () => {
  if (
    !(await promptAction(
      'Poistetaanko ladattu tekoälymalli ja sen ohjelmisto tältä laitteelta? Kalastusopas jää käyttöösi.'
    ))
  )
    return;
  try {
    await removeModel();
    installed = false;
    status.textContent = 'Ladattu malli on poistettu.';
    showSupport();
  } catch {
    status.textContent = 'Sulje muut Kalakaveri-välilehdet ja kokeile uudelleen.';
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

function suggestions(item) {
  const { response } = item;
  next.replaceChildren();
  if (
    !item.generated &&
    !response.locked &&
    !response.error &&
    (session || (response.unknown && !model.hidden && !boot))
  ) {
    const button = element('button', session ? 'Kysy myös tekoälyltä' : 'Kysy tekoälyltä');
    button.type = 'button';
    button.addEventListener('click', () => (session ? generate(item) : startModel()));
    next.append(button);
  }
  if (!response.unknown || !item.generated) suggest(response.follow);
  if (response.species && response.topic?.startsWith('lure')) suggest('Kuinka syvältä?');
}

function render(turn, response, generated = false) {
  const reply = element('div', '', 'kk-reply');
  reply.append(
    launch.querySelector('svg').cloneNode(true),
    element('strong', generated ? 'Kalakaveri · tekoäly voi erehtyä' : 'Kalakaveri'),
    element('p', response.answer)
  );
  if (response.href) reply.append(readMore(response.href));
  turn.append(reply);
  return reply;
}

function finish(item) {
  pending = null;
  generating = false;
  showSupport();
  sizeField();
  suggestions(item);
  if (page.classList.contains('active')) {
    log.scrollTop += item.turn.getBoundingClientRect().top - log.getBoundingClientRect().top;
    if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
  }
}

async function generate(item) {
  if (!session || pending || item !== last || item.generated || item.response.locked) return;
  const { question, response, turn, context } = item;
  pending = new AbortController();
  const { signal } = pending;
  generating = true;
  if (response.unknown) item.guide.hidden = true;
  showSupport();
  next.replaceChildren();
  sizeField();
  status.textContent = 'Tekoäly pohtii kysymystä laitteellasi…';
  try {
    const answer = await session.answer(
      question,
      response.unknown ? '' : response.answer,
      context,
      signal
    );
    if (signal.aborted) return;
    if (response.unknown) item.guide.remove();
    render(turn, { answer }, true);
    item.generated = true;
    if (history.length) history.at(-1).answer = answer;
    status.textContent = '';
  } catch (error) {
    if (signal.aborted) return;
    item.guide.hidden = false;
    if (error.name === 'AbortError') stopModel();
    status.textContent = 'Tekoäly ei saanut vastausta valmiiksi. Kokeile tarkempaa kysymystä.';
  }
  finish(item);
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
  if (!boot || session) status.textContent = 'Etsin vinkkiä…';
  let response;
  try {
    const { respond } = await import('./brain.js');
    if (signal.aborted) return;
    response = respond(question, previous, sharing.shareLoading || !selection.lastInfo ? {} : selection);
  } catch {
    response = {
      answer: 'En saanut kalastusopasta auki. Tarkista yhteys ja kokeile uudelleen.',
      follow: question,
      error: true,
      locked: true
    };
  }
  if (signal.aborted) return;
  if (!boot || session) status.textContent = '';
  const guide = render(turn, response);
  last = { question, turn, guide, response, context: history.slice() };
  if (!response.error) {
    previous = {
      species: response.species,
      extraSpecies: response.extraSpecies,
      topic: response.topic,
      skill: response.skill
    };
    history.push({ question, answer: response.unknown ? '' : response.answer });
    if (history.length > 2) history.shift();
  }
  if (log.children.length > 50) log.firstElementChild.remove();
  finish(last);
  if (session && !response.locked && (response.unknown || response.uncertain)) await generate(last);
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
  last = null;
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
