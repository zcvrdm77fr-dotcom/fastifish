import { actions } from '../actions.js';
import { UI_TRANS } from '../data/labels.js';
import { REAL_LURES_TRANS } from '../data/lures.js';
import { TIME_TRANS } from '../data/seasons.js';
import { spSel } from '../places/select.js';
import { selection } from '../state.js';

function conditionKey(info){return info.temp<8?"cold":info.cloud>=40?"murky":"clear"}
function detectTimeOfDay(info){
  const now=new Date();
  if(info && info.sunrise instanceof Date && info.sunset instanceof Date && info.sunrise.getTime()!==info.sunset.getTime()){
    const dawnStart=new Date(info.sunrise.getTime()-90*60000), dawnEnd=new Date(info.sunrise.getTime()+90*60000);
    const duskStart=new Date(info.sunset.getTime()-90*60000), duskEnd=new Date(info.sunset.getTime()+90*60000);
    if(now>=dawnStart&&now<=dawnEnd) return "dawn";
    if(now>=duskStart&&now<=duskEnd) return "dusk";
    if(now>info.sunrise&&now<info.sunset) return "day";
    return "night";
  }
  const h=now.getHours();
  if(h>=4&&h<8) return "dawn";
  if(h>=8&&h<19) return "day";
  if(h>=19&&h<23) return "dusk";
  return "night";
}
function renderConditionsBar(species,info){
  const bar=document.getElementById("conditionsBar");
  if(!bar) return;
  const trans=UI_TRANS[selection.currentLang];
  const set=selection.LURES[species]||selection.LURES.ahven;
  const key=conditionKey(info);
  const waterLabel=(set[key]&&set[key].tag)||"-";
  const timeKey=detectTimeOfDay(info);
  const timeLabel=TIME_TRANS[selection.currentLang][timeKey].label;
  let moonHtml="";
  if(info&&info.moon){
    moonHtml=`<div class="condition-chip"><span class="cc-label">${trans.cc_moon}</span><span class="cc-value">${info.moon.icon} ${info.moon.name}</span></div>`;
  }
  bar.innerHTML=`<div class="condition-chip"><span class="cc-label">${trans.cc_water}</span><span class="cc-value">${waterLabel}</span></div><div class="condition-chip"><span class="cc-label">${trans.cc_time}</span><span class="cc-value">${timeLabel}</span></div>${moonHtml}`;
}
function renderLures(species, info, status = ''){
  const grid=document.getElementById("lureGrid");
  const trans=UI_TRANS[selection.currentLang];
  if (!info) {
    document.getElementById('conditionsBar').replaceChildren();
    grid.replaceChildren();
    const note = document.createElement('div');
    note.className = 'lure-status';
    note.role = 'status';
    const fi = selection.currentLang === 'fi';
    if (status === 'loading') {
      note.textContent = fi ? 'Haetaan keliä viehesuositusta varten…' : 'Checking conditions for your lure choice…';
    } else {
      note.textContent = fi ? 'Kelitietoa ei saatu. Katso lajille sopivat vieheet alta.' :
        'Weather unavailable. See the species recommendations below.';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = fi ? 'Yritä uudelleen' : 'Try again';
      retry.addEventListener('click', () => actions.refresh());
      note.append(retry);
    }
    grid.append(note);
    renderRealLures(species);
    renderWaterVariants(species, null);
    return;
  }
  const condSet=selection.LURES[species]||selection.LURES.ahven;
  const key=conditionKey(info);
  const condEntry=condSet[key];
  const timeInfo=TIME_TRANS[selection.currentLang][detectTimeOfDay(info)];
  grid.innerHTML=`<article class="tip-card tip-card-now">
    <span class="now-badge">${status === 'manual' ? (selection.currentLang === 'fi' ? 'Syötetyillä tiedoilla' : 'Based on your inputs') : trans.lure_now_badge}</span>
    <div class="lure-combo-tags"><span class="tag">${condEntry.tag}</span><span class="tag">${timeInfo.label}</span></div>
    <h3>${condEntry.name}</h3>
    <p>${condEntry.desc}</p>
    <p class="lure-combo-time"><strong>${timeInfo.label}:</strong> ${timeInfo.tip}</p>
  </article>`;
  renderConditionsBar(species,info);
  renderRealLures(species);
  renderWaterVariants(species,key);
}
function renderRealLures(species){
  const host=document.getElementById("realLureGrid");
  if(!host) return;
  const items=(REAL_LURES_TRANS[selection.currentLang]&&REAL_LURES_TRANS[selection.currentLang][species])||REAL_LURES_TRANS[selection.currentLang].ahven;
  host.innerHTML=items.map(it=>`<article class="tip-card lure-product-card">
    <span class="lure-product-type">${it.type}</span>
    <span class="lure-product-brand">${it.brand}</span>
    <h3 class="lure-product-model">${it.model}</h3>
    <p>${it.note}</p>
  </article>`).join("");
}
function renderWaterVariants(species,activeKey){
  const host=document.getElementById("waterVariantsGrid");
  if(!host) return;
  const condSet=selection.LURES[species]||selection.LURES.ahven;
  const order=["clear","murky","cold"];
  host.innerHTML=order.map(k=>{
    const entry=condSet[k];
    const isActive=k===activeKey;
    return `<article class="tip-card${isActive ? ' water-match' : ''}">
      <span class="tag">${entry.tag}</span>
      <h3>${entry.name}</h3>
      <p>${entry.desc}</p>
    </article>`;
  }).join("");
}
function renderRules(){
  const rules = selection.currentLang === 'fi' ? [
    ["Kirkas vesi","Luonnollinen väri, pienempi profiili ja pidemmät tauot. Kala näkee hyvin ja ehtii epäillä."],
    ["Samea vesi","Lisää kontrastia, ääntä tai välkettä. Firetiger, oranssi, chartreuse ja musta ovat hyviä testejä."],
    ["Kylmä vesi","Hidasta. Pienempi liike, pidempi tauko ja kalastus lähellä pohjaa tai suojapaikkaa."],
    ["Lämmin vesi","Etsi happea: tuulen puoli, virtaus, varjo, syvänteen reuna ja aamu/ilta."],
    ["Ei tärppiä?","Vaihda ensin syvyys ja nopeus. Väri on usein vasta kolmas säätö."],
    ["Peruke","Hauelle aina puruperuke. Kuhalle ja ahvenelle ohuempi fluorocarbon voi parantaa syöntiä kirkkaassa vedessä."]
  ] : [
    ["Clear Water","Natural color, smaller profile, and longer pauses. The fish can see well and will hesitate."],
    ["Murky Water","Add contrast, sound, or flash. Firetiger, orange, chartreuse, and black are great test options."],
    ["Cold Water","Slow down. Smaller movement, longer pauses, and fish near the bottom or shelters."],
    ["Warm Water","Seek oxygen: windward sides, currents, shade, drop-off edges, and dawn/dusk."],
    ["No Bites?","Change depth and retrieve speed first. Color is usually only the third adjustment."],
    ["Leader","Always use a wire/hard leader for Pike. For Zander and Perch, thin fluorocarbon can improve bite rates in clear water."]
  ];

  const tagText = selection.currentLang === 'fi' ? 'Nyrkkisääntö' : 'Golden Rule';

  document.getElementById("lureRules").innerHTML=rules.map(([h,p])=>`<article class="tip-card"><span class="tag">${tagText}</span><h3>${h}</h3><p>${p}</p></article>`).join("");
}
function renderSpeciesButtons(){
  const host=document.getElementById("speciesButtons");
  const focused = host.contains(document.activeElement);
  host.innerHTML=selection.SPECIES.map(s=>`<button class="species-btn ${s.id===spSel.value?"active":""}" type="button" aria-pressed="${s.id===spSel.value}" data-fish="${s.id}">${s.name}</button>`).join("");
  if (focused) host.querySelector('.active')?.focus({ preventScroll: true });
  host.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{spSel.value=b.dataset.fish;actions.refresh()}));
}
function fishImage(f) {
  return `<img src="${f.image}" width="504" height="328" alt="${f.title}" loading="lazy" data-fish-fallback="${f.color}">`;
}

