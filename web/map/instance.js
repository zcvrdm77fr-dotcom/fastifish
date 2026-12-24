import { selection } from '../state.js';

export const chart = { seaChartMap: null, mode: 'boat', issues: new Map(), dates: {}, limits: null };
export const byId = id => document.getElementById(id);
export const t = (fi, en) => selection.currentLang === 'fi' ? fi : en;
export const enabled = id => byId(id)?.checked === true;
export function issue(key, message = '') {
  if (message) chart.issues.set(key, message);
  else chart.issues.delete(key);
  const el = byId('chartIssues');
  el.textContent = [...chart.issues.values()].join(' · ');
  el.hidden = !el.textContent;
}
export function dateOf(id, date) {
  if (!date) return;
  chart.dates[id] = date.slice(0,10);
  const el = byId('stamp-'+id);
  if (el) el.textContent = ' · ' + chart.dates[id];
}
