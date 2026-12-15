// Display-mainosyksiköiden tunnukset AdSensesta. Tyhjä arvo poistaa kyseisen paikan käytöstä.
(() => {
  const slots = {
    forecast: '4308155796',
    guide: '2995074124'
  };
  if (!['fastfishin.com', 'www.fastfishin.com'].includes(location.hostname) ||
      location.pathname.startsWith('/saaliit') || window.self !== window.top) return;

  const area = document.querySelector('main [data-ff-placement]');
  const slot = slots[area?.dataset.ffPlacement];
  const client = document.querySelector('meta[name="google-adsense-account"]')?.content;
  const loader = document.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?"]');
  if (!area || !area.hidden || !/^\d+$/.test(slot) || !client ||
      !loader || new URL(loader.src).searchParams.get('client') !== client) return;

  function prepare() {
    // Google hoitaa suostumuksen. Estetty lataus ei jätä aukkoa artikkeliin.
    if (typeof window.adsbygoogle?.push !== 'function' || !area.hidden) return;
    area.hidden = false;
    const label = document.createElement('span');
    label.id = 'ffPlacementLabel';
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

  if (location.hash === '#saaliit' && area.dataset.ffPlacement === 'forecast') {
    // Tällä syvälinkillä sovellus avaa saalisfeedin ennen mainospaikan tarkistusta.
    document.addEventListener('DOMContentLoaded', connect, { once: true });
  } else {
    connect();
  }

  function connect() {
    if (window.adsbygoogle) prepare();
    else loader.addEventListener('load', prepare, { once: true });
  }
})();
