import { models, canInstall, createLocal, modelState, removeModel, canPersist } from './local.js';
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
const installed = new Set();
const activeModel = document.getElementById('kkActive');
let selected;
let hasDownloads = false;
let temporary = false;
async function checkFiles() {
  installed.clear();
  hasDownloads = false;
  temporary = !(await canPersist());
  if (temporary) return;
  for (const id of Object.keys(models)) {
    const state = await modelState(id);
    if (!state.missing) installed.add(id);
    if (state.exists) hasDownloads = true;
  }
}
let builtIn;
let checking = false;
let boot;
let generating = false;
const remove = document.getElementById('kkDelete');
const dialog = document.getElementById('kkInstall');

function showSupport() {
  model.hidden = !builtIn && !installed.size && !canInstall();
  activeModel.textContent = session
    ? models[selected]?.title || 'Selaimen tekoäly'
    : model.hidden ? 'Kalastusopas · Tekoäly ei ole käytettävissä tällä laitteella' : 'Kalastusopas';
  model.disabled = Boolean(pending) && !generating;
  model.textContent = generating
    ? 'Keskeytä vastaus'
    : boot && !session
      ? 'Keskeytä lataus'
      : session
        ? 'Sulje tekoäly'
        : installed.size || builtIn === 'available'
          ? 'Avaa tekoäly'
          : 'Kokeile tekoälyä';
  model.classList.toggle('running', Boolean(session));
  remove.hidden = !hasDownloads || Boolean(boot);
}

async function onView() {
  const active = page.classList.contains('active');
  if (active) launch.setAttribute('aria-current', 'page');
  else launch.removeAttribute('aria-current');
  if (!active && dialog.open) dialog.close('cancel');
  if (!active || checking || boot) return;
  checking = true;
  await checkFiles();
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
  if (last && !pending && !boot) suggestions(last);
}
document.addEventListener('ff-view', onView);
onView();

function stopModel() {
  boot?.abort();
  boot = session = null;
  generating = false;
  showSupport();
}

function chooseModel() {
  const options = dialog.querySelectorAll('input[name="engine"]');
  const notice = document.getElementById('kkNotice');
  const confirm = dialog.querySelector('[value="ok"]');
  const phone = matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
  const recommended = !phone && navigator.deviceMemory >= 8 ? 'gemma' : 'qwen';
  const preferred = installed.has(selected) ? selected
    : installed.has(recommended) ? recommended
    : [...installed][0] || (builtIn === 'available' || !canInstall() ? 'native' : recommended);
  const form = dialog.querySelector('form');
  function label() {
    const id = form.elements.engine.value;
    const browser = id === 'native';
    const available = browser ? builtIn === 'available' : installed.has(id);
    confirm.textContent = available ? 'Avaa tekoäly' : 'Lataa tekoäly';
    notice.textContent = available
      ? 'Malli on jo laitteellasi. Tarkista tekoälyn antamat tiedot.'
      : browser
        ? 'Selain voi ladata useita gigatavuja kieli- ja käännösmalleja. Käytä mieluiten Wi-Fiä.'
        : temporary
          ? 'Vain tähän istuntoon. Malli ladataan uudelleen, kun avaat sen sulkemisen jälkeen. Käytä Wi-Fiä. Latauslähteet ovat Hugging Face ja jsDelivr.'
          : 'Käytä mieluiten Wi-Fiä. Malli ladataan Hugging Facesta ja ohjelmisto jsDelivristä. Voit poistaa latauksen myöhemmin.';
  }
  for (const input of options) {
    const row = input.closest('label');
    const info = row.querySelector('small');
    const id = input.value;
    const browser = id === 'native';
    row.hidden = browser ? !builtIn : !canInstall() && !installed.has(id);
    input.disabled = row.hidden;
    input.checked = id === preferred;
    info.dataset.original ??= info.textContent;
    info.textContent = browser
      ? (builtIn === 'available' ? 'Valmiina selaimessa' : 'Vaatii latauksen')
      : installed.has(id) ? 'Ladattu tälle laitteelle' : info.dataset.original;
  }
  form.onchange = label;
  label();
  return new Promise((resolve) => {
    dialog.returnValue = '';
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'ok' ? form.elements.engine.value : null);
    }, { once: true });
    dialog.showModal();
  });
}

