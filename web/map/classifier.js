import { STRUCTURE_META } from './structure-labels.js';
import { META as DEPTH } from './depth/settings.js';

const seabed = {
  rocky_bottom: ['Kallio- tai kivikkopohja', 'Rock and boulders', 'ahven siika taimen hauki'],
  coarse_bottom: ['Karkea pohja', 'Coarse bottom', 'ahven kuha siika taimen'],
  mixed_bottom: ['Sekapohja', 'Mixed bottom', 'ahven kuha hauki siika'],
  reef: ['Mahdollinen riutta', 'Potential reef', 'ahven kuha siika taimen'],
  reef_env: ['Riuttaympäristö', 'Reef environment', 'ahven siika taimen'],
  sandbank: ['Mahdollinen hiekkasärkkä', 'Potential sandbank', 'siika ahven taimen'],
  sandbank_env: ['Hiekkasärkkäympäristö', 'Sandbank environment', 'siika ahven']
};

function classifyLayer(el, fi) {
  const typeKey = el._depthType || el._substrateType || el._habitatType;
  const meta = DEPTH[typeKey];
  const gtk = seabed[typeKey];
  if (!meta && !gtk) return null;
  const kind = meta ? (fi ? meta.fi : meta.en) : gtk[fi ? 0 : 1];
  const source = el._depthDataset === 'emodnet' ? 'EMODnet ~115 m'
    : el._depthDataset === 'syke' ? 'Syke'
    : meta ? 'Traficom' : ['GTK', el._gtkScale].filter(Boolean).join(' ');
  const depths = [...new Set([el._depth, el._otherDepth].filter(Number.isFinite))].sort((a,b) => a-b);
  const label = depths.length ? depths.map(d => +d.toFixed(1)).join('–') + ' m' : '';
  const title = el._depthDataset === 'syke' ? el.tags?.name?.split(' · ')[0] : gtk && el.tags?.name;
  const area = el._depthDataset === 'syke' || el._isArea;
  const reason = area
    ? (fi ? 'Syvyysluokka kuvaa aluetta. Sen perusteella ei tiedetä penkan tarkkaa paikkaa.'
      : 'The depth class describes an area and cannot pinpoint a drop-off.')
    : meta ? (fi ? meta.reasonFi : meta.reasonEn)
    : (fi ? 'Pohjan tai elinympäristön vaihtelu voi tarjota suojapaikkoja. Rajaus on suuntaa antava.'
      : 'Changes in bottom or habitat can provide cover. The mapped boundary is approximate.');
  return {
    id: String(el.id), lat: el.lat, lon: el.lon, kind, typeKey, source, depths, area,
    name: [title || kind, label].filter(Boolean).join(' · '), reason,
    warning: fi ? 'Tarkista paikallinen syvyys ja olosuhteet.' : 'Verify local depth and conditions.',
    species: meta?.species || gtk[2].split(' '), sourceUrl: el._sourceUrl
  };
}


function potentialElementLatLng(el){
  if (typeof el.lat==='number' && typeof el.lon==='number') return {lat:el.lat, lon:el.lon};
  if (el.center && typeof el.center.lat==='number' && typeof el.center.lon==='number') return {lat:el.center.lat, lon:el.center.lon};
  if (el.bounds) return {lat:(el.bounds.minlat+el.bounds.maxlat)/2, lon:(el.bounds.minlon+el.bounds.maxlon)/2};
  return null;
}

