let leafletLoadPromise=null;
const MAP_ANALYSIS_SCRIPTS = [
  '/web/map/fishing-structures.js?v=13',
  '/web/map/depth-structures.js?v=13',
  '/web/map/gtk-substrate.js?v=13',
  '/web/map/gtk-habitats.js?v=13',
  '/web/map/velmu-fish.js?v=13',
];
let mapAnalysisLoadPromise=null;

function loadOptionalScript(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    if (src.includes('/depth-structures.js')) script.type = 'module';
    script.async=false;
    script.onload=resolve;
    script.onerror=()=>reject(new Error(`Valinnaisen kartta-aineiston lataus epäonnistui: ${src}`));
    document.head.appendChild(script);
  });
}

function ensureMapAnalysisModules(){
  if (mapAnalysisLoadPromise) return mapAnalysisLoadPromise;
  mapAnalysisLoadPromise=MAP_ANALYSIS_SCRIPTS.reduce(
    (pending,src)=>pending.then(()=>loadOptionalScript(src)),
    Promise.resolve()
  ).catch(error=>{
    mapAnalysisLoadPromise=null;
    throw error;
  });
  return mapAnalysisLoadPromise;
}

function ensureLeaflet(){
  if (typeof L!=="undefined") return Promise.resolve();
  if (leafletLoadPromise) return leafletLoadPromise;
  leafletLoadPromise=new Promise((resolve,reject)=>{
    const css=document.createElement("link");
    css.rel="stylesheet";
    css.href="/vendor/leaflet/leaflet.css";
    document.head.appendChild(css);
    const script=document.createElement("script");
    script.src="/vendor/leaflet/leaflet.js";
    script.onload=()=>resolve();
    script.onerror=event=>{ leafletLoadPromise=null; reject(event); };
    document.head.appendChild(script);
  });
  return leafletLoadPromise;
}
Object.assign(window, { ensureLeaflet, ensureMapAnalysisModules });
