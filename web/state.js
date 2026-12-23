import { LURES_TRANS } from './data/lures.js';
import { FISH_INFO_TRANS, FISH_SEASONS_TRANS } from './data/seasons.js';
import { SPECIES_TRANS } from './data/species.js';
import { storage } from './shared/storage.js';

const selection = {};

selection.currentLang = storage.getItem('user_language') === 'en' ? 'en' : 'fi';
selection.SPECIES = SPECIES_TRANS[selection.currentLang];
selection.LURES = LURES_TRANS[selection.currentLang];
selection.FISH_INFO = FISH_INFO_TRANS[selection.currentLang];
selection.FISH_SEASONS = FISH_SEASONS_TRANS[selection.currentLang];
selection.lastInfo = null;
selection.lastWeatherData = null;
selection.lastDailySummaries = null;
selection.lastSpeciesForDaily = null;
selection.lastLocForDaily = null;
selection.selectedDayKey = null;
selection.dayView = false;
selection.inspectedTime = null;

export { selection };