function classifyPotentialSpot(el, fi = true){
  if (el._depthType || el._substrateType || el._habitatType) return classifyLayer(el, fi);
  const t=el.tags||{};
  const ll=potentialElementLatLng(el);
  if (!ll) return null;

  const leisure=String(t.leisure||'').toLowerCase();
  const water=String(t.water||'').toLowerCase();
  const amenity=String(t.amenity||'').toLowerCase();
  const manMade=String(t.man_made||'').toLowerCase();
  const clearlyNotFishable=
    ['swimming_pool','wading_pool','water_park','splash_pad'].includes(leisure) ||
    ['swimming_pool','wading_pool','splash_pool','wastewater','sewage'].includes(water) ||
    amenity==='fountain' || water==='fountain' ||
    ['wastewater_plant','sewage_treatment'].includes(manMade);
  if (clearlyNotFishable || t.fishing==='no' || t.access==='private' || t.access==='no') return null;

  const isTaggedFishing=t.leisure==='fishing' || t.sport==='fishing' || (t.fishing && t.fishing!=='no');
  const isRapids=t.waterway==='rapids' || t.water==='rapids';
  let meta=el._structureType ? STRUCTURE_META[el._structureType] : null;

  if (!meta && isTaggedFishing) meta={
    key:'known', species:[],
    kindFi:'Kartoitettu kalastuspaikka', kindEn:'Mapped fishing place',
    nameFi:'Merkitty kalastuspaikka', nameEn:'Mapped fishing place',
    reasonFi:'Kohde on merkitty avoimeen karttadataan kalastuspaikaksi. Merkintä ei kerro alueen kalakannasta.',
    reasonEn:'The site is explicitly mapped as a fishing place. The tag does not indicate fish abundance.',
    warningFi:'Karttamerkintä ei takaa vapaata pääsyä eikä voimassa olevaa kalastuslupaa.',
    warningEn:'A map tag does not guarantee public access or a valid fishing permit.'
  };
  else if (isRapids) meta={
    key:'rapids', species:['taimen','lohi','harjus','ahven'],
    kindFi:'Koski tai voimakas virta', kindEn:'Rapids or strong current',
    nameFi:'Koskirakenne', nameEn:'Rapids structure',
    reasonFi:'Virran reunat, niska ja alapuolinen suvanto kokoavat ravintoa ja tarjoavat kaloille suojaisia virranvaihteluita.',
    reasonEn:'Current seams, the head of the rapid and the pool below can concentrate food and create holding water.',
    warningFi:'Koski- ja virta-alueilla erillislupa on usein pakollinen ja kalastus voi olla rajoitettua.',
    warningEn:'Rapids and migratory-fish waters often require a separate permit and may have restrictions.'
  };
  else if (t.natural==='shoal') meta={
    key:'shoal', species:['ahven','hauki','kuha','siika'],
    kindFi:'Matalikko', kindEn:'Shoal',
    nameFi:'Matalikko', nameEn:'Shoal',
    reasonFi:'Matalikon reunalla syvyys muuttuu nopeasti. Reuna voi kerätä pikkukalaa ja tarjoaa petokaloille väijyntälinjan.',
    reasonEn:'Depth changes at a shoal edge can gather baitfish and create a feeding line for predators.',
    warningFi:'Matalikko voi olla veneelle vaarallinen. Tarkista syvyys virallisesta kartasta.',
    warningEn:'A shoal can be hazardous to boats. Verify depth on an official chart.'
  };
  else if (t.natural==='strait') meta={
    key:'strait', species:['ahven','hauki','kuha','siika'],
    kindFi:'Salmi tai kapeikko', kindEn:'Strait or narrows',
    nameFi:'Kapeikko', nameEn:'Narrows',
    reasonFi:'Kapeikko voi ohjata kalojen kulkua. Virtausta ei ole mitattu.',
    reasonEn:'Narrows can strengthen water movement and funnel baitfish and predators through the same area.',
    warningFi:'Veneväylät ja rantojen yksityisyys on tarkistettava erikseen.',
    warningEn:'Check fairways and shoreline access separately.'
  };
  else if (t.water==='stream_pool') meta={
    key:'pool', species:['taimen','harjus','ahven'],
    kindFi:'Virtasuvanto', kindEn:'Stream pool',
    nameFi:'Virtasuvanto', nameEn:'Stream pool',
    reasonFi:'Syvempi, hitaampi tasku virtavedessä tarjoaa kaloille lepopaikan aivan ravintoa kuljettavan virran vieressä.',
    reasonEn:'A deeper slow pocket beside current gives fish a holding area close to drifting food.',
    warningFi:'Virtavesien luvat ja rauhoitukset on tarkistettava ennen kalastusta.',
    warningEn:'Check permits and closures for flowing waters before fishing.'
  };
  if (!meta) return null;

  return {
    id:el._structureType ? `structure-${el.type}-${el.id}` : `${el.type}-${el.id}`,
    lat:ll.lat, lon:ll.lon, source:'OpenStreetMap',
    kind:fi?meta.kindFi:meta.kindEn,
    name:t['name:fi']||t.name||(fi?meta.nameFi:meta.nameEn),
    reason:fi?meta.reasonFi:meta.reasonEn,
    warning:fi?meta.warningFi:meta.warningEn,
    species:meta.species,
    typeKey:el._structureType || meta.key,
    sourceUrl:`https://www.openstreetmap.org/${encodeURIComponent(el.type)}/${encodeURIComponent(el.id)}`
  };
}

export { potentialElementLatLng, classifyPotentialSpot };
