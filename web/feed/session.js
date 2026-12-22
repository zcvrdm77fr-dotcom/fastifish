import { storage } from '../shared/storage.js';

const session = {};

// --- Saalisfeedi: käyttäjätilit, kuvan lataus, feedin selaus -------------------------------
session.feedMaxKg = {};
function updateFeedWeightLimit(){
  const species = document.getElementById('feedPostSpecies')?.value;
  const input = document.getElementById('feedPostWeight');
  const hint = document.getElementById('feedWeightHint');
  if (!input || !hint) return;
  const limit = session.feedMaxKg[species];
  if (limit) input.max = String(limit);
  else input.removeAttribute('max');
  hint.textContent = limit ? 'Enintään '+limit.toLocaleString('fi-FI')+' kg' :
    species ? 'Enintään kolme desimaalia' : 'Valitse laji, jos ilmoitat painon.';
}
session.feedUser = null;
session.feedAuthMode = 'login'; // 'login' | 'signup'
session.feedAuthExpanded = false;
session.feedCursor = null; // Kiinnitystila ja id muodostavat yhdessä sivutusavaimen.
session.feedExpiryTimer = undefined;
session.feedClockOffset = 0;
const feedNow = () => Date.now() + session.feedClockOffset;
session.feedHasMore = true;
session.feedLoading = false;
session.feedPosts = [];
session.feedApiOffline = false; // tosi jos palvelinta ei ole määritetty tai se ei vastaa

// Saalisfeedin palvelin voi olla eri osoitteessa kuin itse sivusto: GitHub Pages tarjoilee vain
// staattisia tiedostoja, joten API ajetaan muualla (ks. web/feed/feed-config.js ja docs/DEPLOY.md). Tyhjä arvo
// tarkoittaa samaa osoitetta - oikea asetus vain kun sivustoa ajetaan itse "npm start":lla.
const FEED_API_BASE = String(window.FASTFISH_API_BASE || '').trim().replace(/\/+$/, '');
function feedAssetUrl(path) {
  return window.fishingClient.imageUrl(FEED_API_BASE, path);
}

// Istunto kulkee feedin palvelimen HttpOnly-evästeessä. Vanha
// localStorage-bearer poistetaan heti, jotta sivun JavaScript ei säilytä käyttökelpoista
// 30 päivän kirjautumistunnusta.
function clearLegacyFeedToken(){
  storage.removeItem('ff_session_token');
}

async function feedApi(path, options) {
  const unavailable = FEED_API_BASE
    ? 'Saalisfeedin palvelimeen ei juuri nyt saada yhteyttä. Yritä hetken kuluttua uudelleen.'
    : 'Saalisfeedin palvelinta ei ole vielä otettu käyttöön.';
  try {
    const data = await window.fishingClient.request(FEED_API_BASE + path, options, unavailable);
    session.feedApiOffline = false;
    return data;
  } catch (error) {
    session.feedApiOffline = Boolean(error.offline);
    if (error.status === 401) clearLegacyFeedToken();
    throw error;
  }
}

// Older servers may only expose DELETE. Never retry authorization or validation failures.
async function removeFeedItem(path) {
  try {
    await feedApi(path + '/delete', { method: 'POST' });
  } catch (error) {
    if (error.status !== 404) throw error;
    await feedApi(path, { method: 'DELETE' });
  }
}

async function fetchFeedUser(){
  try {
    const data = await feedApi('/api/auth/me');
    session.feedUser = data.user;
    if (!session.feedUser) clearLegacyFeedToken();
  } catch(e) {
    session.feedUser = null;
  }
}

export { session, updateFeedWeightLimit, feedNow, FEED_API_BASE, feedAssetUrl, clearLegacyFeedToken, feedApi, removeFeedItem, fetchFeedUser };
