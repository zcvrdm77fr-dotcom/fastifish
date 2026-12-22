let mapAdviceClient;

async function showMapFishingAdvice(spot, output, fi) {
  const species = document.getElementById('potentialSpotSpecies')?.value;
  if (!['hauki', 'ahven'].includes(species)) {
    output.textContent = fi ? 'Valitse kartan lajiksi hauki tai ahven.' : 'Select pike or perch in the map filters.';
    return;
  }
  output.textContent = fi ? 'Haetaan ennustetta…' : 'Loading forecast…';
  try {
    const [{ createForecastClient, upcomingHours }, { findBestWindow, recommendForSpecies }] = await Promise.all([
      import('../forecast/forecast.js'),
      import('../forecast/fishing-advice.js')
    ]);
    mapAdviceClient ??= createForecastClient();
    const lang = fi ? 'fi' : 'en';
    let window = null;
    let forecast;
    try {
      forecast = await mapAdviceClient.get(spot.lat, spot.lon);
      window = findBestWindow(upcomingHours(forecast), species);
    } catch {
      // The species-specific starting lure is available offline.
    }
    const advice = recommendForSpecies(species, window?.conditions ?? {}, lang);
    const lure = (fi ? 'Aloitusviehe: ' : 'Starting lure: ') + advice.lure.split(',')[0];
    if (!window) {
      output.textContent = (fi ? 'Sopivaa ennustejaksoa ei ole saatavilla. ' : 'No forecast window available. ') + lure;
      return;
    }
    const format = new Intl.DateTimeFormat(fi ? 'fi-FI' : 'en-GB', {
      timeZone: forecast.timezone, weekday: 'short', hour: 'numeric', minute: '2-digit'
    });
    const time = format.formatRange(window.startTimestamp, window.endTimestamp);
    const label = forecast.stale
      ? (fi ? 'Aiemman ennusteen paras jakso' : 'Best window from cached forecast')
      : (fi ? 'Paras arvioitu jakso' : 'Best estimated window');
    output.textContent = `${label}: ${time}. ${lure}. ${advice.technique}.`;
  } catch {
    output.textContent = fi ? 'Suositusta ei saatu. Yritä uudelleen.' : 'Advice unavailable. Try again.';
  }
}

export { showMapFishingAdvice };
