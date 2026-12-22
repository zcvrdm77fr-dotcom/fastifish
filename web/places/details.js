import { CITY_FISHING_SPOTS } from '../data/city-spots.js';
import { classifyWaterType, WATER_TYPE_INFO } from './waters.js';
import { selection } from '../state.js';

function renderCitySpots(name){
  const spots = CITY_FISHING_SPOTS[name];
  const heading = selection.currentLang === 'fi' ? '🎣 Tunnettuja kalapaikkoja' : '🎣 Known fishing spots';
  if (!spots || !spots.length) {
    const empty = selection.currentLang === 'fi'
      ? 'Valitettavasti tältä alueelta ei ole vielä koottu nimettyjä kalapaikkoja - lisäämme niitä sitä mukaa kun löydämme luotettavia lähteitä.'
      : "We haven't gathered any named fishing spots for this area yet - we'll add them as we find reliable sources.";
    return `<div class="spot-known spot-known-empty"><strong>${heading}</strong><p>${empty}</p></div>`;
  }
  const items = spots.map(s => `<li><strong>${s.name}</strong> — ${s.note}</li>`).join('');
  return `<div class="spot-known"><strong>${heading}</strong><ul>${items}</ul></div>`;
}
function renderWaterInfo(name){
  const type = classifyWaterType(name);
  const info = WATER_TYPE_INFO[type][selection.currentLang === 'fi' ? 'fi' : 'en'];
  const speciesLabel = selection.currentLang === 'fi' ? 'Yleisimmät lajit' : 'Common species';
  return `<div class="spot-water">
    <span class="tag wtype-tag">${info.label}</span>
    <div><strong>${speciesLabel}:</strong> ${info.species}</div>
    <div>${info.tip}</div>
  </div>`;
}

// Suomalaiset vesistönimet kertovat kirjaimellisesti muodon: "-selkä" on avoin allas,
// "-lahti" suojainen poukama, "-salmi" kahden altaan välinen kapeikko, "koski" virtaava
// koskiosuus. Tämä EI ole arvaus yksittäisestä kalapaikasta jollekin tietylle järvelle - se on
// nimen itsensä jo kertoma tosiasia vesistön muodosta, johon sovelletaan yleistä, vakiintunutta
// tietoa siitä millainen rakenne houkuttelee haukea, ahventa ja kuhaa. Siksi tämä toimii kaikille
// 279 paikalle riippumatta siitä onko CITY_FISHING_SPOTS-listalla erikseen tutkittuja nimettyjä
// paikkoja vai ei - ja siksi se näytetään omana, selvästi erillisenä osionaan.
function classifyStructureHints(name){
  const water = (name.split(' - ')[1] || name).toLowerCase();
  const tokens = water.split(/[\/,()]| ja /).map(t => t.trim()).filter(Boolean);
  const rules = [
    { test: /selkä|selka/, hint: 'Nimen "-selkä" tarkoittaa avointa allasta. Etsi pohjan muodonvaihteluita eli penkkoja ja syvänteen reunoja - kuha ja hauki liikkuvat usein juuri niiden tuntumassa.' },
    { test: /lahti/, hint: 'Nimen "-lahti" tarkoittaa suojaista poukamaa. Kaislikko- ja kasvillisuusreunat lämpenevät keväällä nopeasti ja houkuttelevat sekä haukea että ahventa.' },
    { test: /salmi/, hint: 'Nimen "-salmi" tarkoittaa kahden altaan välistä kapeikkoa, jossa vesi virtaa. Klassinen väijyntäpaikka sekä hauelle että kuhalle.' },
    { test: /koski/, hint: 'Nimen "koski" tarkoittaa virtaavaa koskiosuutta. Niska ja hännän suvanto ovat tyypillisesti parhaita ahvenelle ja hauelle.' },
    { test: /vesi$|järvi$/, hint: 'Järviallas - saarten ja niemenkärkien liepeet sekä kivikkoiset rannat ovat tyypillisesti hyviä kuhan ja ahvenen kokoontumispaikkoja, kaislikkoiset lahdenpohjukat taas haukea suosivia väijyntäpaikkoja.' }
  ];
  const seen = new Set();
  const hints = [];
  for (const token of tokens) {
    for (const rule of rules) {
      if (rule.test.test(token) && !seen.has(rule.hint)) {
        seen.add(rule.hint);
        hints.push(rule.hint);
      }
    }
  }
  return hints;
}
function renderStructureHints(name){
  const hints = classifyStructureHints(name);
  if (!hints.length) return '';
  const heading = selection.currentLang === 'fi' ? '🔍 Havaintoja vesistön rakenteesta' : '🔍 Structural observations';
  const items = hints.map(h => `<li>${h}</li>`).join('');
  return `<div class="spot-structure"><strong>${heading}</strong><ul>${items}</ul></div>`;
}

export { renderCitySpots, renderWaterInfo, renderStructureHints };
