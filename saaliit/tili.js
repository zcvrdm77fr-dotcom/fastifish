(() => {
  const by = (id) => document.getElementById(id);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const root = local ? '' : window.FASTFISH_API_BASE;
  let currentId;
  const game = location.hash.endsWith('peli');
  const resetting = location.hash.startsWith('#palau');
  const login = by('login');
  if (game) {
    login.href += '#peli';
    by('back').href = '/peli/';
    by('back').textContent = '← Jarijahti';
  }
  const api = (path, body) =>
    window.fishingClient.request(
      root + '/api/auth/' + path,
      body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          }
        : {}
    );
  // Health is advisory here. A failed health probe must not block logout.
  window.fishingClient
    .request(root + '/api/health')
    .then(({ schemaVersion }) => {
      if (schemaVersion !== 9) return;
      by('legacyHelp').hidden = false;
      by('reset').hidden = true;
      by('recovery').hidden = true;
      by('delete').closest('details').hidden = true;
    })
    .catch(() => {});
  if (resetting) {
    document.querySelector('h1').textContent = 'Palauta salasana';
    by('reset').hidden = false;
    login.hidden = false;
  } else
    api('me')
      .then(({ user }) => {
        if (!user) {
          login.hidden = false;
          return;
        }
        currentId = user.id;
        by('status').textContent = user.username;
        by('manage').hidden = false;
      })
      .catch((err) => (by('error').textContent = err.message));
  by('leave').onclick = async () => {
    try {
      await api('logout', {});
      location.replace(by('back').href);
    } catch (err) {
      by('error').textContent = err.message;
    }
  };
  document.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target,
      button = form.querySelector('button');
    if (button.disabled) return;
    const body = Object.fromEntries(new FormData(form));
    if (form.id === 'delete') body.confirm = body.confirm === 'on';
    button.disabled = true;
    by('error').textContent = '';
    by('paper').textContent = '';
    by('saved').hidden = true;
    try {
      const answer = await api(form.id, body);
      form.reset();
      if (answer.recovery) {
        by('paper').textContent = answer.recovery;
        by('saved').hidden = false;
        if (resetting) {
          by('reset').hidden = true;
          by('status').textContent = 'Salasana vaihdettu.';
        }
        by('saved').scrollIntoView({ block: 'center' });
      } else if (form.id === 'delete') {
        by('manage').hidden = true;
        try {
          localStorage.removeItem('ff-jarijahti-practice-1.' + currentId);
        } catch {}
        by('status').textContent = 'Tilisi on poistettu.';
        login.hidden = false;
      }
    } catch (err) {
      by('error').textContent = err.message;
      by('error').scrollIntoView({ block: 'center' });
    } finally {
      button.disabled = false;
    }
  });
  window.addEventListener('pagehide', () => {
    by('paper').textContent = '';
    document.querySelectorAll('form').forEach((f) => f.reset());
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
})();
