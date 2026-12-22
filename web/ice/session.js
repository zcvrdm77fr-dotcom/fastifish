const ice = {};

import '../ui/fishing-gauge.js';
import { iceForecast } from './ice-score.js';
import { copy, gear, species } from './ice-data.js';

const byId = id => document.getElementById(id);
const stateKey = 'fastfishing.ice.v1';
const panels = ['suunnittele', 'kartta', 'vinkit', 'saaliit'];
const finland = [62.4, 26.2];
const timeZone = 'Europe/Helsinki';
const speciesKeys = Object.keys(species);
const holeDialog = byId('ice-hole-dialog');
const catchDialog = byId('ice-catch-dialog');

ice.language = 'fi';
try { if (localStorage.getItem('user_language') === 'en') ice.language = 'en'; } catch {}
let storageBlocked = false;
ice.state = readState();
ice.target = 'perch';
ice.map = undefined;
ice.pinLayer = undefined;
ice.mapFocus = undefined;
ice.draftHole = undefined;
ice.draftCatch = undefined;
ice.tileFailed = false;
ice.depthLayers = undefined;
ice.depthTilesFailed = false;
ice.depthRequest = undefined;
const lakeWms = 'https://paikkatiedot.ymparisto.fi/geoserver/inspire_el/wms';
const depthZoom = 12;
ice.locationLayer = undefined;
ice.bearingLine = undefined;
ice.track = undefined;
ice.watchId = undefined;
ice.navigationId = 0;
ice.shoreLayer = undefined;
ice.shoreRequest = undefined;
ice.gpsMapStatus = '';
ice.gpsWeatherStatus = '';
ice.forecastLocation = undefined;
ice.forecastData = undefined;
ice.forecastController = undefined;
ice.weatherStatus = 'weatherEmpty';
ice.weatherIntent = 0;
ice.announcementTimer = undefined;

const localized = pair => pair[ice.language === 'en' ? 1 : 0];
const t = key => key ? localized(copy[key]) : '';
const locale = () => ice.language === 'fi' ? 'fi-FI' : 'en-GB';

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey) || '{}') || {};
    return {
      holes: Array.isArray(saved.holes) ? saved.holes : [],
      catches: Array.isArray(saved.catches) ? saved.catches : [],
      gear: Array.isArray(saved.gear) ? saved.gear : []
    };
  } catch {
    return { holes: [], catches: [], gear: [] };
  }
}

function updateState(update) {
  ice.state = update(storageBlocked ? ice.state : readState());
  try { localStorage.setItem(stateKey, JSON.stringify(ice.state)); }
  catch {
    storageBlocked = true;
    byId('ice-storage').hidden = false;
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, handler, style = 'ice-secondary') {
  const node = element('button', `ice-btn ${style}`, label);
  node.type = 'button';
  node.addEventListener('click', handler);
  return node;
}

function formatNumber(value, digits = 1) {
  return value.toLocaleString(locale(), { maximumFractionDigits: digits });
}

function formatTime(value, options) {
  return new Intl.DateTimeFormat(locale(), { timeZone, ...options }).format(new Date(value));
}

function coordinateText({ lat, lng }) {
  return `${lat.toFixed(5)}°, ${lng.toFixed(5)}°`;
}

export { iceForecast, gear, species, byId, stateKey, panels, finland, timeZone, speciesKeys, holeDialog, catchDialog, ice, storageBlocked, lakeWms, depthZoom, localized, t, readState, updateState, element, button, formatNumber, formatTime, coordinateText };
