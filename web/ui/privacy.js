import { storage } from '../shared/storage.js';

function clearLegacyConsentState() {
  storage.removeItem('cookie_consent');
}

function renderConsentBanner() {
  // Mainos- ja analytiikkasuostumus kuuluu nyt Google-certified CMP:lle. Vanha FastFishing-banneri
  // poistetaan myös DOM:sta, jotta Googlen European regulations -viestin päälle ei tule toista dialogia.
  document.getElementById("consentBanner")?.remove();
  clearLegacyConsentState();
}

function openGooglePrivacyChoices() {
  if (!window.googlefc?.showRevocationMessage) {
    location.assign('/hauen-kalastus.html#suostumus');
    return;
  }
  const button = document.getElementById('changeConsentBtn');
  let status = document.getElementById('consentStatus');
  if (!status) {
    status = document.createElement('span');
    status.id = 'consentStatus';
    status.setAttribute('role','status');
    button.after(status);
  }
  status.textContent = ' Avataan asetuksia…';
  const unavailable = setTimeout(() => {
    status.textContent = ' Googlen asetuksia ei saatu avattua. Tarkista selaimen sisältöestot ja yritä uudelleen.';
  }, 4000);
  window.googlefc = window.googlefc || {};
  window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
  const showChoices = () => {
    if (typeof window.googlefc.showRevocationMessage !== 'function') return false;
    window.googlefc.showRevocationMessage();
    clearTimeout(unavailable);
    status.textContent = '';
    return true;
  };
  if (showChoices()) return;
  window.googlefc.callbackQueue.push({ CONSENT_API_READY: showChoices });
}

export { renderConsentBanner, openGooglePrivacyChoices };