function renderLureSpeciesButtons(){
  const host=document.getElementById("lureSpeciesButtons");
  if(!host) return;
  const focused = host.contains(document.activeElement) && document.activeElement.dataset.fish;
  const trans=UI_TRANS[selection.currentLang];
  host.innerHTML=selection.SPECIES.map(s=>{
    const f=selection.FISH_INFO[s.id]||selection.FISH_INFO.ahven;
    return `<button class="lure-pick-card" data-fish="${s.id}" type="button">
      <span class="lure-pick-visual" aria-hidden="true">${fishImage(f)}</span>
      <span class="lure-pick-body">
        <strong>${s.name}</strong>
        <span class="lure-pick-cta">${trans.lure_pick_cta}</span>
      </span>
    </button>`;
  }).join("");
  if (focused) host.querySelector('[data-fish="' + focused + '"]')?.focus({ preventScroll: true });
  host.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>showLureDetail(b.dataset.fish)));
}
function showLureDetail(id, fromHistory = false){
  spSel.value=id;
  renderDetailFishInfo(id);
  actions.showPage("uistinDetail", fromHistory);
  actions.refresh();
}
function renderDetailFishInfo(id=spSel.value){
  const f=selection.FISH_INFO[id]||selection.FISH_INFO.ahven;
  const trans=UI_TRANS[selection.currentLang];
  document.getElementById("detailFishInfo").innerHTML=`<span class="tag">${f.mood}</span><h3>${f.title}</h3><div class="columns"><div><p><strong>${trans.fish_where}</strong><br>${f.where}</p></div><div><p><strong>${trans.fish_when}</strong><br>${f.when}</p></div></div><div class="checklist"><div class="check"><div><b>${trans.fish_start}</b><br>${f.start}</div></div></div>`;
  document.getElementById("detailFishVisual").innerHTML=fishImage(f);
}
document.getElementById("lureBackBtn")?.addEventListener("click",()=>actions.showPage("uistimet"));
document.addEventListener('error', event => {
  const img = event.target;
  const color = img?.dataset?.fishFallback;
  if (color && img.tagName === 'IMG' && Object.values(selection.FISH_INFO).some(f => f.color === color)) {
    img.parentElement.innerHTML = fishSvg();
  }
}, true);

