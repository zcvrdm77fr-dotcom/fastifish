// Saalista voi selata FastFishingissä. Kirjautuminen käyttää palvelimen omaa evästettä.
const feedOrigin = 'https://saaliit-production.up.railway.app';
window.FASTFISH_API_BASE = location.pathname === '/saaliit' ? location.origin : feedOrigin;
if (['fastfishin.com', 'www.fastfishin.com'].includes(location.hostname)) {
  window.FASTFISH_ACCOUNT_URL = feedOrigin + '/saaliit';
}

// Uudet ominaisuudet pidetään omissa tiedostoissaan, jotta suuri index.html ei kasva entisestään.
(function loadFastFishingNext(){
  ['/next-features.css', '/site-cleanup.css', '/adsense-quality.css'].forEach(function(href){
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = href;
    document.head.appendChild(css);
  });

  window.addEventListener('load', function(){
    if (!document.querySelector('script[data-fastfishing-cleanup]')) {
      var cleanup = document.createElement('script');
      cleanup.type = 'module';
      cleanup.src = '/site-cleanup.js';
      cleanup.dataset.fastfishingCleanup = '1';
      document.body.appendChild(cleanup);
    }

    if (!document.querySelector('script[data-fastfishing-quality]')) {
      var quality = document.createElement('script');
      quality.type = 'module';
      quality.src = '/adsense-quality.js';
      quality.dataset.fastfishingQuality = '1';
      document.body.appendChild(quality);
    }

    if (!document.querySelector('script[data-fastfishing-compat]')) {
      var compat = document.createElement('script');
      compat.type = 'module';
      compat.src = '/frontend-compat.js';
      compat.dataset.fastfishingCompat = '1';
      document.body.appendChild(compat);
    }

    if (!document.querySelector('script[data-fastfishing-next]')) {
      var script = document.createElement('script');
      script.type = 'module';
      script.src = '/next-features.js';
      script.dataset.fastfishingNext = '1';
      document.body.appendChild(script);
    }
  }, { once: true });
})();
