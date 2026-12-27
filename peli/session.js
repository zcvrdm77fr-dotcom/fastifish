import { practice } from './practice.js';
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
const base = (local ? '' : window.FASTFISH_API_BASE) + '/api/';
function request(path, body) {
  return window.fishingClient.request(base + path, {
    signal: AbortSignal.timeout(7000),
    ...(body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {})
  });
}
let training;
const session = () => request('auth/me');
export async function connect(device = false) {
  training = null;
  const { user } = await session();
  if (!user) return null;
  const health = await request('health');
  if (!health.ok || !health.database) throw Error('Pelipalvelu ei ole käytettävissä.');
  // A legacy API can validate the existing cookie but cannot authorise scores.
  // Never downgrade on a denied request, a network error or a banned player.
  if (health.gameInventory === true) {
    const profile = await request('game/me');
    if (!device) return { ...profile, ranked: true };
  } else if (health.game === true) {
    await request('game/me');
  } else if (health.schemaVersion !== 9 && health.schemaVersion !== 10) {
    throw Error('Palvelinta päivitetään. Yritä pian uudelleen.');
  }
  if (!Number.isSafeInteger(user.id)) throw Error('Kirjaudu uudelleen.');
  training = practice(user, session);
  return { ...(await training('me')), ranked: health.gameInventory === true };
}
export function api(path, body) {
  return training ? training(path, body) : request('game/' + path, body);
}
