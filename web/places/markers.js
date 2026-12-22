import { actions } from '../actions.js';
import { scoreLabel } from '../forecast/score.js';
import { fmtKm } from './distance.js';
import { selection } from '../state.js';

let nearbyMap=null, nearbyMarkers=[];
function renderNearbyMap(spots, userLat, userLon){
  const wrap=document.getElementById("nearbyMapWrap");
  const mapEl=document.getElementById("nearbyMap");
  if(!wrap || !mapEl) return;
  if (typeof L==="undefined"){
    window.ensureLeaflet().then(()=>renderNearbyMap(spots, userLat, userLon)).catch(()=>{});
    return;
  }
  wrap.classList.remove("is-empty");

  if(!nearbyMap){
    nearbyMap=L.map(mapEl,{scrollWheelZoom:false});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:18,
      attribution:'&copy; OpenStreetMap-tekijät'
    }).addTo(nearbyMap);
  }

  nearbyMarkers.forEach(m=>nearbyMap.removeLayer(m));
  nearbyMarkers=[];

  const useBtn = selection.currentLang === 'fi' ? 'Käytä tätä paikkaa' : 'Use this spot';
  const meLabel = selection.currentLang === 'fi' ? 'Oma sijaintisi' : 'Your location';
  const bounds=[];

  if (typeof userLat==="number" && typeof userLon==="number") {
    const meIcon=L.divIcon({className:"", html:`<div class="nearby-marker me"></div>`, iconSize:[20,20], iconAnchor:[10,10]});
    const meMarker=L.marker([userLat,userLon],{icon:meIcon}).addTo(nearbyMap);
    meMarker.bindPopup(`<div class="nearby-popup"><h4>${meLabel}</h4></div>`);
    nearbyMarkers.push(meMarker);
    bounds.push([userLat,userLon]);
  }

  spots.forEach((s,i)=>{
    if (s.distance===0) return; // sama piste kuin oma sijainti, ei kaksoismerkkiä
    const lbl=scoreLabel(s.score);
    const icon=L.divIcon({
      className:"",
      html:`<div class="nearby-marker" style="background:${lbl.color}"><span>${s.score}</span></div>`,
      iconSize:[34,34],
      iconAnchor:[17,30]
    });
    const marker=L.marker([s.lat,s.lon],{icon}).addTo(nearbyMap);
    const popupHtml=`<div class="nearby-popup"><h4>${s.name}</h4><p>${fmtKm(s.distance)} · ${lbl.text} (${s.score}/100)</p><button class="btn primary" id="popupUse${i}">${useBtn}</button></div>`;
    marker.bindPopup(popupHtml);
    marker.on("popupopen",()=>{
      const btn=document.getElementById(`popupUse${i}`);
      if (btn) btn.addEventListener("click",()=>actions.useNearbySpot(s));
    });
    nearbyMarkers.push(marker);
    bounds.push([s.lat,s.lon]);
  });

  if (bounds.length) {
    nearbyMap.fitBounds(bounds,{padding:[38,38], maxZoom:12});
  }
  setTimeout(()=>{ if (nearbyMap) nearbyMap.invalidateSize(); },200);
}

export { nearbyMap, renderNearbyMap };
