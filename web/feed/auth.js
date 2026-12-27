import { actions } from '../actions.js';
import { handleFeedNewPost } from './publish.js';
import { updateFeedWeightLimit, session, FEED_API_BASE, clearLegacyFeedToken, feedApi } from './session.js';
import { escapeHtml } from '../shared/html.js';
import { selection } from '../state.js';

function renderFeedAuth(){
  const card = document.getElementById('feedAuthCard');
  if (!card) return;

  // Palvelinta ei tavoiteta: kerrotaan se suoraan sen sijaan, että näytettäisiin kirjautumis-
  // lomake, joka ei voi toimia. Aiemmin lomake näytti toimivalta ja kaatui vasta lähetykseen.
  if (session.feedApiOffline) {
    card.innerHTML = `
      <h3 style="margin-top:0;">Saalisfeedi ei ole juuri nyt käytettävissä</h3>
      <p>${FEED_API_BASE
        ? 'Saaliskuvien palvelimeen ei saada yhteyttä. Kyseessä on todennäköisesti tilapäinen katko - kokeile hetken kuluttua uudelleen.'
        : 'Saaliiden jakaminen vaatii palvelimen, jota ei ole vielä otettu käyttöön. Kirjautuminen ja kuvien julkaisu avautuvat heti kun se on tehty.'}</p>
      <div class="feed-form-actions">
        <button class="btn" type="button" id="feedRetryBtn">Yritä uudelleen</button>
      </div>
    `;
    const retryBtn = document.getElementById('feedRetryBtn');
    if (retryBtn) retryBtn.addEventListener('click', () => {
      session.feedApiOffline = false;
      card.innerHTML = '<p>Yhdistetään...</p>';
      actions.initFeedPage();
    });
    return;
  }

  if (!session.feedUser && window.FASTFISH_ACCOUNT_URL) {
    const link = document.createElement('a');
    link.className = 'btn primary';
    link.href = window.FASTFISH_ACCOUNT_URL;
    link.textContent = selection.currentLang === 'fi' ? 'Lisää saalis · kirjaudu' : 'Sign in or share a catch';
    card.replaceChildren(link);
    return;
  }

  if (session.feedUser) {
    card.innerHTML = `
      <div class="feed-user-bar">
        <div class="feed-composer-identity">
          <span class="feed-composer-avatar" aria-hidden="true">${escapeHtml(String(session.feedUser.username || '?').charAt(0).toUpperCase())}</span>
          <span><strong>${escapeHtml(session.feedUser.username)}</strong></span>
        </div>
        <a href="/saaliit/tili.html" class="btn secondary">Oma tili</a>
        <button class="btn" type="button" id="feedLogoutBtn">Kirjaudu ulos</button>
      </div>
      <p class="feed-error" id="feedLogoutError" role="alert" hidden></p>
      <button class="btn primary feed-composer-toggle" type="button" id="feedComposerToggle" aria-controls="feedComposerForm" aria-expanded="false">Lisää saalis</button>
      <div class="feed-composer-form" id="feedComposerForm" hidden>
      <div class="feed-field">
        <label for="feedPostImage">Kuva (JPEG/PNG/WebP, enintään 8 Mt)</label>
        <p class="feed-expiry">Kuva poistuu 7 vuorokauden kuluttua. Ylläpidon kiinnittämä kuva säilyy, kunnes ylläpito poistaa sen.</p>
        <input type="file" id="feedPostImage" required accept="image/*">
        <img id="feedPostPreview" class="feed-post-preview" alt="Saaliskuvan esikatselu">
      </div>
      <details class="feed-catch-details">
        <summary>Lisää tietoja</summary>
        <div class="feed-catch-grid">
          <div class="feed-field feed-catch-wide">
            <label for="feedPostCaption">Kuvaus</label>
            <textarea id="feedPostCaption" maxlength="280"></textarea>
          </div>
          <div class="feed-field feed-catch-wide">
            <label for="feedPostSpecies">Kalalaji</label>
            <select id="feedPostSpecies">
              <option value="">Ei valintaa</option>
              <optgroup label="Petokalat">
                <option>Ahven</option><option>Hauki</option><option>Kuha</option><option value="Toutain">Leuciscus aspius</option>
              </optgroup>
              <optgroup label="Lohikalat">
                <option>Lohi</option><option>Taimen</option><option>Kirjolohi</option><option>Siika</option>
                <option>Muikku</option><option>Harjus</option>
              </optgroup>
              <optgroup label="Muut yleiset saaliskalat">
                <option>Made</option><option>Särki</option><option>Lahna</option><option>Säyne</option>
                <option>Sorva</option><option>Suutari</option><option>Karppi</option><option>Kiiski</option>
                <option>Salakka</option><option>Muu kala</option>
              </optgroup>
            </select>
          </div>
          <div class="feed-field">
            <label for="feedPostWeight">Paino (kg)</label>
            <input type="number" id="feedPostWeight" inputmode="decimal" min="0.001" step="0.001" aria-describedby="feedWeightHint">
            <small id="feedWeightHint" aria-live="polite"></small>
          </div>
          <div class="feed-field">
            <label for="feedPostLength">Pituus (cm)</label>
            <input type="number" id="feedPostLength" inputmode="decimal" min="0.1" max="500" step="0.1">
          </div>
          <div class="feed-field feed-catch-wide">
            <label for="feedPostLocation">Saantipaikka</label>
            <input type="text" id="feedPostLocation" maxlength="100">
            <label class="feed-location-share"><input type="checkbox" id="feedPostShareLocation"> Näytä saantipaikka julkisesti postauksessa</label>
          </div>
          <div class="feed-field feed-catch-wide">
            <label for="feedPostLure">Viehe tai syötti</label>
            <input type="text" id="feedPostLure" maxlength="100">
          </div>
          <p class="feed-catch-privacy">Kaikki kentät ovat vapaaehtoisia. Jaa tarkka kalapaikka vain, jos haluat sen näkyvän kaikille.</p>
        </div>
      </details>
      <div class="feed-form-actions">
        <button class="btn primary" type="button" id="feedPostSubmitBtn">Julkaise</button>
      </div>
      <p class="feed-hint">Kuva ja teksti tarkistetaan automaattisesti ennen julkaisua - epäasiallinen sisältö hylätään.</p>
      <p class="feed-error" id="feedPostError" hidden></p>
      </div>
    `;
    document.getElementById('feedPostSpecies').addEventListener('change',updateFeedWeightLimit);
    updateFeedWeightLimit();
    const composerToggle = document.getElementById('feedComposerToggle');
    const composerForm = document.getElementById('feedComposerForm');
    composerToggle.addEventListener('click', () => {
      const willOpen = composerForm.hidden;
      composerForm.hidden = !willOpen;
      composerToggle.setAttribute('aria-expanded', String(willOpen));
      composerToggle.textContent = willOpen ? 'Sulje lomake' : 'Lisää saalis';
      if (willOpen) document.getElementById('feedPostImage').focus();
    });
    document.getElementById('feedLogoutBtn').addEventListener('click', handleFeedLogout);
    document.getElementById('feedPostSubmitBtn').addEventListener('click', handleFeedNewPost);
    const fileInput = document.getElementById('feedPostImage');
    const preview = document.getElementById('feedPostPreview');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) { preview.style.display = 'none'; return; }
      preview.src = URL.createObjectURL(file);
      preview.style.display = 'block';
    });
    return;
  }

  const isSignup = session.feedAuthMode === 'signup';
  card.innerHTML = `
    <div class="feed-guest-intro">
      <span class="feed-guest-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21q0-7 8-7t8 7"/></svg></span>
      <div class="feed-guest-copy">
        <strong>Jaa oma saaliisi</strong>
        <span>Julkaise kuva, tykkää ja kommentoi muiden saaliita.</span>
      </div>
    </div>
    <button class="btn primary feed-auth-toggle" type="button" id="feedAuthToggle" aria-expanded="${session.feedAuthExpanded}">${session.feedAuthExpanded ? 'Sulje' : 'Kirjaudu tai luo tili'}</button>
    <div class="feed-auth-form" id="feedAuthForm" ${session.feedAuthExpanded ? '' : 'hidden'}>
      <h3>${isSignup ? 'Luo käyttäjä' : 'Kirjaudu sisään'}</h3>
      <div class="feed-field">
        <label for="feedUsername">Käyttäjänimi</label>
        <input type="text" id="feedUsername" autocomplete="username" maxlength="20">
      </div>
      <div class="feed-field">
        <label for="feedPassword">Salasana</label>
        <input type="password" id="feedPassword" autocomplete="${isSignup ? 'new-password' : 'current-password'}">
      </div>
      <div class="feed-form-actions">
        <button class="btn primary" type="button" id="feedAuthSubmitBtn">${isSignup ? 'Luo käyttäjä' : 'Kirjaudu'}</button>
        <button class="feed-switch-mode" type="button" id="feedSwitchModeBtn">${isSignup ? 'Onko sinulla jo tili? Kirjaudu' : 'Ei vielä tiliä? Luo käyttäjä'}</button>
      </div>
      ${isSignup ? '<p class="feed-hint">3-20 merkkiä (kirjaimet, numerot, - ja _), salasana vähintään 8 merkkiä. Käyttäjänimi tarkistetaan automaattisesti.</p>' : ''}
      <p class="feed-error" id="feedAuthError" hidden></p>
    </div>
  `;
  document.getElementById('feedAuthToggle').addEventListener('click', () => {
    session.feedAuthExpanded = !session.feedAuthExpanded;
    renderFeedAuth();
    if (session.feedAuthExpanded) document.getElementById('feedUsername').focus();
  });
  document.getElementById('feedAuthSubmitBtn').addEventListener('click', () => submitFeedAuth(isSignup ? 'signup' : 'login'));
  document.getElementById('feedSwitchModeBtn').addEventListener('click', () => {
    session.feedAuthMode = isSignup ? 'login' : 'signup';
    renderFeedAuth();
  });
}

