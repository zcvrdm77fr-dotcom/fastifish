// Feed, account and contest endpoints return JSON, including on validation failures.
(() => {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
  const imageUrl = (base, path) => /^\/uploads\/[a-f0-9]{32}\.jpg$/.test(path) ? base + path : '';

  async function request(url, options = {}, unavailable = 'Yhteys katkesi. Yritä uudelleen.') {
    const timeout = options.body instanceof FormData ? 145000 : 22000;
    let response, data;
    try {
      response = await fetch(url, {
        credentials: 'include',
        signal: AbortSignal.timeout(timeout),
        ...options,
        redirect: 'error',
        cache: 'no-store'
      });
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new TypeError('Expected JSON');
      }
      data = await response.json();
    } catch (cause) {
      throw Object.assign(new Error(unavailable, { cause }), { offline: true });
    }
    if (!response.ok) {
      throw Object.assign(new Error(data?.error || 'Pyyntö epäonnistui.'), { status: response.status });
    }
    return data;
  }

  window.fishingClient = Object.freeze({ escapeHtml, imageUrl, request });
})();
