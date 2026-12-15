// Saalista voi selata FastFishingissä. Kirjautuminen käyttää palvelimen omaa evästettä.
const feedOrigin = 'https://saaliit-production.up.railway.app';
window.FASTFISH_API_BASE = location.pathname === '/saaliit' ? location.origin : feedOrigin;
if (['fastfishin.com', 'www.fastfishin.com'].includes(location.hostname)) {
  window.FASTFISH_ACCOUNT_URL = feedOrigin + '/saaliit';
}

// Anna selaimen piirtää sisältö järjestelmäfontilla verkkofonttien latautuessa.
const homeFonts = document.getElementById('homeFonts');
if (homeFonts) {
  const showFonts = () => { homeFonts.media = 'all'; };
  homeFonts.addEventListener('load', showFonts, { once: true });
  if (homeFonts.sheet) showFonts();
}
