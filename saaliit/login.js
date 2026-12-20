// Pidä salasana erillään etusivun mainosskripteistä.
const form = document.querySelector('form');
const heading = form.querySelector('h1');
const username = document.getElementById('username');
const password = document.getElementById('password');
const submit = form.querySelector('[type=submit]');
const toggle = form.querySelector('[type=button]');
const message = document.getElementById('error');
let signup = false;

function setBusy(busy) {
  submit.disabled = toggle.disabled = busy;
}

function showError(text) {
  message.textContent = text;
  message.hidden = !text;
}

toggle.addEventListener('click', () => {
  signup = !signup;
  heading.textContent = signup ? 'Luo tili' : 'Kirjaudu sisään';
  submit.textContent = signup ? 'Luo tili' : 'Kirjaudu';
  toggle.textContent = signup ? 'Onko sinulla jo tili? Kirjaudu' : 'Ei vielä tiliä? Luo tili';
  password.autocomplete = signup ? 'new-password' : 'current-password';
  password.value = '';
  document.getElementById('hint').hidden = !signup;
  showError('');
  username.focus();
});

async function request(action, body) {
  const response = await fetch(window.FASTFISH_API_BASE + '/api/auth/' + action, {
    credentials: 'include', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000),
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Kirjautuminen epäonnistui.');
  return result;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  setBusy(true);
  showError('');
  let created = false;
  try {
    const account = await request(signup ? 'signup' : 'login', {
      username: username.value.trim(), password: password.value
    });
    created = signup;
    password.value = '';
    const { user } = await request('me');
    if (!user || user.username !== account.username) {
      showError((created ? 'Tili luotiin. ' : '') + 'Istunto ei tallentunut. Tarkista selaimen evästeasetukset ja kirjaudu uudelleen.');
      return;
    }
    const route = location.hash.match(/^#kisa(=([a-f0-9]{32}|[1-9]\d{0,14}|uusi|liity))?$/);
    location.replace(route ? '/kisa/omat.html' + (route[2] ? '#' + route[2] : '') : location.hash === '#uusi' ? '/#uusi-saalis' : '/#saaliit');
  } catch (error) {
    const text = error.constructor === Error ? error.message : 'Yhteys katkesi. Yritä hetken kuluttua uudelleen.';
    showError((created ? 'Tili luotiin. ' : '') + text);
  } finally {
    setBusy(false);
  }
});

if (window.top === window && window.FASTFISH_API_BASE) setBusy(false);
else showError('Avaa kirjautumissivu suoraan FastFishingissä ja päivitä sivu.');
