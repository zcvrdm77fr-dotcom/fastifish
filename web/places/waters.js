const NEARBY_SHOW_COUNT=6;

// Karkea vesistötyypin päättely paikan nimestä (ei paikkakohtaista dataa,
// vaan yleistä tietoa vesityypin mukaan) + tyypilliset kalalajit sille tyypille.
// Nimessä esiintyvät koskiset, kylmävetiset joet/reitit joissa harjuskannat ovat tunnettuja
// (Koillismaa, Lappi, Kainuun/Pohjois-Karjalan koskireitit). Muut joet luokitellaan
// eteläisemmiksi/loivemmiksi joiksi, joissa harjusta ei yleensä tavata (esim. Aurajoki).
const COLD_RIVER_KEYWORDS = [
  "kuusamo","oulanka","kuusinki","ivalo","ivalojoki","näätämö","juutua","tornionjoki",
  "muonionjoki","ounasjoki","kemijoki","kemijärvi","iijoki","koitajoki","emäjoki",
  "kolari","kittilä","muonio","enontekiö","inari","utsjoki","kilpisjärvi"
];
function classifyWaterType(name){
  const n = name.toLowerCase();
  if (n.includes("meri") || n.includes("saaristo") || n.includes("selkämeri") || n.includes("suomenlahti") || n.includes("pohjanlahti")) return "sea";
  if (n.includes("joki") || n.includes("koski") || n.includes("reitti")) {
    return COLD_RIVER_KEYWORDS.some(k => n.includes(k)) ? "river_north" : "river_south";
  }
  return "lake";
}
const WATER_TYPE_INFO = {
  sea: {
    fi: {label:"Merialue / rannikko", species:"ahven, hauki, kuha, meritaimen, siika, silakka, kampela", tip:"Kokeile luotojen, saarten ja syvänteiden reunoja."},
    en: {label:"Sea / coastal area", species:"perch, pike, zander, sea trout, whitefish, herring, flounder", tip:"Try edges of skerries, islands and deeper channels."}
  },
  river_north: {
    fi: {label:"Koskinen jokialue (pohjoinen)", species:"taimen, harjus, siika, ahven, hauki, made", tip:"Kokeile koskien niskoja, virran murroskohtia ja kuoppia harjuskaloille."},
    en: {label:"Rapids / northern river", species:"trout, grayling, whitefish, perch, pike, burbot", tip:"Try the heads of rapids, current breaks and pools for grayling."}
  },
  river_south: {
    fi: {label:"Joki / virtavesi (eteläinen)", species:"ahven, hauki, kuha, made, säyne, lahna", tip:"Harjusta ei yleensä tavata näillä loivemmilla joilla - kokeile sen sijaan syvänteitä ja virran hidastumakohtia. Jokisuulla myös meritaimen mahdollinen nousuaikaan."},
    en: {label:"River / stream (southern)", species:"perch, pike, zander, burbot, ide, bream", tip:"Grayling is rarely found in these gentler rivers - try deeper pools and slower current instead. Near river mouths, sea trout is possible during runs."}
  },
  lake: {
    fi: {label:"Järvi", species:"ahven, hauki, kuha, made, siika, muikku", tip:"Kokeile pudotuksia, kasvillisuuden reunoja ja saarten liepeitä."},
    en: {label:"Lake", species:"perch, pike, zander, burbot, whitefish, vendace", tip:"Try drop-offs, weed edges and around islands."}
  }
};

export { NEARBY_SHOW_COUNT, classifyWaterType, WATER_TYPE_INFO };
