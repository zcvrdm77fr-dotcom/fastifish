// API palvelee taustalla. Kirjautumissivu pysyy FastFishingin omassa osoitteessa.
const feedOrigin = 'https://saaliit-production.up.railway.app';
window.FASTFISH_API_BASE = location.pathname === '/saaliit' ? location.origin : feedOrigin;
if (['fastfishin.com', 'www.fastfishin.com'].includes(location.hostname)) {
  window.FASTFISH_ACCOUNT_URL = '/saaliit/';
}
