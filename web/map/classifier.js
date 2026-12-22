import { selection } from '../state.js';

function potentialElementLatLng(el){
  if (typeof el.lat==='number' && typeof el.lon==='number') return {lat:el.lat, lon:el.lon};
  if (el.center && typeof el.center.lat==='number' && typeof el.center.lon==='number') return {lat:el.center.lat, lon:el.center.lon};
  if (el.bounds) return {lat:(el.bounds.minlat+el.bounds.maxlat)/2, lon:(el.bounds.minlon+el.bounds.maxlon)/2};
  return null;
}

function classifyPotentialSpot(el, selectedSpecies){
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
  let meta=null;

  if (isTaggedFishing) meta={
    key:'known', score:94, species:[],
    kindFi:'Kartoitettu kalastuspaikka', kindEn:'Mapped fishing place',
    nameFi:'Merkitty kalastuspaikka', nameEn:'Mapped fishing place',
    reasonFi:'Kohde on merkitty avoimeen karttadataan kalastuspaikaksi. Tämä on vahvin käyttämämme paikkasignaali.',
    reasonEn:'The site is explicitly mapped as a fishing place. This is the strongest location signal used here.',
    warningFi:'Karttamerkintä ei takaa vapaata pääsyä eikä voimassa olevaa kalastuslupaa.',
    warningEn:'A map tag does not guarantee public access or a valid fishing permit.'
  };
  else if (isRapids) meta={
    key:'rapids', score:82, species:['taimen','lohi','harjus','ahven'],
    kindFi:'Koski tai voimakas virta', kindEn:'Rapids or strong current',
    nameFi:'Koskirakenne', nameEn:'Rapids structure',
    reasonFi:'Virran reunat, niska ja alapuolinen suvanto kokoavat ravintoa ja tarjoavat kaloille suojaisia virranvaihteluita.',
    reasonEn:'Current seams, the head of the rapid and the pool below can concentrate food and create holding water.',
    warningFi:'Koski- ja virta-alueilla erillislupa on usein pakollinen ja kalastus voi olla rajoitettua.',
    warningEn:'Rapids and migratory-fish waters often require a separate permit and may have restrictions.'
  };
  else if (t.natural==='shoal') meta={
    key:'shoal', score:84, species:['ahven','hauki','kuha','siika'],
    kindFi:'Matalikko', kindEn:'Shoal',
    nameFi:'Matalikko', nameEn:'Shoal',
    reasonFi:'Matalikon reunalla syvyys muuttuu nopeasti. Reuna voi kerätä pikkukalaa ja tarjoaa petokaloille väijyntälinjan.',
    reasonEn:'Depth changes at a shoal edge can gather baitfish and create a feeding line for predators.',
    warningFi:'Matalikko voi olla veneelle vaarallinen. Tarkista syvyys virallisesta kartasta.',
    warningEn:'A shoal can be hazardous to boats. Verify depth on an official chart.'
  };
  else if (t.natural==='strait') meta={
    key:'strait', score:76, species:['ahven','hauki','kuha','siika'],
    kindFi:'Salmi tai kapeikko', kindEn:'Strait or narrows',
    nameFi:'Virtaava kapeikko', nameEn:'Flowing narrows',
    reasonFi:'Kapeikko voimistaa veden liikettä ja ohjaa pikkukalan sekä petokalojen kulkua samaan kohtaan.',
    reasonEn:'Narrows can strengthen water movement and funnel baitfish and predators through the same area.',
    warningFi:'Veneväylät ja rantojen yksityisyys on tarkistettava erikseen.',
    warningEn:'Check fairways and shoreline access separately.'
  };
  else if (t.water==='stream_pool') meta={
    key:'pool', score:80, species:['taimen','harjus','ahven'],
    kindFi:'Virtasuvanto', kindEn:'Stream pool',
    nameFi:'Virtasuvanto', nameEn:'Stream pool',
    reasonFi:'Syvempi, hitaampi tasku virtavedessä tarjoaa kaloille lepopaikan aivan ravintoa kuljettavan virran vieressä.',
    reasonEn:'A deeper slow pocket beside current gives fish a holding area close to drifting food.',
    warningFi:'Virtavesien luvat ja rauhoitukset on tarkistettava ennen kalastusta.',
    warningEn:'Check permits and closures for flowing waters before fishing.'
  };
  if (!meta) return null;

  let score=meta.score;
  if (selectedSpecies && selectedSpecies!=='all' && meta.species.length) {
    score += meta.species.includes(selectedSpecies) ? 7 : -13;
  }
  if (t.name || t['name:fi']) score += 2;
  score=Math.max(42,Math.min(96,Math.round(score)));
  const fi=selection.currentLang==='fi';
  return {
    id:`${el.type}-${el.id}`,
    lat:ll.lat, lon:ll.lon, score,
    structureScore:score,
    kind:fi?meta.kindFi:meta.kindEn,
    name:t['name:fi']||t.name||(fi?meta.nameFi:meta.nameEn),
    reason:fi?meta.reasonFi:meta.reasonEn,
    warning:fi?meta.warningFi:meta.warningEn,
    species:meta.species,
    typeKey:meta.key,
    sourceUrl:`https://www.openstreetmap.org/${encodeURIComponent(el.type)}/${encodeURIComponent(el.id)}`
  };
}

export { potentialElementLatLng, classifyPotentialSpot };
