// Suuntaa-antava talvimalli. Pisteet eivät ole saaliin todennäköisyys tai jääarvio.
// Valoikkuna on lajikohtainen. Jään ja lumen valonläpäisyä ei tunneta.
// Tuuli ja pakkasen kireys kuvaavat pilkkijän olosuhteita, eivät aallokkoa.
const hour = 3600000;
const lightWeights = {
  //          päivä, hämärä, yö
  perch:     [ 15,   7, -16],
  zander:    [  0,  18,   5],
  pike:      [  9,  13, -10],
  whitefish: [ 14,   3, -13],
  burbot:    [-16,   7,  19]
};
const inRange = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
const complete = row => row && inRange(row.pressure, 850, 1100)
  && inRange(row.temperature, -60, 45) && inRange(row.wind, 0, 80) && inRange(row.cloud, 0, 100);

function evaluate(row, previous, species) {
  const { timestamp, rise, set, pressure, temperature, wind, cloud } = row;
  let points = 52;
  const factors = [];
  if (Number.isFinite(rise) && Number.isFinite(set) && rise < set
      && Math.abs(timestamp - rise) <= 24 * hour && Math.abs(timestamp - set) <= 24 * hour) {
    const twilight = Math.min(Math.abs(timestamp - rise), Math.abs(timestamp - set)) <= hour;
    const phase = twilight ? 1 : timestamp > rise && timestamp < set ? 0 : 2;
    points += lightWeights[species][phase];
    factors.push(['dayPhase', 'twilightPhase', 'nightPhase'][phase]);
    if (phase === 0 && cloud >= 75) points += ['zander', 'burbot'].includes(species) ? 5 : -3;
  }
  // Käytä vain täsmälleen kolmen tunnin muutosta saman paikan mallisarjasta.
  const dp = inRange(previous?.pressure, 850, 1100) ? pressure - previous.pressure : null;
  const dt = inRange(previous?.temperature, -60, 45) ? temperature - previous.temperature : null;
  if (dp !== null) {
    points += Math.abs(dp) >= 4 ? -12 : Math.abs(dp) < 1 ? 9 : dp > 0 ? 5 : -4;
    factors.push(Math.abs(dp) < 1 ? 'steadyPressure' : dp > 0 ? 'risingPressure' : 'fallingPressure');
  }
  if (dt !== null) points += Math.abs(dt) >= 6 ? -6 : Math.abs(dt) <= 2 ? 3 : 0;
  points += pressure >= 1000 && pressure <= 1030 ? 4 : -2;
  points += temperature < -20 ? -10 : temperature < -12 ? -4 : 2;
  points += wind < 4 ? 6 : wind >= 9 ? -12 : -2;
  factors.push(wind < 4 ? 'weakWind' : wind >= 9 ? 'strongWind' : 'mediumWind');
  return { score: Math.max(0, Math.min(100, Math.round(points))), row, dp, dt, factors };
}

export function iceForecast(rows, species, now = Date.now()) {
  if (!Object.hasOwn(lightWeights, species)) return null;
  // FMI:n ensimmäinen ennustetunti voi alkaa seuraavalta tasatunnilta.
  const byTime = new Map(rows.map(row => [row.timestamp, row]));
  const hours = rows.filter(row => row.timestamp > now - hour && row.timestamp <= now + 12 * hour && complete(row))
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(row => evaluate(row, byTime.get(row.timestamp - 3 * hour), species));
  if (!hours.length || hours[0].row.timestamp > now + hour) return null;
  let best = null;
  for (let i = 1; i < hours.length; i++) {
    const start = hours[i - 1].row.timestamp;
    if (hours[i].row.timestamp - start !== hour) continue;
    const sum = hours[i - 1].score + hours[i].score;
    if (!best || sum > best.sum) best = { start, end: start + 2 * hour, sum };
  }
  return { ...hours[0], hours, best };
}
