const depth = {};

const TRAFICOM_WFS = 'https://julkinen.traficom.fi/inspirepalvelu/avoin/wfs';
const INLAND_MANIFEST = '/inland-depth/manifest.json';
const API_BASE = String(window.FASTFISH_API_BASE || location.origin).replace(/\/+$/, '');
const EMODNET_SOURCE = 'https://emodnet.ec.europa.eu/en/bathymetry';
const TRAFICOM_SOURCE = 'https://www.traficom.fi/fi/merikartoitus/merikarttojen-aineistopalvelut/merenmittausaineistot';
const MIN_ZOOM = 10;
const DEBOUNCE = 500;
const MAX_CONTOURS = 2600;
const MAX_AREAS = 1200;
const MAX_SOUNDINGS = 900;
const MAX_SAMPLES = 1700;
const WFS_UTILS = import('/web/map/depth-wfs-utils.js').catch(() => null);

depth.map = null;
depth.timer = null;
depth.token = 0;
depth.cacheBounds = null;
depth.cache = [];
depth.prevClassifier = null;
depth.discoveredLayers = null;
depth.capabilitiesPromise = null;
depth.lastDiag = null;
depth.inlandManifestPromise = null;
const inlandTileCache = new Map();

const META = {
  pike_flat: {
    score: 94,
    species: ['hauki', 'ahven'],
    fi: 'Haukimatala 0–3 m',
    en: 'Pike flat 0–3 m',
    reasonFi: '0–3 metrin tasanne on tyypillinen hauen ruokailu- ja suoja-alue. Vieressä oleva syvempi vesi tekee siitä vielä paremman.',
    reasonEn: 'A 0–3 m flat is classic pike feeding and cover habitat, especially next to deeper water.'
  },
  shallow_edge: {
    score: 93,
    species: ['hauki', 'ahven', 'kuha'],
    fi: 'Matalan reuna 3–6 m',
    en: 'Shallow edge 3–6 m',
    reasonFi: 'Matalan ja syvemmän veden raja on vahva kulku- ja syöntirakenne hauelle, ahvenelle ja kuhalle.',
    reasonEn: 'The transition from shallow to deeper water is a strong travel and feeding structure.'
  },
  depth_break: {
    score: 94,
    species: ['ahven', 'kuha', 'hauki', 'siika'],
    fi: 'Syvyyspenkka',
    en: 'Depth break',
    reasonFi: 'Lähekkäiset eri syvyydet kertovat pudotuksesta. Penkan ylä- ja alareuna ovat petokalojen tyypillisiä kulkulinjoja.',
    reasonEn: 'Nearby depth changes indicate a drop-off; its top and base are common predator travel lines.'
  },
  steep_break: {
    score: 94,
    species: ['ahven', 'kuha', 'siika', 'taimen'],
    fi: 'Jyrkkä syvyyspenkka',
    en: 'Steep depth break',
    reasonFi: 'Syvyys muuttuu nopeasti lyhyellä matkalla. Jyrkkä reuna yhdistää ruokailualueen ja syvän veden suojan.',
    reasonEn: 'Depth changes rapidly over a short distance, placing feeding water beside deep-water security.'
  },
  deep_edge: {
    score: 91,
    species: ['kuha', 'ahven', 'siika'],
    fi: 'Syvänteen reuna',
    en: 'Deep-hole edge',
    reasonFi: 'Syvemmän altaan tai montun reuna on kuhalle ja ahvenelle vahva syvyydenvaihdos.',
    reasonEn: 'The edge of a deeper basin is a strong depth transition for zander and perch.'
  },
  sounding_break: {
    score: 89,
    species: ['kuha', 'ahven', 'hauki'],
    fi: 'Luotauspisteiden syvyysvaihdos',
    en: 'Sounding depth change',
    reasonFi: 'Lähekkäisissä syvyyspisteissä on suuri ero, mikä viittaa penkkaan tai montun reunaan.',
    reasonEn: 'Nearby depth samples differ sharply, indicating a likely break or basin edge.'
  }
};

export { TRAFICOM_WFS, INLAND_MANIFEST, API_BASE, EMODNET_SOURCE, TRAFICOM_SOURCE, MIN_ZOOM, DEBOUNCE, MAX_CONTOURS, MAX_AREAS, MAX_SOUNDINGS, MAX_SAMPLES, WFS_UTILS, depth, inlandTileCache, META };
