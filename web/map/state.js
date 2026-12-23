import { selection } from '../state.js';

const spotsState = {};

// --- Koko Suomen potentiaaliset kalapaikat -----------------------------------------------
// Koko Suomen vahvat kohteet toimitetaan sivun mukana kompaktina tiedostona. Selain ei enää
// odota ruuhkaista Overpass-hakua karttaa siirrettäessä. Aineistossa ovat vain nimenomaisesti
// kalastukseen merkityt paikat sekä nimetyt kosket, virtasuvannot, matalikot ja salmet.
const POTENTIAL_SPOT_DATA_URL = '/kalapaikat.json';
const POTENTIAL_SPOT_MIN_ZOOM = 6;
const FINLAND_DATA_BOUNDS = { south:59.3, west:19.0, north:70.3, east:31.7 };

spotsState.potentialSpotLayerGroup=null;
spotsState.potentialSpotsWanted=false;
spotsState.potentialSpotUpdateTimer=null;
spotsState.potentialSpotDataPromise=null;
const potentialWeatherCache=new Map();
const potentialSpotMarkersById=new Map();
spotsState.potentialSpotLastElements=[];
spotsState.potentialSpotLastSpots=[];
spotsState.visibleSpots = [];
spotsState.pending = 0;
spotsState.nearest = null;
spotsState.failures = new Set();
spotsState.weatherLoading = false;
spotsState.potentialFavoriteSetCache=null;

function potentialSpotStatus(fi, en, loading=false){
  const el=document.getElementById('potentialSpotStatus');
  if (el) {
    el.textContent=selection.currentLang==='fi' ? fi : en;
    el.classList.toggle('is-loading',loading);
  }
}

function potentialSpeciesName(id){
  const names={
    fi:{ahven:'ahven',hauki:'hauki',kuha:'kuha',taimen:'taimen',lohi:'lohi',siika:'siika',harjus:'harjus'},
    en:{ahven:'perch',hauki:'pike',kuha:'zander',taimen:'trout',lohi:'salmon',siika:'whitefish',harjus:'grayling'}
  };
  return (names[selection.currentLang==='fi'?'fi':'en'][id] || id);
}

export { POTENTIAL_SPOT_DATA_URL, POTENTIAL_SPOT_MIN_ZOOM, FINLAND_DATA_BOUNDS, spotsState, potentialWeatherCache, potentialSpotMarkersById, potentialSpotStatus, potentialSpeciesName };
