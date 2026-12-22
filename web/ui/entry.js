// Pick a layout before the first paint. The route modules take over after startup.
(() => {
  const root = document.documentElement;
  const entry = location.pathname === '/saaliit' ? 'saaliit' : location.hash.slice(1);
  if (window.innerWidth < 820) root.dataset.compact = 'true';
  if (entry) root.dataset.entry = entry;
  if (location.pathname.endsWith('/pilkki.html')) root.dataset.iceStart = 'true';

  // Fall back to the static page if modules cannot start.
  window.addEventListener(
    'load',
    () => {
      delete root.dataset.compact;
      delete root.dataset.entry;
      delete root.dataset.iceStart;
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {
          root.dataset.offlineCache = 'unavailable';
        });
      }
    },
    { once: true }
  );
})();
