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

    let near = !('IntersectionObserver' in window);
    let viewport, size;
    function request() {
      if (!near || area.clientWidth < 250 || area.querySelector('ins')) return;
      viewport?.disconnect();
      size?.disconnect();
      const unit = document.createElement('ins');
      unit.className = 'adsbygoogle FastFishing_Banner';
      unit.dataset.adClient = client;
      unit.dataset.adSlot = slot;
      unit.dataset.adFormat = area.dataset.ffPlacement === 'forecast' ? 'horizontal' : 'auto';
      unit.dataset.fullWidthResponsive = 'true';
      area.append(unit);
      // Selaimen sisältösuodatin voi piilottaa täytetynkin yksikön.
      // Poista tällöin pelkkä tilavaraus. Älä yritä ohittaa suodatinta.
      const checkDisplay = () => {
        area.classList.toggle('ff-suppressed', getComputedStyle(unit).display === 'none');
      };
      checkDisplay();
      if ('ResizeObserver' in window) new ResizeObserver(checkDisplay).observe(unit);
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        area.hidden = true;
      }
    }

    // Reitti voi avautua ennen kuin sen sarake on ehtinyt leventyä.
    if ('ResizeObserver' in window) {
      size = new ResizeObserver(request);
      size.observe(area);
    }
    if ('IntersectionObserver' in window) {
      viewport = new IntersectionObserver(entries => {
        near = entries.some(entry => entry.isIntersecting);
        request();
      }, { rootMargin: area.dataset.ffPlacement === 'forecast' ? '640px 0px' : '360px 0px' });
      viewport.observe(area);
    } else {
      request();
      window.addEventListener('resize', request);
      window.addEventListener('hashchange', request);
      document.addEventListener('ff-view', request);
    }
  }

  function connect() {
    // Julkisella sivulla on korkeintaan kaksi käsin määriteltyä mainospaikkaa.
    Array.from(areas).slice(0, 2).forEach(prepare);
  }

  // Odota ensimmäistä näkymää sekä lataajaa. Estetty lataus ei jätä varausta.
  function ready() {
    if (typeof window.adsbygoogle?.push === 'function') connect();
    else loader.addEventListener('load', connect, { once: true });
  }
  if (document.readyState === 'complete') ready();
  else document.addEventListener('DOMContentLoaded', ready, { once: true });
})();
