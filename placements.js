// Only standalone articles use AdSense. Never add the loader to the SPA.
(() => {
  if (!['fastfishin.com', 'www.fastfishin.com'].includes(location.hostname) ||
      window.self !== window.top) return;
  if (location.hash === '#suostumus') {
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    document.querySelector('main').prepend(status);
    status.textContent = 'Avataan Googlen tietosuoja-asetuksia…';
    const timer = setTimeout(() => {
      status.textContent = 'Asetuksia ei saatu avattua. Tarkista selaimen sisältöestot ja yritä uudelleen.';
    }, 5000);
    const cmp = window.googlefc = window.googlefc || {};
    const show = () => {
      if (typeof cmp.showRevocationMessage !== 'function') return;
      clearTimeout(timer);
      cmp.showRevocationMessage();
      status.remove();
    };
    if (typeof cmp.showRevocationMessage === 'function') show();
    else (cmp.callbackQueue = cmp.callbackQueue || []).push({ CONSENT_API_READY: show });
  }
  const area = document.querySelector('main [data-ff-placement="guide"]');
  const unit = area?.querySelector('ins.adsbygoogle');
  const client = document.querySelector('meta[name="google-adsense-account"]')?.content;
  if (!unit || !client || unit.dataset.adClient !== client || !unit.dataset.adSlot) return;
  let observer;
  function request() {
    if (area.clientWidth < parseFloat(getComputedStyle(area).getPropertyValue('--slot-width')) || !unit.offsetWidth) return;
    observer?.disconnect();
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) request();
    }, { rootMargin: '360px 0px' });
    observer.observe(area);
  } else request();
})();