async function startModel(requested = null) {
  if (boot || pending || dialog.open) return;
  const id = await chooseModel();
  if (!id || !page.classList.contains('active')) return;
  selected = id;
  // On a phone the composer can be a whole screen below the download button.
  if (!welcome.hidden) welcome.before(status);
  const useBuiltIn = id === 'native';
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
      : await createLocal(progress, signal, !installed.has(id), id, temporary);
    if (signal.aborted) return;
    session = ready;
    if (useBuiltIn) builtIn = 'available';
    else if (!temporary) { installed.add(id); hasDownloads = true; }
    progress('Tekoäly on valmis. Tarkista tärkeät tiedot.');
    showSupport();
    if (last && !pending) {
      if (requested === last || last.response.unknown) await generate(last);
      else suggestions(last);
    }
  } catch (error) {
    if (signal.aborted) return;
    if (useBuiltIn) builtIn = null;
    await checkFiles();
    if (signal.aborted) return;
    stopModel();
    status.textContent =
      error.message === 'storage'
        ? 'Selain ei salli mallin tallennusta. Avaa fastfishin.com tavallisessa selainikkunassa.'
        : error.message === 'space'
          ? 'Tallennustila ei riitä. Kokeile tavallisessa selainikkunassa tai vapauta tilaa.'
          : error.message === 'unsupported'
            ? 'Tämä selain ei tue ladattavaa mallia. Opas toimii edelleen.'
            : error.message === 'integrity'
              ? 'Latauksen tarkistus epäonnistui. Viallinen tiedosto poistettiin.'
              : ['download', 'size', 'incomplete'].includes(error.message)
                ? 'Mallin lataus keskeytyi. Tarkista yhteys ja kokeile uudelleen.'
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
    checkFiles().then(showSupport);
    status.textContent = '';
    if (last) suggestions(last);
    return;
  }
  startModel();
});

remove.addEventListener('click', async () => {
  if (
    !(await promptAction(
      'Poistetaanko Kalakaverin kaikki lataukset tältä laitteelta? Kalastusopas jää käyttöösi.'
    ))
  )
    return;
  try {
    for (const id of Object.keys(models)) await removeModel(id);
    installed.clear();
    hasDownloads = false;
    status.textContent = 'Kalakaverin lataukset on poistettu.';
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
  let aiButton;
  next.replaceChildren();
  if (
    !item.generated &&
    !response.locked &&
    !response.error &&
    (session || (!model.hidden && !boot))
  ) {
    const button = element('button', session ? 'Kysy myös tekoälyltä' : 'Kysy tekoälyltä');
    button.type = 'button';
    button.addEventListener('click', () => (session ? generate(item) : startModel(item)));
    if (response.unknown || session) next.append(button);
    else aiButton = button;
  }
  if (!response.unknown || !item.generated) suggest(response.follow);
  if (response.species && response.topic?.startsWith('lure')) suggest('Kuinka syvältä?');
  if (aiButton) next.append(aiButton);
}

function render(turn, response, generated = false) {
  const reply = element('div', '', 'kk-reply');
  reply.append(
    launch.querySelector('svg').cloneNode(true),
    element('strong', generated ? activeModel.textContent + ' · tekoäly voi erehtyä' : 'Kalakaveri'),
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
  status.textContent = 'Tekoäly miettii vastausta. Tämä voi kestää hetken…';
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
    if (history.length)
      history.at(-1).answer = response.unknown ? answer : response.answer.slice(0, 130) + ' ' + answer;
    status.textContent = '';
  } catch (error) {
    if (signal.aborted) return;
    item.guide.hidden = false;
    if (error.name === 'AbortError') stopModel();
    status.textContent = response.unknown
      ? 'Tekoäly ei saanut vastausta valmiiksi. Kokeile tarkempaa kysymystä.'
      : 'Tekoäly ei saanut vastausta valmiiksi. Näytän oppaan vinkin.';
  }
  finish(item);
}

async function ask(text) {
  const question = text.trim().slice(0, 800);
  if (!question || pending) return;
  // Close the on-screen keyboard before sizing the conversation.
  if (matchMedia('(pointer: coarse)').matches) field.blur();
  pending = new AbortController();
  const { signal } = pending;
  page.classList.add('kk-thread');
  clear.hidden = log.hidden = false;
  welcome.hidden = true;
  if (status.parentNode === page) form.before(status);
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
      skill: response.skill,
      caution: response.caution
    };
    if (response.caution) history.length = 0;
    else if (!response.locked) history.push({ question, answer: response.unknown ? '' : response.answer });
    if (history.length > 2) history.shift();
  }
  if (log.children.length > 50) log.firstElementChild.remove();
  finish(last);
  if (session && response.unknown && !response.locked) await generate(last);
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
  const interrupted = boot && !session;
  stopModel();
  if (interrupted) checkFiles().then(showSupport);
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