function fishSvg(){
  // Keep the illustration frame if a local image fails to decode.
  return '<svg viewBox="0 0 240 110" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M75 61q45-37 80-5l20-12-5 15 5 15-20-10q-35 31-80-3Z M103 45q13-12 30-7l-4 5m-17 33 12 7 3-7M98 52q-6 7 0 15m10-6 13-4-7 9M65 42h17m73 39h28M139 87h9"/><circle cx="87" cy="58" r="1"/></svg>';
}
function renderFishInfo(id=spSel.value){
  const f=selection.FISH_INFO[id]||selection.FISH_INFO.ahven;
  const whereLabel = selection.currentLang === 'fi' ? 'Mistä etsiä:' : 'Where to look:';
  const whenLabel = selection.currentLang === 'fi' ? 'Milloin yrittää:' : 'When to try:';
  const startLabel = selection.currentLang === 'fi' ? 'Viehe alkuun:' : 'Starting lure:';
  const rememberLabel = selection.currentLang === 'fi' ? 'Muista:' : 'Remember:';
  const rememberText = selection.currentLang === 'fi'
    ? 'Tarkista paikalliset rajoitukset, alamitat ja rauhoitukset ennen kalastusta.'
    : 'Check local regulations, minimum sizes and closed seasons before fishing.';

  document.getElementById("fishInfo").innerHTML=`<span class="tag">${f.mood}</span><h3>${f.title}</h3><div class="columns"><div><p><strong>${whereLabel}</strong><br>${f.where}</p></div><div><p><strong>${whenLabel}</strong><br>${f.when}</p></div></div><div class="checklist"><div class="check"><div><b>${startLabel}</b><br>${f.start}</div></div><div class="check"><div><b>${rememberLabel}</b><br>${rememberText}</div></div></div>`;
  document.getElementById("fishVisual").innerHTML=fishImage(f);
  const suggestions = document.createElement('button');
  suggestions.type = 'button';
  suggestions.className = 'fish-lures';
  suggestions.textContent = UI_TRANS[selection.currentLang].lure_pick_cta;
  suggestions.addEventListener('click', () => showLureDetail(id));
  document.getElementById('fishInfo').append(suggestions);
  renderSpeciesButtons();
  renderLureSpeciesButtons();
  renderFishSeasons(id);
}
// The seasonal entries run from spring to winter in both languages.
const seasonIcons = [
  'M12 22v-8C12 6 18 5 22 5c0 6-3 10-10 10M12 19C5 19 2 15 2 9c6 0 10 3 10 8',
  'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  'M4 20 15 9M6 18C-1 6 13 5 21 3c-1 11-2 20-15 15ZM10 14h5',
  'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m15 9-4 1 1 4M3 14l4 1-1 4m15-9-4-1 1-4'
];

function renderFishSeasons(id=spSel.value){
  const seasons = (selection.FISH_SEASONS && selection.FISH_SEASONS[id]) || (selection.FISH_SEASONS && selection.FISH_SEASONS.ahven) || [];
  const grid = document.getElementById("fishSeasonsGrid");
  if (!grid) return;
  grid.innerHTML = seasons.map((s, i) => `<article class="tip-card">
    <h3><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${seasonIcons[i]}"/></svg>
      ${s.label}</h3>
    <p>${s.text}</p>
  </article>`).join("");
}

export { showLureDetail, renderLures, renderRules, renderDetailFishInfo, renderFishInfo };
