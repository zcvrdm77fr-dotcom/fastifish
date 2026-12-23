import { TRAFICOM_WFS, WFS_UTILS, depth } from './settings.js';

async function responseText(url, accept, timeoutMs = 10000, signal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
      headers: { Accept: accept || '*/*' }
    });
    return {
      ok: response.ok,
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      body: await response.text()
    };
  } finally {
    clearTimeout(timeout);
  }
}

function localElements(root, names) {
  const wanted = new Set(Array.isArray(names) ? names : [names]);
  return [...root.getElementsByTagName('*')]
    .filter(element => wanted.has(element.localName || String(element.nodeName || '').split(':').pop()));
}

function firstLocal(root, names) {
  return localElements(root, names)[0] || null;
}

function localText(root, name) {
  return (firstLocal(root, name)?.textContent || '').trim();
}

function parseCapabilitiesLocal(xml) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (localElements(document, 'parsererror').length) throw new Error('GetCapabilities XML parse failed');
  const features = localElements(document, 'FeatureType').map(feature => {
    const name = localText(feature, 'Name');
    const title = localText(feature, 'Title');
    return { name, hay: `${name} ${title}`.toLowerCase() };
  }).filter(feature => feature.name);

  const pick = (exact, keywords) => {
    for (const expected of exact) {
      const match = features.find(feature => feature.name === expected || feature.name.endsWith(`:${expected}`));
      if (match) return match.name;
    }
    return features.find(feature => keywords.some(keyword => feature.hay.includes(keyword)))?.name || null;
  };

  const formats = localElements(document, ['Format', 'Value'])
    .map(node => (node.textContent || '').trim())
    .filter(value => /json|gml|xml/i.test(value));

  return {
    layers: {
      contour: pick(['DepthContour_L'], ['depthcontour', 'syvyyskäyr', 'syvyyskayr', 'depcont']),
      area: pick(['DepthArea_A'], ['deptharea', 'syvyysalue', 'depare']),
      sounding: pick(['Sounding_P'], ['sounding', 'syvyyspiste', 'soundg'])
    },
    formats: [...new Set(formats)]
  };
}

async function discoverTraficom() {
  if (depth.discoveredLayers && Date.now() < depth.discoveryExpiry) return depth.discoveredLayers;
  if (!depth.capabilitiesPromise) {
    depth.capabilitiesPromise = (async () => {
      const utils = await WFS_UTILS;
      const errors = [];
      let lastParsed = { layers: {}, formats: [] };

      for (const version of ['2.0.0', '1.1.0']) {
        try {
          const url = `${TRAFICOM_WFS}?service=WFS&version=${version}&request=GetCapabilities`;
          const response = await responseText(url, 'application/xml,text/xml,*/*', 3500);
          if (!response.ok) {
            errors.push(`GetCapabilities ${version}: HTTP ${response.status}`);
            continue;
          }
          const parsed = utils?.parseWfsCapabilities
            ? utils.parseWfsCapabilities(response.body)
            : parseCapabilitiesLocal(response.body);
          lastParsed = parsed;
          const found = parsed?.layers || {};
          if (found.contour || found.area || found.sounding) {
            return {
              contour: found.contour || null,
              area: found.area || null,
              sounding: found.sounding || null,
              formats: parsed.formats || [],
              capabilitiesVersion: version,
              capabilitiesErrors: errors,
              available: true
            };
          }
          errors.push(`GetCapabilities ${version}: avoimia syvyyslayereita ei löytynyt`);
        } catch (error) {
          errors.push(`GetCapabilities ${version}: ${error?.name === 'AbortError' ? 'timeout' : (error?.message || 'virhe')}`);
        }
      }

      return {
        contour: null,
        area: null,
        sounding: null,
        formats: lastParsed.formats || [],
        capabilitiesVersion: null,
        capabilitiesErrors: errors,
        available: false
      };
    })().finally(() => { depth.capabilitiesPromise = null; });
  }
  depth.discoveredLayers = await depth.capabilitiesPromise;
  depth.discoveryExpiry = Date.now() + (depth.discoveredLayers.available ? 3600000 : 120000);
  return depth.discoveredLayers;
}

function coordinatePairs(text) {
  const numbers = String(text || '').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
  const out = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    const first = numbers[i];
    const second = numbers[i + 1];
    let lon = first;
    let lat = second;
    if (first >= 58 && first <= 72 && second >= 17 && second <= 33) {
      lat = first;
      lon = second;
    }
    if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) out.push([lon, lat]);
  }
  return out;
}

