(() => {
  const root = document.documentElement;
  const key = 'color_theme';
  const cookie = () => document.cookie.match(/(?:^|; )color_theme=(dark|light)/)?.[1];
  function initialTheme() {
    try {
      const value = localStorage.getItem(key) || cookie();
      return value === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }
  root.dataset.theme = initialTheme();
  document.addEventListener('click', event => {
    const button = event.target.closest('#themeToggle, #themeToggleFab, #themeToggleBtn');
    if (!button) return;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      document.cookie = key + '=' + next + '; Max-Age=31536000; Path=/; SameSite=Lax';
      localStorage.setItem(key, next);
    } catch {
      // The current page still works in browsers that block persistent storage.
      root.dataset.themePersistence = 'session';
    }
  });
})();
