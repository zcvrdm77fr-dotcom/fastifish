// The container checks health only. Deployment probes also exercise the protected route.
import { pathToFileURL } from 'node:url';

export async function checkJarijahti(origin, healthOnly = false) {
  const request = (path) =>
    fetch(new URL(path, origin), {
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });
  const response = await request('/api/health');
  if (response.status !== 200) throw new Error('health HTTP ' + response.status);
  const x = await response.json();
  const missing = [
    'ok',
    'database',
    'postMetadata',
    'cookieOnlySessions',
    'competitionPhotos',
    'game',
    'gameInventory'
  ].filter((key) => x?.[key] !== true);
  if (!Number.isSafeInteger(x?.schemaVersion) || x.schemaVersion < 12)
    missing.push('schemaVersion >= 12');
  if (x?.backup?.failed !== false) missing.push('backup.failed = false');
  if (missing.length)
    throw new Error('API v' + Number(x?.schemaVersion) + ' missing: ' + missing.join(', '));
  if (!healthOnly) {
    const me = await request('/api/game/me');
    await me.body?.cancel();
    if (me.status !== 401) throw new Error('Anonymous game/me HTTP ' + me.status + ', expected 401');
  }
  return x.schemaVersion;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const version = await checkJarijahti(process.argv[2], process.argv[3] === '--health-only');
    console.log('OK Jarijahti API v' + version);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
