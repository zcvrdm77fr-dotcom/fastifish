import { polygonAnchor } from './depth/geometry.js';

const types = { '3': 'coarse_bottom', '4': 'mixed_bottom', '5': 'rocky_bottom' };
const layers = [
  { id: 134, scale: '1:100 000', source: 'https://hakku.gtk.fi/fi/locations?id=193' },
  { id: 135, scale: '1:250 000', source: 'https://hakku.gtk.fi/fi/locations?id=137' }
];

export async function queryGtk(service, id, b, where, outFields, signal) {
  const params = new URLSearchParams({
    where, outFields, geometry: [b.west,b.south,b.east,b.north].join(','),
    geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects', returnGeometry: 'true', geometryPrecision: '5',
    maxAllowableOffset: '0.00005', resultRecordCount: '600', f: 'geojson'
  });
  const url = `https://gtkdata.gtk.fi/arcgis/rest/services/Rajapinnat/GTK_${service}/MapServer/${id}/query?${params}`;
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(7500)]) });
  if (!response.ok) throw new Error(`GTK ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data?.features)) throw new Error('GTK features missing');
  return data.features;
}

export async function loadSubstrate(bounds, signal) {
  for (const layer of layers) {
    signal.throwIfAborted();
    try {
      // Only the detailed layer publishes CONFIDENCE_TOTAL.
      const fields = 'OBJECTID,FOLK_5_SUBSTRATE_CLASS' + (layer.id === 134 ? ',CONFIDENCE_TOTAL' : '');
      const where = Object.keys(types).map(key => `FOLK_5_SUBSTRATE_CLASS LIKE '${key}.%'`).join(' OR ');
      const features = await queryGtk('Kaavoitus_WMS', layer.id, bounds, where, fields, signal);
      const items = [];
      for (const feature of features) {
        const p = feature.properties || {};
        const kind = types[String(p.FOLK_5_SUBSTRATE_CLASS).split('.')[0]];
        const point = polygonAnchor(feature.geometry);
        if (!kind || !point) continue;
        const id = p.OBJECTID ?? feature.id ?? `${point.lat}-${point.lon}`;
        items.push({
          ...point, type: 'gtk-substrate', id: `gtk-${layer.id}-${id}-0`,
          _substrateType: kind, _confidence: p.CONFIDENCE_TOTAL,
          _sourceUrl: layer.source, _gtkScale: layer.scale
        });
      }
      if (items.length || layer.id === 135) return { items };
    } catch (error) {
      if (layer.id === 135 || signal.aborted) throw error;
    }
  }
}
