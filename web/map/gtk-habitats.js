import { polygonAnchor } from './depth/geometry.js';
import { queryGtk } from './gtk-substrate.js';

const layers = { 75: 'sandbank', 76: 'sandbank_env', 77: 'reef', 78: 'reef_env' };

export async function loadHabitat(bounds, signal, layer) {
  const features = await queryGtk('Maapera_WFS', layer, bounds, "LUONTOTYYPPI NOT LIKE '%Puolustus%'",
    'OBJECTID,LUONTOTYYPPI,ALUENIMI', signal);
  const items = [];
  for (const feature of features) {
    const p = feature.properties || {};
    if (/puolustus/i.test(p.LUONTOTYYPPI)) continue;
    const point = polygonAnchor(feature.geometry);
    if (!point) continue;
    const id = p.OBJECTID ?? feature.id ?? `${point.lat}-${point.lon}`;
    items.push({
      ...point, type: 'gtk-habitat', id: `gtk-hab-${layer}-${id}-0`, _habitatType: layers[layer],
      tags: { name: String(p.ALUENIMI || '').trim() }, _sourceUrl: 'https://hakku.gtk.fi/fi/locations?id=158'
    });
  }
  return { items };
}
