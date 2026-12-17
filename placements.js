// Display-mainosyksiköiden tunnukset AdSensesta. Tyhjä arvo poistaa kyseisen paikan käytöstä.
(() => {
  const slots = {
    forecast: '4308155796',
    guide: '2995074124'
  };
  if (!['fastfishin.com', 'www.fastfishin.com'].includes(location.hostname) ||
      location.pathname.startsWith('/saaliit') || window.self !== window.top) return;

  const areas = document.querySelectorAll('main [data-ff-placement]');
  const client = document.querySelector('meta[name="google-adsense-account"]')?.content;
  const loader = document.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?"]');
  if (!areas.length || !client || !loader || new URL(loader.src).searchParams.get('client') !== client) return;

  function prepare(area, index) {
    const slot = slots[area.dataset.ffPlacement];
    if (!area.hidden || !/^\d+$/.test(slot)) return;
    area.hidden = false;
    const label = document.createElement('span');
    label.id = 'ffPlacementLabel-' + index;
    label.className = 'ff-placement-label';
    label.innerHTML = '<span lang="fi">Mainos</span><span lang="en">Advertisement</span>';
    area.setAttribute('aria-labelledby', label.id);
    area.append(label);

    function request() {
      if (area.clientWidth < 250 || area.querySelector('ins')) return;
      const unit = document.createElement('ins');
      unit.className = 'adsbygoogle FastFishing_Banner';
      unit.dataset.adClient = client;
      unit.dataset.adSlot = slot;
      unit.dataset.adFormat = area.dataset.ffPlacement === 'forecast' ? 'horizontal' : 'auto';
      unit.dataset.fullWidthResponsive = 'true';
      area.append(unit);
      try {
        window.adsbygoogle.push({});
      } catch {
        area.hidden = true;
      }
    }

    // Kelimittari on piilossa karttaa käytettäessä. Älä pyydä mainosta
    // nollalevyiseen näkymään tai uudelleen välilehden vaihtuessa.
    if (!('IntersectionObserver' in window)) {
      request();
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && area.clientWidth >= 250) {
        observer.disconnect();
        request();
      }
    }, { rootMargin: area.dataset.ffPlacement === 'forecast' ? '640px 0px' : '360px 0px' });
    observer.observe(area);
  }

  // Anna sovelluksen piilottaa muut välilehdet myös suoran linkin kautta saavuttaessa.
  if (areas.length > 1 || location.hash === '#saaliit') {
    document.addEventListener('DOMContentLoaded', connect, { once: true });
  } else {
    connect();
  }

  function connect() {
    function prepareAll() {
      if (typeof window.adsbygoogle?.push === 'function') areas.forEach(prepare);
    }
    if (window.adsbygoogle) prepareAll();
    else loader.addEventListener('load', prepareAll, { once: true });
  }
})();
