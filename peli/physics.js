// Input times are recorded by the server. The renderer extrapolates the last
// acknowledged state with the same deterministic, 20 ms integration steps.
export const ROUND = 75000,
  WINDOW = 1530,
  LOW = 30,
  HIGH = 74;
export const catchTypes = {
  sarki: 'Särki',
  kiiski: 'Kiiski',
  taimen: 'Taimen',
  rautu: 'Rautu',
  suurhauki: 'Suurhauki',
  ahven: 'Ahven',
  hauki: 'Hauki',
  kuha: 'Kuha',
  siika: 'Siika',
  made: 'Made',
  lohi: 'Lohi',
  kaksi: '2 kilon siika',
  jari: 'Jari',
  saapas: 'Kumisaapas',
  tukki: 'Uppotukki',
  katiska: 'Naapurin katiska-kylläisyys',
  tolkki: 'Ruosteinen kaljatölkki'
};
export const junk = (id) => ['saapas', 'tukki', 'katiska', 'tolkki'].includes(id);
export const special = (id) => id === 'jari' || id === 'kaksi' || id === 'suurhauki';
export function advance(f, now) {
  const low = LOW - (f.widen || 0),
    high = HIGH + (f.widen || 0);
  const limit = Math.min(now, f.started + 12500);
  while (f.at < limit && !f.out) {
    const ms = Math.min(20, limit - f.at),
      s = (f.at - f.started) * 0.001;
    const surge = (5 + f.power * 3) * Math.sin(s * 3.6 + f.phase) + 4 * Math.cos(6 * s);
    f.tension += (((f.held ? 32 : -23) + surge + f.power * 1.6) * ms) / 1000;
    f.at += ms;
    const green = f.tension >= low && f.tension <= high;
    f.progress += green ? ms * (f.speed || 1) * (f.held ? 1.14 : 0.83) : 0;
    f.risk = green ? Math.max(0, f.risk - ms * 2) : f.risk + ms;
    if (f.risk >= 900 + (f.grace || 0) || f.tension <= 0 || f.tension >= 100)
      f.out = f.tension < low ? 'slack' : 'snap';
    else if (f.progress >= f.goal) f.out = 'landed';
  }
  if (!f.out && limit >= f.started + 12500) f.out = 'slack';
  return f;
}
export function eventTime(now, round) {
  return Math.max(0, Math.ceil((round.ends - now) / 1000));
}
export function level(f) {
  return Math.min(1, f.progress / f.goal);
}

// A pass through the centre every 1.2s. Missing is a normal cast.
export const aim = (ms) => 50 - Math.cos((Math.max(0, ms) * Math.PI) / 1200) * 46;
export const onTarget = (ms) => Math.abs(aim(ms) - 50) <= 19;
