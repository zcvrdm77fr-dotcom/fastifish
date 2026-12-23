let leafletLoadPromise=null;
const MAP_ANALYSIS_SCRIPTS = [
  '/web/map/fishing-structures.js?v=16',
  '/web/map/depth-structures.js?v=16',
  '/web/map/gtk-substrate.js?v=16',
  '/web/map/gtk-habitats.js?v=16',
  '/web/map/velmu-fish.js?v=16',
];

// Independent imports: an unavailable data provider must never block the other layers.
const mapModules = new Map();
const retries = new Map();
function ensureMapAnalysisModules(name) {
  const src = MAP_ANALYSIS_SCRIPTS.find(path => path.startsWith('/web/map/' + name + '.js?'));
  if (!src) return Promise.reject(new Error('Unknown map layer'));
  if (!mapModules.has(src)) {
    const attempt = retries.get(src) || 0;
    const url = attempt ? src + '&retry=' + attempt : src;
    mapModules.set(src, import(url).catch(error => {
      mapModules.delete(src);
      retries.set(src, attempt + 1);
      throw error;
    }));
  }
  return mapModules.get(src);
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
