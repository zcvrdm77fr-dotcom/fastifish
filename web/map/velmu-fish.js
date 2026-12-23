const WMS='https://kartta.luke.fi/geoserver/velmu/wms';
const SPECIES={
  hauki:{layer:'velmu_hauki',fi:'hauen mallinnettu lisääntymisalue',en:'modelled pike reproduction area'},
  ahven:{layer:'velmu_ahven',fi:'ahvenen mallinnettu poikastuotantoalue',en:'modelled perch larval production area'},
  kuha:{layer:'velmu_kuha',fi:'kuhan mallinnettu poikastuotantoalue',en:'modelled zander larval production area'},
  siika:{layer:'velmu_siika',fi:'merikutuisen siian mallinnettu poikastuotantoalue',en:'modelled sea-spawning whitefish larval production area'}
};
let map=null,layer=null,currentKey=null;

function removeLayer(){if(layer&&map){try{map.removeLayer(layer);}catch(e){}}layer=null;currentKey=null;}
function selectedSpecies(){return document.getElementById('potentialSpotSpecies')?.value||'all';}
function wanted(){return typeof potentialSpotsWanted!=='undefined'&&potentialSpotsWanted;}
function update(){if(!map)return;const key=selectedSpecies(),meta=SPECIES[key];if(!wanted()||!meta){removeLayer();return;}if(layer&&currentKey===key){return;}removeLayer();if(typeof L==='undefined'||!L.tileLayer||!L.tileLayer.wms)return;layer=L.tileLayer.wms(WMS,{updateWhenIdle:true,updateWhenZooming:false,keepBuffer:1,layers:meta.layer,format:'image/png',transparent:true,version:'1.1.0',opacity:.27,zIndex:190,attribution:'Luonnonvarakeskus / VELMU · Creative Commons Attribution'});layer.addTo(map);currentKey=key;}
export function attach(){if(typeof seaChartMap==='undefined'||!seaChartMap)return false;if(map===seaChartMap)return true;map=seaChartMap;document.getElementById('potentialSpotSpecies')?.addEventListener('change',update);document.getElementById('potentialSpotsToggle')?.addEventListener('change',update);update();return true;}
