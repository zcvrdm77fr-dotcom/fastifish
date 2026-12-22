import { clamp, expanded, contains } from './depth/geometry.js';
import { loadDepth } from './depth/query.js';
import { MIN_ZOOM, DEBOUNCE, depth, META } from './depth/settings.js';

function classify(element, species) {
  const meta = META[element._depthType];
  if (!meta) return null;
  const isEmodnet = element._depthDataset === 'emodnet';
  let score = Number.isFinite(element._baseScore) ? element._baseScore : meta.score;
  if (element._gradient) score += clamp(Math.round(element._gradient * (isEmodnet ? 28 : 48)), 0, isEmodnet ? 2 : 3);
  if (species && species !== 'all') score += meta.species.includes(species) ? (isEmodnet ? 3 : 5) : (isEmodnet ? -7 : -12);
  if (species === 'hauki' && element._depthType === 'pike_flat') score += isEmodnet ? 1 : 3;
  if (species === 'kuha' && ['depth_break', 'steep_break', 'deep_edge'].includes(element._depthType)) score += isEmodnet ? 1 : 2;
  score = clamp(Math.round(score), 42, isEmodnet ? 88 : 94);

  const finnish = typeof currentLang === 'undefined' || currentLang === 'fi';
  const coarseReason = isEmodnet
    ? (finnish
      ? ' EMODnetin DTM on noin 115 m ruudukko, joten rakenne on suuntaa-antava eikä tarkka penkan paikka.'
      : ' EMODnet DTM uses an approximately 115 m grid, so the structure is indicative rather than an exact break location.')
    : '';
  const warning = isEmodnet
    ? (finnish
      ? 'Karkea EMODnet-syvyysmalli on kalastuksen suunnitteluapu, ei navigointiohje. Tarkista virallinen merikartta ja paikalliset olosuhteet.'
      : 'The coarse EMODnet depth model is for fishing planning, not navigation. Check an official chart and local conditions.')
    : (finnish
      ? 'Syvyystieto on suunnittelun apu, ei navigointiohje. Tarkista virallinen merikartta ja paikalliset olosuhteet.'
      : 'Depth data is for planning, not navigation. Check an official chart and local conditions.');

  return {
    id: String(element.id),
    lat: element.lat,
    lon: element.lon,
    score,
    structureScore: score,
    kind: finnish ? meta.fi : meta.en,
    name: element.tags?.name || (finnish ? meta.fi : meta.en),
    reason: `${finnish ? meta.reasonFi : meta.reasonEn}${coarseReason}`,
    warning,
    species: meta.species,
    typeKey: element._depthType,
    sourceUrl: element._sourceUrl
  };
}

function patchClassifier() {
  if (depth.prevClassifier || typeof classifyPotentialSpot !== 'function') return;
  depth.prevClassifier = classifyPotentialSpot;
  classifyPotentialSpot = function patchedClassifier(element, species) {
    if (element?._fastDepthStructure) return classify(element, species);
    const result = depth.prevClassifier(element, species);
    if (result?.typeKey === 'strait') {
      result.score = 61;
      result.structureScore = 61;
      result.kind = (typeof currentLang === 'undefined' || currentLang === 'fi')
        ? 'Salmi (heikko vihje)'
        : 'Strait (weak signal)';
    }
    return result;
  };
}

function baseElements() {
  return typeof potentialSpotLastElements !== 'undefined' && Array.isArray(potentialSpotLastElements)
    ? potentialSpotLastElements.filter(element => !element?._fastDepthStructure)
    : [];
}

function render(items) {
  if (typeof renderPotentialSpotMarkers === 'function') {
    renderPotentialSpotMarkers(baseElements().concat(items || []));
  }
}

function status(diag) {
  if (typeof potentialSpotStatus !== 'function' || !diag) return;
  const inland = diag.inlandSpots || 0;
  const finnish = typeof currentLang === 'undefined' || currentLang === 'fi';

  if (diag.source === 'emodnet') {
    const reasonFi = diag.fallbackReason === 'layers_missing'
      ? 'Traficomin avoin WFS ei tällä hetkellä julkaise syvyyslayereita'
      : diag.fallbackReason === 'wfs_failed'
        ? 'Traficomin syvyyshaku epäonnistui'
        : 'Traficom ei palauttanut syvyysdataa tältä alueelta';
    const reasonEn = diag.fallbackReason === 'layers_missing'
      ? 'Traficom open WFS currently exposes no depth layers'
      : diag.fallbackReason === 'wfs_failed'
        ? 'Traficom depth request failed'
        : 'Traficom returned no depth data for this area';
    potentialSpotStatus(
      `${reasonFi} → EMODnet DTM ~115 m: ${diag.emodnetSamples} näytettä, ${diag.emodnetSpots} karkeaa merirakennetta · SYKE ${inland}.`,
      `${reasonEn} → EMODnet DTM ~115 m: ${diag.emodnetSamples} samples, ${diag.emodnetSpots} coarse marine structures · SYKE ${inland}.`
    );
    return;
  }

  if (diag.marineFailed) {
    const wfsDetail = diag.wfsErrors?.[0]?.attempts?.slice(-1)[0]
      || diag.capabilitiesErrors?.slice(-1)[0]
      || 'Traficom depth unavailable';
    potentialSpotStatus(
      `Merisyvyysdata ei latautunut (${wfsDetail}; EMODnet: ${diag.emodnetError || 'virhe'}). SYKE-sisävesikohteita ${inland}; virhettä ei peitetä fallbackilla.`,
      `Marine depth data failed (${wfsDetail}; EMODnet: ${diag.emodnetError || 'error'}). SYKE inland spots ${inland}; the failure is not hidden by the fallback.`
    );
    return;
  }

  if (diag.source === 'traficom') {
    const structures = diag.breaks + diag.areaSpots + diag.soundingSpots;
    const partial = diag.wfsErrors?.length
      ? ` · ${diag.wfsErrors.length} WFS-layeria epäonnistui`
      : '';
    potentialSpotStatus(
      `Syvyysdata: Traficom ${diag.contours} käyrää + ${diag.depthAreas} aluetta → ${structures} merikohdetta · SYKE ${inland}${partial}.`,
      `Depth data: Traficom ${diag.contours} contours + ${diag.depthAreas} areas → ${structures} marine spots · SYKE ${inland}${partial}.`
    );
    return;
  }

  potentialSpotStatus(
    finnish ? `Tältä alueelta ei löytynyt käyttökelpoista syvyysrakennetta · SYKE ${inland}.` : `No usable depth structure found for this area · SYKE ${inland}.`,
    `No usable depth structure found for this area · SYKE ${inland}.`
  );
}

