'use strict';
const byId = id => document.getElementById(id);
const view = byId('view'), hero = byId('hero'), modal = byId('modal'), content = byId('contents');
const localTest = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const root = localTest ? '' : String(window.FASTFISH_API_BASE || '').replace(/\/+$/,'');
const paths = {
  cup:'M6 4h12v5a6 6 0 0 1-12 0V4ZM6 6H2q0 7 6 7m10-7h4q0 7-6 7M12 15v5m-4 1h8',
  plus:'M5 12h14M12 5v14', x:'M6 6l12 12M6 18 18 6',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  chart:'M3 9h6v12H3zM9 3h6v18H9zM15 13h6v8h-6z',
  fish:'M3 12Q10 2 17 10l5-4v12l-5-4Q10 22 3 12ZM8 12h.2M12 7l3-4 1 5',
  clock:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 2',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  gear:'M3 7h6m4 0h8M3 17h12m4 0h2M9 7a2 2 0 1 1 4 0 2 2 0 0 1-4 0ZM15 17a2 2 0 1 1 4 0 2 2 0 0 1-4 0Z',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2', share:'M8 11l8-5M8 13l8 5M3 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16 5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16 19a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  pin:'M8 3h8l-1 7 4 4v1H5v-1l4-4-1-7ZM12 15v7',
  bin:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  refresh:'M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4',
  user:'M7 8a5 5 0 1 0 10 0A5 5 0 1 0 7 8ZM3 21a9 7 0 0 1 18 0',
  camera:'M3 7h4l2-3h6l2 3h4v13H3zM8 13a4 4 0 1 0 8 0 4 4 0 0 0-8 0Z'
};
const ico = name => `<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = ico(node.dataset.icon); });
const esc = window.fishingClient.escapeHtml;
const metric = c => c.metric==='weight' ? 'Painavin kala' : 'Pisin kala';
const species = c => c.species || 'Kaikki lajit';
const time = t => new Date(t).toLocaleString('fi-FI',{day:'numeric', month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Helsinki'});
const num = (v,places=1) => v.toLocaleString('fi-FI',{maximumFractionDigits:places});
const weight = k => num(k.grams/1000,3)+' kg';
const lengthOf = k => num(k.mm/10)+' cm';
const best = (c,k) => !k ? '–' : c.metric==='length' ? lengthOf(k) : weight(k);
const details = k => [k.mm && lengthOf(k),k.grams && weight(k)].filter(Boolean).join(' · ');
const photo = (k,c) => k.hasPhoto && c ? root+'/api/competitions/'+c.id+'/catches/'+k.id+'/photo' : /^[a-f0-9]{32}\.jpg$/.test(k.image) ? root+'/uploads/'+k.image : '';
function photoStatus(k){
  if(k.photoPinned)return `<small class="photo-pin">${ico('pin')}Kiinnitetty</small>`;
  return k.photoExpires?`<small class="photo-expiry">Poistuu ${time(k.photoExpires)}</small>`:'';
}
function catchImage(c,k,large=false) {
  return `<button type="button" class="view-photo" data-do="photo" data-val="${k.id}" aria-label="Avaa saaliskuva, ${esc(k.species)}">
    <img class="${large?'photo':'thumb'}" ${k.hasPhoto?'crossorigin="use-credentials"':''} loading="${large?'eager':'lazy'}" src="${photo(k,c)}" alt="${esc(k.species)}">
    </button>${large?photoStatus(k):''}`;
}
const avatar = p => `<span class="avatar a${p.id%5}" aria-hidden="true">${esc(p.username[0].toUpperCase())}</span>`;
const tag = (text,done=false) => `<span class="pill${done?' end':''}">${ico('clock')}${text}</span>`;
const action = (id,label,icon='',cls='',value='') => `<button type="button" class="${cls}" data-do="${id}" data-val="${esc(value)}">${icon?ico(icon):''}${label}</button>`;
const tool = (id,label,icon,value='') => `<button type="button" class="icon" data-do="${id}" data-val="${value}" aria-label="${label}" title="${label}">${ico(icon)}</button>`;
const isInvite = key => /^[a-f0-9]{32}$/.test(key);
const route = () => location.hash.slice(1);
const validRoute = key => isInvite(key) || /^(?:[1-9]\d{0,14}|uusi|liity)$/.test(key);
const login = key => `<a class="button" href="/saaliit/#kisa${validRoute(key)?'='+key:''}">Kirjaudu tai luo tili</a>`;

export { byId, view, hero, modal, content, root, paths, ico, esc, metric, species, time, num, weight, lengthOf, best, details, photo, photoStatus, catchImage, avatar, tag, action, tool, isInvite, route, validRoute, login };
