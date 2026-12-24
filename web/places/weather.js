// Limit concurrent point forecasts, allow a missing cell without inventing weather.
export async function fetchWeatherBatch(locs, signal) {
  const { fetchNamedForecast } = await import('../forecast/fmi-meter.js');
  const results = [];
  let index = 0;
  async function next() {
    while (index < locs.length) {
      signal?.throwIfAborted();
      const i = index++;
      try {
        results[i] = await fetchNamedForecast(locs[i]);
      } catch {
        results[i] = null;
      }
    }
  }
  await Promise.all([next(),next()]);
  return results;
}