function parseGmlFeatures(xml) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (localElements(document, 'parsererror').length) throw new Error('GML/XML parse failed');
  const members = localElements(document, ['member', 'featureMember']);
  const out = [];

  for (const member of members) {
    const feature = [...member.children][0];
    if (!feature) continue;
    const properties = {};
    for (const child of feature.children) {
      const local = (child.localName || child.nodeName || '').toLowerCase();
      if (/geom|shape|position|location|point|curve|surface/.test(local)) continue;
      const geometryChild = firstLocal(child, [
        'pos', 'posList', 'coordinates', 'Point', 'LineString', 'Polygon', 'Curve', 'Surface',
        'MultiPoint', 'MultiLineString', 'MultiCurve', 'MultiSurface', 'MultiPolygon'
      ]);
      if (!geometryChild) {
        const value = (child.textContent || '').trim();
        if (value && value.length < 500) properties[child.localName || child.nodeName] = value;
      }
    }

    const geometryRoot = firstLocal(feature, [
      'Point', 'LineString', 'Curve', 'Polygon', 'Surface', 'MultiPoint', 'MultiLineString',
      'MultiCurve', 'MultiSurface', 'MultiPolygon'
    ]);
    if (!geometryRoot) continue;
    const name = (geometryRoot.localName || geometryRoot.nodeName || '').toLowerCase();
    const positionLists = localElements(geometryRoot, ['posList', 'coordinates'])
      .map(node => coordinatePairs(node.textContent)).filter(values => values.length);
    const positions = localElements(geometryRoot, 'pos')
      .map(node => coordinatePairs(node.textContent)[0]).filter(Boolean);
    let geometry = null;

    if (name.includes('point')) {
      const point = positions[0] || positionLists[0]?.[0];
      if (point) geometry = { type: 'Point', coordinates: point };
    } else if (name.includes('polygon') || name.includes('surface')) {
      const ring = positionLists[0] || positions;
      if (ring?.length) geometry = { type: 'Polygon', coordinates: [ring] };
    } else {
      const line = positionLists[0] || positions;
      if (line?.length) geometry = { type: 'LineString', coordinates: line };
    }

    const id = feature.getAttributeNS?.('http://www.opengis.net/gml/3.2', 'id')
      || feature.getAttributeNS?.('http://www.opengis.net/gml', 'id')
      || feature.getAttribute('gml:id')
      || feature.getAttribute('id')
      || undefined;
    if (geometry) out.push({ type: 'Feature', id, properties, geometry });
  }
  return out;
}

async function fetchWfsLayer(typeName, bounds, count, formats, signal) {
  if (!typeName) return { features: [], attempt: null };
  const utils = await WFS_UTILS;
  const candidates = utils?.buildWfsCandidates?.({
    endpoint: TRAFICOM_WFS,
    typeName,
    bounds,
    count,
    formats
  }) || [];
  const attempts = [];

  const deadline = AbortSignal.timeout(7500);
  for (const candidate of candidates) {
    if (signal?.aborted || deadline.aborted) break;
    try {
      const response = await responseText(
        candidate.url,
        'application/json,application/geo+json,application/xml,text/xml;q=.8,*/*;q=.2',
        4000, signal ? AbortSignal.any([deadline, signal]) : deadline
      );
      const describe = message => utils?.describeWfsAttempt
        ? utils.describeWfsAttempt({
          typeName,
          version: candidate.version,
          outputFormat: candidate.outputFormat,
          status: response.status,
          message
        })
        : `${typeName} · WFS ${candidate.version} · HTTP ${response.status} · ${message}`;

      if (!response.ok) {
        attempts.push(describe(response.body.replace(/\s+/g, ' ').slice(0, 120)));
        continue;
      }

      if (candidate.responseKind === 'json' || /json/i.test(response.contentType)) {
        try {
          const data = JSON.parse(response.body);
          if (Array.isArray(data.features)) {
            return { features: data.features, attempt: describe(data.features.length ? 'OK' : 'ei kohteita') };
          }
          attempts.push(describe('JSON-vastauksessa ei features-taulukkoa'));
        } catch {
          attempts.push(describe('JSON-jäsennys epäonnistui'));
        }
      }

      try {
        const features = parseGmlFeatures(response.body);
        return { features, attempt: describe(features.length ? 'GML fallback OK' : 'GML fallback: ei kohteita') };
      } catch (error) {
        attempts.push(describe(error?.message || 'GML-jäsennys epäonnistui'));
      }
    } catch (error) {
      attempts.push(`${typeName} · ${error?.name === 'AbortError' ? 'timeout' : (error?.message || 'verkkovirhe')}`);
    }
  }

  const error = new Error(`Traficom WFS failed for ${typeName}`);
  error.attempts = attempts;
  throw error;
}

export { discoverTraficom, fetchWfsLayer };