async function refresh(force) {
  if (!depth.map || typeof potentialSpotsWanted === 'undefined' || !potentialSpotsWanted) return;
  if (depth.map.getZoom() < MIN_ZOOM) {
    depth.cache = [];
    depth.cacheBounds = null;
    return;
  }

  const visible = depth.map.getBounds();
  if (!force && contains(depth.cacheBounds, visible)) {
    render(depth.cache);
    setTimeout(() => status(depth.lastDiag), 80);
    return;
  }

  const requestToken = ++depth.token;
  const bounds = expanded(visible);
  const result = await loadDepth(bounds).catch(error => ({
    items: [],
    failed: true,
    diag: {
      source: 'none',
      contours: 0,
      depthAreas: 0,
      soundings: 0,
      breaks: 0,
      areaSpots: 0,
      soundingSpots: 0,
      emodnetSamples: 0,
      emodnetSpots: 0,
      inlandSpots: 0,
      marineFailed: true,
      emodnetError: error?.message || 'tuntematon virhe',
      wfsErrors: [],
      capabilitiesErrors: []
    }
  }));

  if (requestToken !== depth.token || !potentialSpotsWanted) return;
  depth.lastDiag = result.diag;
  window.__fastFishingDepthDiagnostics = depth.lastDiag;
  if (!result.failed || result.items.length) {
    depth.cacheBounds = bounds;
    depth.cache = result.items;
    render(depth.cache);
  }
  setTimeout(() => status(depth.lastDiag), 100);
}

function schedule(force) {
  clearTimeout(depth.timer);
  depth.timer = setTimeout(() => refresh(Boolean(force)), DEBOUNCE);
}

function updateQualityLabels() {
  const select = document.getElementById('potentialSpotQuality');
  if (!select) return;
  for (const option of select.options) {
    if (option.value === '80') option.textContent = (typeof currentLang === 'undefined' || currentLang === 'fi') ? 'Hyvät rakenteet 80+' : 'Good structures 80+';
    if (option.value === '75') option.textContent = (typeof currentLang === 'undefined' || currentLang === 'fi') ? 'Laajempi haku 75+' : 'Broader search 75+';
  }
}

function polishMapInstance() {
  if (typeof seaChartMap === 'undefined' || !seaChartMap) return false;
  const wrap = document.getElementById('seaChartWrap');
  const container = seaChartMap.getContainer?.();
  if (!wrap || !container) return false;

  if (!container.dataset.ffPolished) {
    container.dataset.ffPolished = '1';
    container.tabIndex = 0;
    container.setAttribute('role', 'application');
    container.setAttribute('aria-label', 'FastFishing kalastuskartta. Vedä karttaa hiirellä tai sormella ja zoomaa nipistämällä.');
    if (typeof setSeaChartInteractive === 'function') setSeaChartInteractive(true);
    seaChartMap.keyboard?.enable();
    seaChartMap.scrollWheelZoom?.disable();

    const enableWheel = () => seaChartMap.scrollWheelZoom?.enable();
    const disableWheel = () => {
      if (!wrap.classList.contains('sea-chart-maximized')) seaChartMap.scrollWheelZoom?.disable();
    };
    container.addEventListener('click', () => {
      container.focus({ preventScroll: true });
      if (matchMedia('(pointer:fine)').matches) enableWheel();
    });
    container.addEventListener('focus', () => {
      if (matchMedia('(pointer:fine)').matches) enableWheel();
    });
    container.addEventListener('blur', disableWheel);
    container.addEventListener('mouseleave', disableWheel);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => seaChartMap.invalidateSize({ pan: false }));
      observer.observe(wrap);
    }
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && wrap.classList.contains('sea-chart-maximized') && typeof exitSeaChartFullscreen === 'function') {
        exitSeaChartFullscreen();
      }
    });
  }
  return true;
}

function attach() {
  patchClassifier();
  updateQualityLabels();
  if (typeof seaChartMap === 'undefined' || !seaChartMap || typeof renderPotentialSpotMarkers !== 'function') return false;
  polishMapInstance();
  if (depth.map === seaChartMap) return true;
  depth.map = seaChartMap;
  depth.map.on('moveend zoomend', () => schedule(false));
  document.getElementById('potentialSpotsToggle')?.addEventListener('change', event => {
    if (event.target.checked) schedule(true);
  });
  document.getElementById('potentialSpotSpecies')?.addEventListener('change', () => schedule(false));
  if (typeof potentialSpotsWanted !== 'undefined' && potentialSpotsWanted) schedule(true);
  return true;
}

window.FastFishingDepthDiagnostics = () => depth.lastDiag;
let tries = 0;
const boot = setInterval(() => {
  tries += 1;
  polishMapInstance();
  if (attach() || tries > 180) clearInterval(boot);
}, 400);
