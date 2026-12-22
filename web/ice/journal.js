import { locate } from './navigation.js';
import { species, byId, timeZone, speciesKeys, holeDialog, catchDialog, ice, localized, t, element, button, formatNumber, formatTime, coordinateText } from './session.js';
import { renderWeather } from './weather.js';

function renderMapPins() {
  if (!ice.pinLayer) return;
  const L = window.L;
  ice.pinLayer.clearLayers();
  ice.state.holes.forEach((hole, index) => {
    const icon = L.divIcon({
      className: 'ice-map-pin' + (hole.shore ? ' ice-shore-pin' : ''),
      html: (hole.shore ? 'R' : '') + String(ice.state.holes.length - index), iconSize: [44, 44]
    });
    const pin = L.marker([hole.lat, hole.lng], { icon, title: hole.name }).addTo(ice.pinLayer);
    pin.getElement().setAttribute('aria-label', hole.name);
    const popup = element('div', 'ice-shore-popup');
    popup.append(element('strong', '', hole.name), button(t('navigate'), () => { ice.map.closePopup(); locate(hole); }));
    pin.bindPopup(popup);
  });
}

function renderHoles() {
  byId('ice-hole-count').textContent = String(ice.state.holes.length);
  const list = byId('ice-holes');
  if (!ice.state.holes.length) {
    list.replaceChildren(element('p', 'ice-card ice-empty', t('noHoles')));
    renderMapPins();
    return;
  }
  list.replaceChildren(...ice.state.holes.map((hole, index) => {
    const entry = element('article', 'ice-card ice-entry');
    const detail = element('div');
    const depth = hole.depth == null ? '' : ` · ${formatNumber(hole.depth)} m`;
    detail.append(element('h4', '', `${hole.shore ? 'R' : ''}${ice.state.holes.length - index} · ${hole.name}`), element('p', 'ice-coordinates', coordinateText(hole) + depth));
    if (hole.thickness != null) {
      const measured = formatTime(hole.measuredAt, { dateStyle: 'short', timeStyle: 'short' });
      detail.append(element('p', 'ice-muted', `${t('measured')} ${formatNumber(hole.thickness)} cm · ${measured}`));
    }
    if (hole.notes) detail.append(element('p', 'ice-muted ice-entry-notes', hole.notes));
    const actions = element('div', 'ice-actions');
    const show = button(t('showMap'), () => {
      if (!ice.map) return;
      ice.map.setView([hole.lat, hole.lng], Math.max(ice.map.getZoom(), 14));
      byId('ice-map').focus();
    }, 'ice-quiet');
    show.hidden = !window.L;
    actions.append(show);
    if (window.L) actions.append(button(t('navigate'), () => locate(hole)));
    if (!hole.shore) actions.append(button(t('addCatch'), () => openCatch({ holeId: hole.id, holeName: hole.name }), 'ice-quiet'));
    actions.append(button(t('edit'), () => openHole(hole)));
    entry.append(detail, actions);
    return entry;
  }));
  renderMapPins();
}

function nextHoleName() {
  let number = ice.state.holes.length + 1;
  while (ice.state.holes.some(hole => hole.name === `${t('defaultHole')} ${number}`)) number += 1;
  return `${t('defaultHole')} ${number}`;
}

function openHole(point) {
  ice.draftHole = point;
  const shore = Boolean(point.shore);
  byId('ice-hole-heading').textContent = t(shore ? (point.id ? 'editShore' : 'saveShore') : (point.id ? 'editHole' : 'newHole'));
  byId('ice-point-label').textContent = t(shore ? 'shoreName' : 'holeName');
  byId('ice-save-point').textContent = t(shore ? 'saveShore' : 'saveHole');
  holeDialog.querySelector('.ice-field-row').hidden = byId('ice-thickness-note').hidden = shore;
  byId('ice-hole-position').textContent = coordinateText(point);
  byId('ice-hole-name').value = point.name ?? (shore ? t('shore') : nextHoleName());
  byId('ice-hole-depth').value = point.depth ?? '';
  byId('ice-hole-thickness').value = point.thickness ?? '';
  byId('ice-hole-notes').value = point.notes ?? '';
  byId('ice-delete-hole').hidden = !point.id;
  holeDialog.showModal();
}

