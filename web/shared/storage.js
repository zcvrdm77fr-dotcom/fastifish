// Safe localStorage wrapper to prevent crashes in private tabs or restrictive WebViews where localStorage throws SecurityErrors
const storage = {
  getItem(key) {
    try {
      const val = localStorage.getItem(key);
      if (val !== null) return val;
    } catch (e) {
      // Ignore and fallback to cookie
    }
    try {
      const nameEQ = key + "=";
      const ca = document.cookie.split(';');
      for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return decodeURIComponent(c.substring(nameEQ.length, c.length));
      }
    } catch (e) {
      // Ignore
    }
    return this._fallback[key] || null;
  },
  setItem(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // Ignore
    }
    try {
      const date = new Date();
      date.setTime(date.getTime() + (365 * 24 * 60 * 60 * 1000));
      const expires = "; expires=" + date.toUTCString();
      document.cookie = key + "=" + encodeURIComponent(value) + expires + "; path=/; SameSite=Lax";
    } catch (e) {
      // Ignore
    }
    this._fallback[key] = value;
  },
  removeItem(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      // Ignore
    }
    try {
      document.cookie = key + "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax";
    } catch (e) {
      // Ignore
    }
    delete this._fallback[key];
  },
  _fallback: {}
};

export { storage };
