import { renderAccount, home, renderBoard } from './board.js';
import { warn, openBox, handleError, needAccount, request } from './dialog.js';
import { createBox, joinBox } from './forms.js';
import { view, hero, modal, ico, esc, time, action, isInvite, route, validRoute } from './shared.js';
import { contestState, active, rules } from './state.js';

async function openContest(id,quiet=false){
  const turn=++contestState.epoch;
  try{
    const c=await request('/'+id);
    if(turn!==contestState.epoch || (quiet&&modal.open))return;
    if(c.me!==contestState.user?.id){location.reload();return;}
    const unchanged=quiet && contestState.contest && Math.floor(c.now/60000)===Math.floor(contestState.contest.now/60000) &&
      c.invite===contestState.contest.invite && JSON.stringify(c.players)===JSON.stringify(contestState.contest.players) &&
      JSON.stringify(c.catches)===JSON.stringify(contestState.contest.catches);
    contestState.offset=c.now-Date.now();
    if(unchanged && active(c)===(contestState.contest.created<=contestState.contest.now && contestState.contest.ends>contestState.contest.now)){warn();return;}
    contestState.contest=c;
    warn();
    renderBoard();
  }catch(e){
    if(turn!==contestState.epoch)return;
    if(e.status===404||e.status===401){
      contestState.contest=null;view.innerHTML='';hero.hidden=false;history.replaceState(null,'',location.pathname);
    }
    if(!quiet || e.status===401 || e.status===404)handleError(e);
    else warn('Päivitys epäonnistui. Näytetään viimeksi ladatut tulokset.');
  }
}
function goTo(key=''){
  history.pushState(null,'',location.pathname+(key?'#'+key:''));
  window.scrollTo(0,0);
  return load();
}
async function load(){
  const turn=++contestState.epoch, key=route();
  if(modal.open)modal.close();
  contestState.contest=null; contestState.fish=[]; contestState.tab='board'; warn();
  hero.hidden=/^[1-9]\d{0,14}$/.test(key);
  view.innerHTML='<div class="loading" role="status">Haetaan kisoja…</div>';
  try{
    const session=await request('',null,'GET',true);
    if(turn!==contestState.epoch)return;
    contestState.user=session.user;
    renderAccount();
    if(key && !validRoute(key))throw new Error('Virheellinen kutsulinkki. Pyydä järjestäjältä uusi linkki.');
    if(!contestState.user){ home(); if(key==='liity')joinBox(); else if(key)needAccount(key); return; }
    const result=await request();
    if(turn!==contestState.epoch)return;
    contestState.fish=result.species;
    contestState.maxKg=result.maxKg||{};
    if(key && !isInvite(key) && /^\d+$/.test(key))return openContest(Number(key));
    home(result.items);
    if(isInvite(key)){
      const c=await request('/preview',{invite:key});
      if(turn!==contestState.epoch)return;
      if(c.joined)return enter(c.id);
      openBox(c.name,`<p>Järjestäjä <strong>${esc(c.host)}</strong> · ${c.members} mukana</p><p class="sub">${rules(c)}<br>Alkaa ${time(c.created)} · päättyy ${time(c.ends)} Suomen aikaa.</p>
        <p class="note">${ico('lock')}Käyttäjänimesi ja kisasaaliisi näkyvät muille osallistujille.</p>
        <div class="stack">${action('accept','Osallistu','cup','',key)}</div>`);
    }else if(key==='uusi')createBox();
    else if(key==='liity')joinBox();
  }catch(e){
    if(turn!==contestState.epoch)return;
    hero.hidden=false;
    view.innerHTML=action('refresh','Yritä uudelleen','refresh','ghost')+' '+action('home','Omat kisat','','plain');
    handleError(e);
  }
}
async function enter(id){
  if(modal.open)modal.close();
  history.replaceState(null,'',location.pathname+'#'+id);
  window.scrollTo(0,0);
  await openContest(id);
}

export { openContest, goTo, load, enter };