function renderGuide() {
  const picker = byId('ice-species');
  picker.replaceChildren(...speciesKeys.map(key => {
    const choice = button(localized(species[key].name), () => selectGuide(key));
    choice.dataset.species = key;
    return choice;
  }));
  selectGuide(ice.target);
}

function selectGuide(key) {
  ice.target = key;
  renderWeather();
  const fish = species[key];
  for (const choice of byId('ice-species').querySelectorAll('button')) {
    choice.setAttribute('aria-pressed', String(choice.dataset.species === key));
  }
  const picks = element('div', 'ice-guide-picks');
  for (const [label, detail] of [['startWith', fish.lure], ['lookFor', fish.where], ['fishIt', fish.action]]) {
    const card = element('div');
    card.append(element('strong', '', t(label)), element('p', '', localized(detail)));
    picks.append(card);
  }
  byId('ice-guide').replaceChildren(element('p', 'ice-kicker', t('fieldGuide')), element('h3', '', localized(fish.name)), picks);
}

function renderCatches() {
  const fishCount = ice.state.catches.reduce((total, item) => total + item.count, 0);
  const longest = ice.state.catches.reduce((max, item) => Math.max(max, item.length || 0), 0);
  const stats = [
    ['catchCount', formatNumber(fishCount)], ['catchEntries', formatNumber(ice.state.catches.length)],
    ['bestLength', longest ? `${formatNumber(longest)} cm` : '—']
  ];
  byId('ice-journal-stats').replaceChildren(...stats.map(([label, value]) => {
    const stat = element('div');
    stat.append(element('strong', '', value), element('span', '', t(label)));
    return stat;
  }));
  const list = byId('ice-catches');
  if (!ice.state.catches.length) {
    list.replaceChildren(element('p', 'ice-card ice-empty', t('noCatches')));
    return;
  }
  const ordered = [...ice.state.catches].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  list.replaceChildren(...ordered.map(item => {
    const entry = element('article', 'ice-card ice-entry');
    const detail = element('div');
    const fish = species[item.species] ? localized(species[item.species].name) : t('other');
    const holeName = ice.state.holes.find(hole => hole.id === item.holeId)?.name || item.holeName;
    const date = formatTime(`${item.date}T00:00:00Z`, { dateStyle: 'medium' });
    const meta = [date, item.length && `${formatNumber(item.length)} cm`, holeName, item.lure].filter(Boolean);
    detail.append(element('h4', '', `${fish} × ${formatNumber(item.count)}`), element('p', 'ice-muted', meta.join(' · ')));
    if (item.notes) detail.append(element('p', 'ice-muted ice-entry-notes', item.notes));
    entry.append(detail, button(t('edit'), () => openCatch(item)));
    return entry;
  }));
}

function openCatch(item = {}) {
  ice.draftCatch = item;
  byId('ice-catch-heading').textContent = t(item.id ? 'editCatch' : 'newCatch');
  const fish = byId('ice-catch-species');
  fish.replaceChildren(...speciesKeys.map(key => new Option(localized(species[key].name), key)), new Option(t('other'), 'other'));
  fish.value = item.species ?? ice.target;
  byId('ice-catch-date').value = item.date ?? new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  byId('ice-catch-count').value = item.count ?? 1;
  byId('ice-catch-length').value = item.length ?? '';
  const holes = byId('ice-catch-hole');
  holes.replaceChildren(new Option(t('noHole'), ''), ...ice.state.holes.filter(hole => !hole.shore).map(hole => new Option(hole.name, hole.id)));
  if (item.holeId && !ice.state.holes.some(hole => hole.id === item.holeId)) holes.add(new Option(item.holeName, item.holeId));
  holes.value = item.holeId ?? '';
  byId('ice-catch-lure').value = item.lure ?? '';
  byId('ice-catch-notes').value = item.notes ?? '';
  byId('ice-delete-catch').hidden = !item.id;
  catchDialog.showModal();
}

function fieldNumber(id) {
  const value = byId(id).valueAsNumber;
  return Number.isFinite(value) ? value : null;
}

function upsert(list, item) {
  return list.some(entry => entry.id === item.id)
    ? list.map(entry => entry.id === item.id ? item : entry)
    : [item, ...list];
}

export { renderMapPins, renderHoles, nextHoleName, openHole, renderGuide, selectGuide, renderCatches, openCatch, fieldNumber, upsert };
