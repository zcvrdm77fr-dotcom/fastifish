// Väylävirasto/Traficom avoin OGC API Features -rajapinta (CC BY 4.0). Aineiston kuvauksessa
// lukee virallisesti "Aineisto ei sovellu navigointikäyttöön" - siksi tätä käytetään vain
// suunnittelun tueksi, ei koskaan auktoritatiivisena navigointiohjeena (ks. sea-chart-disclaimer).
const VAYLAPILVI_BASE = 'https://avoinapi.vaylapilvi.fi/vaylatiedot/ogc/features/v1/collections/';

async function fetchVaylapilviCollection(collectionId, bbox, limit, signal){
  const url = `${VAYLAPILVI_BASE}${encodeURIComponent(collectionId)}/items?f=json&bbox=${bbox.join(',')}&limit=${limit}`;
  const res = await fetch(url,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000)});
  if (!res.ok) throw new Error('vaylapilvi fetch failed: ' + res.status);
  return res.json();
}

export { fetchVaylapilviCollection };
