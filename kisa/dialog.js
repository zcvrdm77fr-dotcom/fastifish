import { renderAccount } from './board.js';
import { byId, view, hero, modal, content, root, esc, tool, isInvite, route, login } from './shared.js';
import { contestState } from './state.js';

const preview = {};

function toast(message){
  clearTimeout(contestState.toastId);
  byId('toast').textContent=message;
  byId('toast').hidden=false;
  contestState.toastId=setTimeout(()=>{byId('toast').hidden=true;},3200);
}
function warn(msg=''){
  const output = byId('error');
  output.hidden=!msg;
  output.textContent=msg;
}
preview.previewURL = '';
preview.photoTimer = undefined;
function clearPreview(){
  clearTimeout(preview.photoTimer);
  if(preview.previewURL)URL.revokeObjectURL(preview.previewURL);
  preview.previewURL='';
}
function openBox(title,body){
  clearPreview();
  modal.classList.remove('viewer');
  content.innerHTML=`<div class="top"><h2 id="modalHeading">${esc(title)}</h2>${tool('close','Sulje','x')}</div>${body}<p class="err" role="alert"></p>`;
  modal.dataset.route=route();
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
  content.querySelector('[autofocus]')?.focus();
}
function handleError(e) {
  if(e.status===401){
    contestState.user=null; contestState.contest=null; contestState.fish=[]; view.innerHTML='';
    renderAccount();
    hero.hidden=false;
    needAccount(route());
  } else if (modal.open) content.querySelector('.err').textContent=e.message;
  else warn(e.message);
}
function needAccount(next){
  openBox(isInvite(next)?'Kutsu kalakisaan':'Kirjaudu kalakisaan',
    `<p>Käytä Saaliit-tunnustasi tai luo uusi tili. ${isInvite(next)?'Näet kisan säännöt ennen liittymistä.':'Palaat kirjautumisen jälkeen suoraan tänne.'}</p><div class="stack">${login(next)}</div>`);
}
function request(path = '', data, method, auth = false) {
  const url = root + '/api/' + (auth ? 'auth/me' : 'competitions' + path);
  const options = { method: method || (data ? 'POST' : 'GET') };
  if (data instanceof FormData) options.body = data;
  else if (data) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  return window.fishingClient.request(url, options, 'Yhteys katkesi. Päivitä tulokset ennen uutta yritystä.');
}

export { toast, warn, preview, clearPreview, openBox, handleError, needAccount, request };
