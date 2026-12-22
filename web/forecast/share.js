import { actions } from '../actions.js';
import { LOCATIONS } from '../data/locations.js';
import { SPECIES_TRANS } from '../data/species.js';
import { scoreForHour } from './score.js';
import { locSel, spSel, resolveLocation } from '../places/select.js';
import { selection } from '../state.js';

const sharing = {};

// Only public catalogue entries may be encoded in a share link. Personal GPS
// selections must first be replaced by a named water in the sharing dialog.
function sharePlaceId(place) {
  return place.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
const shareQuery = new URLSearchParams(location.search);
const sharedPlace = LOCATIONS.find(place => sharePlaceId(place) === shareQuery.get('vesi'));
const sharedFish = SPECIES_TRANS.fi.find(fish => fish.id === shareQuery.get('laji'));
const sharedStart = Number(shareQuery.get('alku')) * 3600000;
const sharedPoints = Number(shareQuery.get('pisteet'));
const hasSharedTrip = sharedPlace && sharedFish && /^\d{5,7}$/.test(shareQuery.get('alku') || '') &&
  Number.isSafeInteger(sharedStart) && sharedStart>=Date.UTC(2020,0,1) && sharedStart<Date.UTC(2100,0,1) &&
  /^(?:\d{1,2}(?:\.5)?|100)$/.test(shareQuery.get('pisteet') || '') && sharedPoints<=100;
sharing.sharedDayToOpen = null;
if (hasSharedTrip) {
  locSel.value = String(LOCATIONS.indexOf(sharedPlace));
  if(!Array.from(spSel.options).some(option=>option.value===sharedFish.id))spSel.add(new Option(sharedFish.name,sharedFish.id));
  spSel.value = sharedFish.id;
  const zone = {timeZone:'Europe/Helsinki'};
  sharing.sharedDayToOpen = new Intl.DateTimeFormat('sv-SE',{...zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(sharedStart);
  const fmtTime = t => new Intl.DateTimeFormat('fi-FI',{...zone,hour:'2-digit',minute:'2-digit'}).format(t);
  const fmtDay = new Intl.DateTimeFormat('fi-FI',{...zone,weekday:'short',day:'numeric',month:'numeric',year:'numeric'}).format(sharedStart);
  const invite = document.getElementById('ffSharedInvite');
  invite.textContent = 'Jaettu kalakeli · '+sharedPlace.name+' · '+sharedFish.name+' · '+fmtDay+' klo '+fmtTime(sharedStart)+'–'+fmtTime(sharedStart+7200000)+' · '+sharedPoints.toLocaleString('fi-FI')+'/100';
  invite.hidden = false;
}
sharing.sharePanel = undefined;
sharing.shareLoading=false;
sharing.latestMeterRequest=0;
document.getElementById('ffShareOpen').addEventListener('click',async function(){
  this.disabled=true;
  try {
    if(!sharing.sharePanel){
      const {setupShare}=await import('/web/forecast/weather-share.js');
      sharing.sharePanel=setupShare({catalog:LOCATIONS,fishNames:Object.fromEntries(SPECIES_TRANS.fi.map(f=>[f.id,f.name])),slug:sharePlaceId,
        readSelection(){
          const location=resolveLocation(locSel.value);
          const place=LOCATIONS.includes(location)?location:null;
          const ready=place && !sharing.shareLoading && selection.lastLocForDaily===place && selection.lastSpeciesForDaily===spSel.value && selection.lastWeatherData;
          const day=ready && selection.lastDailySummaries?.find(d=>d.dateKey===selection.selectedDayKey);
          return {place,fish:spSel.value,loading:sharing.shareLoading,days:ready?selection.lastDailySummaries.map(d=>d.dateKey):[],selectedDay:selection.selectedDayKey,hours:day?day.hours.map(i=>scoreForHour(selection.lastWeatherData,i,spSel.value,place)):null};
        },
        selectDay:actions.selectForecastDay,
        selectPublic(id){
          const index=LOCATIONS.findIndex(p=>sharePlaceId(p)===id);
          if(index<0)return;
          if(!Array.from(locSel.options).some(opt=>opt.value===String(index)))locSel.add(new Option(LOCATIONS[index].name,index));
          locSel.value=String(index);actions.refresh();
        }
      });
    }
    sharing.sharePanel.open();
  } catch {
    document.getElementById('updatedText').textContent='Jakoa ei saatu avattua. Päivitä sivu ja yritä uudelleen.';
  } finally { this.disabled=false; }
});

export { sharedPlace, sharedFish, hasSharedTrip, sharing };
