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
function renderLures(species,info){
  const grid=document.getElementById("lureGrid");
  const trans=UI_TRANS[selection.currentLang];
  const condSet=selection.LURES[species]||selection.LURES.ahven;
  const key=conditionKey(info);
  const condEntry=condSet[key];
  const timeInfo=TIME_TRANS[selection.currentLang][detectTimeOfDay(info)];
  grid.innerHTML=`<article class="tip-card tip-card-now">
    <span class="now-badge">${trans.lure_now_badge}</span>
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
    return `<article class="tip-card"${isActive?' style="border-color:var(--orange);box-shadow:0 0 0 1px var(--orange), var(--shadow-small);"':''}>
      <span class="tag"${isActive?' style="background:var(--orange);color:#fff;"':''}>${entry.tag}</span>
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
  host.innerHTML=selection.SPECIES.map(s=>`<button class="species-btn ${s.id===spSel.value?"active":""}" data-fish="${s.id}">${s.name}</button>`).join("");
  host.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{spSel.value=b.dataset.fish;renderFishInfo(b.dataset.fish);actions.refresh()}));
}
function renderLureSpeciesButtons(){
  const host=document.getElementById("lureSpeciesButtons");
  if(!host) return;
  const trans=UI_TRANS[selection.currentLang];
  host.innerHTML=selection.SPECIES.map(s=>{
    const f=selection.FISH_INFO[s.id]||selection.FISH_INFO.ahven;
    return `<button class="lure-pick-card" data-fish="${s.id}" type="button">
      <div class="lure-pick-visual"><img src="${f.image}" alt="${f.title}" loading="lazy" data-fish-fallback="${f.color}"></div>
      <div class="lure-pick-body">
        <span class="tag">${f.mood}</span>
        <h3>${s.name}</h3>
        <p>${f.start}</p>
        <span class="lure-pick-cta">${trans.lure_pick_cta}</span>
      </div>
    </button>`;
  }).join("");
  host.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>showLureDetail(b.dataset.fish)));
}
function showLureDetail(id){
  spSel.value=id;
  renderDetailFishInfo(id);
  actions.showPage("uistinDetail");
  actions.refresh();
}
function renderDetailFishInfo(id=spSel.value){
  const f=selection.FISH_INFO[id]||selection.FISH_INFO.ahven;
  const trans=UI_TRANS[selection.currentLang];
  document.getElementById("detailFishInfo").innerHTML=`<span class="tag">${f.mood}</span><h3 style="font-size:32px">${f.title}</h3><div class="columns"><div><p><strong>${trans.fish_where}</strong><br>${f.where}</p></div><div><p><strong>${trans.fish_when}</strong><br>${f.when}</p></div></div><div class="checklist"><div class="check"><div><b>${trans.fish_start}</b><br>${f.start}</div></div></div>`;
  document.getElementById("detailFishVisual").innerHTML=`<img src="${f.image}" alt="${f.title}" loading="lazy" data-fish-fallback="${f.color}">`;
}
document.getElementById("lureBackBtn")?.addEventListener("click",()=>actions.showPage("uistimet"));
document.addEventListener('error', event => {
  const img = event.target;
  const color = img?.dataset?.fishFallback;
  if (color && img.tagName === 'IMG' && Object.values(selection.FISH_INFO).some(f => f.color === color)) {
    img.parentElement.innerHTML = fishSvg(color);
  }
}, true);

function fishSvg(color){
  return `<svg viewBox="0 0 420 220" role="img" aria-label="Kala"><path d="M58 112C124 30 252 29 344 103c16-19 32-35 52-48v116c-20-13-36-29-52-48C250 194 126 194 58 112Z" fill="${color}"/><path d="M96 112c44-42 121-56 190-19" stroke="#ffffff" stroke-opacity=".45" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M176 73l44-45 12 61M178 148l54 46 6-70" fill="${color}" opacity=".78"/><circle cx="104" cy="104" r="8" fill="#1f2924"/><path d="M334 103c-11 8-11 13 0 20" stroke="#1f2924" stroke-opacity=".28" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`;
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

  document.getElementById("fishInfo").innerHTML=`<span class="tag">${f.mood}</span><h3 style="font-size:32px">${f.title}</h3><div class="columns"><div><p><strong>${whereLabel}</strong><br>${f.where}</p></div><div><p><strong>${whenLabel}</strong><br>${f.when}</p></div></div><div class="checklist"><div class="check"><div><b>${startLabel}</b><br>${f.start}</div></div><div class="check"><div><b>${rememberLabel}</b><br>${rememberText}</div></div></div>`;
  document.getElementById("fishVisual").innerHTML=`<img src="${f.image}" alt="${f.title}" loading="lazy" data-fish-fallback="${f.color}">`;
  renderSpeciesButtons();
  renderLureSpeciesButtons();
  renderFishSeasons(id);
}
function renderFishSeasons(id=spSel.value){
  const seasons = (selection.FISH_SEASONS && selection.FISH_SEASONS[id]) || (selection.FISH_SEASONS && selection.FISH_SEASONS.ahven) || [];
  const grid = document.getElementById("fishSeasonsGrid");
  if (!grid) return;
  grid.innerHTML = seasons.map(s=>`<article class="tip-card"><span class="tag">${s.label}</span><p>${s.text}</p></article>`).join("");
}

export { renderLures, renderRules, renderDetailFishInfo, renderFishInfo };
