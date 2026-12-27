// Device-only, unranked save. Never submit the device's round, pack or score
// to the game server. Session validation always goes through Saalisvirta.
import { start, act, update, challenge, dates, visible } from './engine.js';
import { starter } from './catalog.js';
import { junk } from './physics.js?v=2';
import { fail, trade, storeCatch } from './economy.js';

const draw = (n) => Math.floor(Math.random() * n);
const keyFor = (id) => 'ff-jarijahti-practice-1.' + id;
export function practice(account, check) {
  const key = keyFor(account.id);
  const load = () => {
    const data = localStorage.getItem(key);
    if (!data)
      return { stats: { pack: starter(), book: {}, record: 0, biggest: 0, streak: 0, today: 0 } };
    try {
      const save = JSON.parse(data);
      if (save?.stats?.pack?.gear) return save;
    } catch {}
    fail('Harjoituksen tallennus ei aukea. Tarkista selaimen sivustotiedot.');
  };
  let verified = Date.now();
  function save(progress) {
    try {
      localStorage.setItem(key, JSON.stringify(progress));
    } catch {
      fail('Tallennus ei onnistunut. Salli sivustotiedot selaimessa.');
    }
  }
  async function call(path, body) {
    if (path !== 'me' && (path !== 'action' || Date.now() - verified > 25000)) {
      const { user } = await check();
      if (user?.id !== account.id) fail('Kirjaudu uudelleen.', 401);
      verified = Date.now();
    }
    const progress = load(),
      { stats } = progress,
      now = Date.now();
    const day = dates(now).day;
    if (stats.challengeDay !== day) {
      stats.goal = challenge(day);
      stats.challengeDay = day;
      stats.today = 0;
    }
    const current = progress.round;
    if (path === 'me')
      return {
        now,
        joined: !!progress.joined,
        username: account.username,
        practice: true,
        round: current && current.ends > now && current.phase !== 'done' ? visible(current) : null,
        stats: progress.joined ? stats : null
      };
    if (path === 'join' && body.age13 === true) {
      progress.joined = true;
      save(progress);
      return { stats };
    }
    if (!progress.joined) fail('Vahvista pelin ikäraja.', 403);
    if (path === 'trade') {
      if (current && current.ends > now && current.phase !== 'done')
        fail('Pelaa ensin kierros loppuun.');
      const delta = trade(stats.pack, body);
      save(progress);
      return { stats, delta };
    }
    if (path === 'action' && (!current || body.round !== current.id || body.seq !== current.seq))
      fail('Kierros on muuttunut. Jatka yhdellä välilehdellä.');
    if (!['action', 'start'].includes(path)) fail('Harjoittelussa ei ole yhteistä tuloslistaa.');
    const before = current?.phase;
    const card = current && update(current, now);
    if (card) {
      const fish = !junk(card.id);
      card.first = !stats.book[card.id];
      card.record = fish && stats.biggest > 0 && card.grams > stats.biggest;
      stats.book[card.id] = Math.max(stats.book[card.id] || 0, card.grams || 1);
      stats.streak = Math.max(stats.streak, current.combo);
      stats.record = Math.max(current.score, stats.record);
      stats.biggest = Math.max(current.grams, stats.biggest);
      if (fish) {
        card.challenge = ++stats.today === stats.goal;
        storeCatch(stats.pack, current, card);
      }
    }
    if (path === 'start') {
      if (!current || current.phase === 'done') progress.round = start(now, String(now), stats.pack);
    } else {
      if (before === current.phase || body.action === 'finish') act(current, body.action, now, draw);
      current.seq++;
    }
    save(progress);
    return { now, round: visible(progress.round), stats };
  }
  return call;
}