function setFeedAuthBusy(busy){
  const btn = document.getElementById('feedAuthSubmitBtn');
  if (btn) btn.disabled = busy;
}
function showFeedAuthError(msg){
  const el = document.getElementById('feedAuthError');
  if (el) { el.textContent = msg; el.hidden = !msg; }
}

async function submitFeedAuth(action){
  const username = document.getElementById('feedUsername').value.trim();
  const password = document.getElementById('feedPassword').value;
  showFeedAuthError('');
  setFeedAuthBusy(true);
  try {
    const data = await feedApi('/api/auth/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    clearLegacyFeedToken();
    session.feedUser = { username: data.username };
    renderFeedAuth();
  } catch(e) {
    showFeedAuthError(e.message);
    if (e.offline) renderFeedAuth();
  } finally {
    setFeedAuthBusy(false);
  }
}

async function handleFeedLogout(){
  try {
    await feedApi('/api/auth/logout', { method: 'POST' });
  } catch {
    const error = document.getElementById('feedLogoutError');
    if (error) {
      error.textContent = 'Uloskirjautumista ei voitu vahvistaa. Tarkista yhteys ja yritä uudelleen.';
      error.hidden = false;
    }
    return;
  }
  clearLegacyFeedToken();
  session.feedUser = null;
  session.feedAuthMode = 'login';
  session.feedAuthExpanded = false;
  renderFeedAuth();
}

export { renderFeedAuth };
