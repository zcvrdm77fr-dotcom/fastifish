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
const esc = value => String(value).replace(/[&<>"']/g, s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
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
let user=null, maxKg={}, fish=[], contest=null, tab='board', epoch=0, offset=0, toastId, busy=false;
const now = () => Date.now()+offset;
const upcoming = c => c.created > now();
const active = c => !upcoming(c) && c.ends > now();
function remaining(c) {
  if (upcoming(c)) return `Alkaa ${time(c.created)}`;
  const minutes = Math.ceil((c.ends-now())/60000);
  if (minutes<=0) return 'Päättynyt';
  const hours = Math.floor(minutes/60);
  return (hours>=24 ? Math.floor(hours/24)+' pv '+hours%24+' h' : (hours ? hours+' h ' : '') + minutes%60+' min')+' jäljellä';
}
const rules = c => `${esc(species(c))} · ${metric(c)}`;
const codeLink = c => location.origin+'/kisa/omat.html#'+c.invite;
function toast(message){
  clearTimeout(toastId);
  byId('toast').textContent=message;
  byId('toast').hidden=false;
  toastId=setTimeout(()=>{byId('toast').hidden=true;},3200);
}
function warn(msg=''){
  const output = byId('error');
  output.hidden=!msg;
  output.textContent=msg;
}
let previewURL = '', photoTimer;
function clearPreview(){
  clearTimeout(photoTimer);
  if(previewURL)URL.revokeObjectURL(previewURL);
  previewURL='';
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
    user=null; contest=null; fish=[]; view.innerHTML='';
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
async function request(path='',data,method,auth=false){
  let r, result;
  try {
    const multipart=data instanceof FormData;
    r=await fetch(root+'/api/'+(auth?'auth/me':'competitions'+path),{
      method:method || (data?'POST':'GET'),credentials:'include',cache:'no-store',redirect:'error',
      signal:AbortSignal.timeout(multipart?145000:22000),
      ...(multipart ? {body:data} : data && {headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    });
    result=await r.json();
  } catch {
    throw new Error('Yhteys katkesi. Päivitä tulokset ennen uutta yritystä.');
  }
  if(!r.ok) throw Object.assign(new Error(result.error||'Pyyntö epäonnistui.'),{status:r.status});
  return result;
}
function renderAccount(){
  byId('account').innerHTML = user ? `<a class="account" href="/#saaliit">${avatar(user)}<b>${esc(user.username)}</b></a>` : `<a class="account" href="/saaliit/#kisa${validRoute(route())?'='+route():''}">${ico('user')}Kirjaudu</a>`;
}
function ranking(c){
  const mine = c.players.find(player => player.id === c.me);
  const first=c.players[0], k=first?.best, ties=c.players.filter(p=>p.rank===1).length;
  return `<div class="grid"><section class="panel">
    <div class="top"><h3>${ico('chart')}Tulostaulu</h3><span class="small">${metric(c)}</span></div>
    <p class="my-result">Oma tulos · ${mine?.rank ? 'Sija ' + mine.rank + ' · ' + best(c,mine.best) : 'Ei vielä saalista'}</p>
    <div class="heads"><span>Sija</span><span>Kalastaja</span><span>Kaloja</span><span>Paras</span></div>
    ${c.players.map(p=>`<div class="row${p.rank===1?' win':''}${p.id===c.me?' me':''}">
      <span class="rank">${p.rank?p.rank+'.':'–'}</span>
      <div class="player">${avatar(p)}<div><strong class="truncate">${esc(p.username)}${p.id===c.me?' (sinä)':''}</strong>
      <small>${p.best?esc(p.best.species):'Ei saalista'}</small></div></div><span class="muted">${p.count}</span><span class="value">${best(c,p.best)}</span>
    </div>`).join('')}</section>
    <section class="record"><h3>${ico('cup')}${ties>1?'Jaettu kärkisija':'Kisan isoin'}</h3>
      ${k&&photo(k,c)?catchImage(c,k,true):
        k&&k.species!=='Hauki'?`<div class="art"><svg viewBox="0 0 24 24" width="130" height="130" stroke="#92ceb8" stroke-width="0.7" fill="none" aria-hidden="true"><path d="${paths.fish}"/></svg></div>`:
        '<div class="art"><img src="./hauki.svg" alt=""></div>'}
      ${k?`<div class="top"><strong class="big">${best(c,k)}</strong><span>${esc(k.species)}${k.mm&&k.grams?' · '+(c.metric==='length'?weight(k):lengthOf(k)):''}</span></div>
      <div class="who">${avatar(first)}<span class="truncate">${esc(first.username)}${ties>1?' + '+(ties-1):''}</span><small>${ties>1?'Tasatulos':c.id&&!active(c)?'Voittaja':'Kärjessä'}</small></div>`:
      `<h3>${active(c)?'Kärkipaikka on auki':'Ei saaliita'}</h3><p class="sub">${active(c)?'Kirjaa ensimmäinen kala ja ota johto.':'Kukaan ei kirjannut kalaa tähän kisaan.'}</p>`}
    </section></div>`;
}
function home(items = []) {
  hero.hidden = false;
  if (document.body.dataset.public === 'true') {
    view.replaceChildren();
    return;
  }
  if (!user) {
    view.innerHTML = '<p>Kirjaudu nähdäksesi omat kisasi ja tuloksesi.</p>' + login('');
    return;
  }
  const timestamp = now();
  const groups = [
    ['Käynnissä', items.filter(c => c.created <= timestamp && c.ends > timestamp)],
    ['Tulossa', items.filter(c => c.created > timestamp).sort((a,b) => a.created - b.created)],
    ['Tulokset', items.filter(c => c.ends <= timestamp).sort((a,b) => b.ends - a.ends)]
  ];
  view.innerHTML = groups.map(([title, events], index) => {
    if (index && !events.length) return '';
    const rows = events.map(c => `<button type="button" class="event" data-do="open" data-val="${c.id}">
      <span><strong>${esc(c.name)}</strong><span class="sub">${rules(c)} · ${c.members} mukana</span></span>
      ${tag(remaining(c), c.ends <= timestamp)}
    </button>`).join('');
    return `<section><div class="top"><h2>${title}</h2>${index ? '' : tool('refresh','Päivitä kisat','refresh')}</div>
      ${rows || '<p class="empty">Ei käynnissä olevia kisoja.</p>'}</section>`;
  }).join('');
}
function catchList(c){
  const entries=[...c.catches].sort((a,b)=>(b.photoPinned||0)-(a.photoPinned||0)||b.id-a.id);
  return `<section class="panel"><div class="top"><h3>${ico('fish')}Kaikki saaliit (${entries.length})</h3><span class="small">${entries[0]?.photoPinned?'Kiinnitetyt ensin':'Uusin ensin'}</span></div>
  ${entries.map(k=>{
    const p=c.players.find(person=>person.id===k.user);
    return `<div class="catch">${photo(k,c)?catchImage(c,k):avatar(p)}
      <div><strong>${esc(p.username)} · ${esc(k.species)}</strong><small>${time(k.created)} · ${k.image?'Saalisvirrasta':k.hasPhoto?'Kisakuva':'Oma ilmoitus'}</small>${photo(k,c)?photoStatus(k):''}</div>
      <span class="value">${details(k)}</span>${!(k.hasPhoto&&k.photoPinned)&&(c.me===c.owner||c.me===k.user)?tool('remove','Poista kisasta','bin',k.id):''}
    </div>`;
  }).join('') || '<p class="empty">Kisaan ei ole vielä kirjattu saaliita.</p>'}</section>`;
}
function renderBoard(){
  const c=contest;
  hero.hidden=true;
  const old=document.activeElement?.dataset.do;
  view.innerHTML=`<div class="breadcrumb">${action('home','Omat kisat','','plain')}</div>
    <section class="hero mini"><div class="copy">
      <div class="eyebrow">${ico('cup')}${remaining(c)}</div><h1>${esc(c.name)}</h1>
      <p>${rules(c)} · ${c.players.length} mukana</p>
      <p class="sub">${c.ends>now()?'Päättyy':'Päättyi'} ${time(c.ends)} Suomen aikaa</p>
      <div class="actions">${active(c)?action('add','Lisää saalis','plus'):''}${c.ends>now()?action('invite','Kutsu','link','ghost'):''}${action('settings','Asetukset','gear','ghost')}</div>
    </div></section>
    <div class="tabs">${action('board','Tulokset','','tab'+(tab==='board'?' active':''))}${action('catches',`Saaliit (${c.catches.length})`,'','tab'+(tab==='catches'?' active':''))}${tool('refresh','Päivitä tulokset','refresh')}</div>
    ${upcoming(c)?'<p>Saaliita voi kirjata kisan alettua.</p>':tab==='board'?ranking(c):catchList(c)}
    <p class="note">${ico('lock')}Vain osallistujille. ${c.ends>now()?'Tulokset päivittyvät 20 sekunnin välein.':'Kisa on päättynyt.'}</p>`;
  if(['board','catches','refresh','settings','invite','add'].includes(old))view.querySelector('[data-do="'+old+'"]')?.focus({preventScroll:true});
}
async function openContest(id,quiet=false){
  const turn=++epoch;
  try{
    const c=await request('/'+id);
    if(turn!==epoch || (quiet&&modal.open))return;
    if(c.me!==user?.id){location.reload();return;}
    const unchanged=quiet && contest && Math.floor(c.now/60000)===Math.floor(contest.now/60000) &&
      c.invite===contest.invite && JSON.stringify(c.players)===JSON.stringify(contest.players) &&
      JSON.stringify(c.catches)===JSON.stringify(contest.catches);
    offset=c.now-Date.now();
    if(unchanged && active(c)===(contest.created<=contest.now && contest.ends>contest.now)){warn();return;}
    contest=c;
    warn();
    renderBoard();
  }catch(e){
    if(turn!==epoch)return;
    if(e.status===404||e.status===401){
      contest=null;view.innerHTML='';hero.hidden=false;history.replaceState(null,'',location.pathname);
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
  const turn=++epoch, key=route();
  if(modal.open)modal.close();
  contest=null; fish=[]; tab='board'; warn();
  hero.hidden=/^[1-9]\d{0,14}$/.test(key);
  view.innerHTML='<div class="loading" role="status">Haetaan kisoja…</div>';
  try{
    const session=await request('',null,'GET',true);
    if(turn!==epoch)return;
    user=session.user;
    renderAccount();
    if(key && !validRoute(key))throw new Error('Virheellinen kutsulinkki. Pyydä järjestäjältä uusi linkki.');
    if(!user){ home(); if(key==='liity')joinBox(); else if(key)needAccount(key); return; }
    const result=await request();
    if(turn!==epoch)return;
    fish=result.species;
    maxKg=result.maxKg||{};
    if(key && !isInvite(key) && /^\d+$/.test(key))return openContest(Number(key));
    home(result.items);
    if(isInvite(key)){
      const c=await request('/preview',{invite:key});
      if(turn!==epoch)return;
      if(c.joined)return enter(c.id);
      openBox(c.name,`<p>Järjestäjä <strong>${esc(c.host)}</strong> · ${c.members} mukana</p><p class="sub">${rules(c)}<br>Alkaa ${time(c.created)} · päättyy ${time(c.ends)} Suomen aikaa.</p>
        <p class="note">${ico('lock')}Käyttäjänimesi ja kisasaaliisi näkyvät muille osallistujille.</p>
        <div class="stack">${action('accept','Osallistu','cup','',key)}</div>`);
    }else if(key==='uusi')createBox();
    else if(key==='liity')joinBox();
  }catch(e){
    if(turn!==epoch)return;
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
function options(c){
  return (c?.species?[c.species]:fish).map(f=>`<option>${esc(f)}</option>`).join('');
}
function createBox(){
  if(!user)return needAccount('uusi');
  if(!fish.length)return warn('Kalalajeja ei ole vielä ladattu. Yritä hetken päästä uudelleen.');
  openBox('Luo kalakisa',`<form id="create">
    <label for="name">Kisan nimi (3–48 merkkiä)</label><input id="name" name="name" minlength="3" maxlength="48" required autofocus>
    <div class="fields"><div><label for="sp">Kalalaji</label><select id="sp" name="species"><option value="">Kaikki lajit</option>${options()}</select></div>
    <div><label for="metric">Voittaja</label><select id="metric" name="metric"><option value="length">Pisin kala</option><option value="weight">Painavin kala</option></select></div></div>
    <label for="hours">Kesto</label><select id="hours" name="hours"><option value="6">6 tuntia</option><option value="24">Vuorokausi</option><option value="72">3 päivää</option><option value="168" selected>Viikko</option><option value="720">30 päivää</option></select>
    <label for="starts">Aloitus laitteen ajassa (tyhjä = heti)</label>
    <input id="starts" name="starts" type="datetime-local">
    <p class="note">${ico('lock')}Vain kutsulinkin saaneet voivat liittyä. Jokaiselta lasketaan paras kala.</p>
    <div class="stack"><button>Luo kisa ja hae kutsulinkki</button></div>
  </form>`);
}
function joinBox(){
  openBox('Osallistu',`<form id="join"><label for="key">Liitä kutsulinkki tai kutsutunnus</label><input autofocus required id="key" name="key" autocomplete="off" spellcheck="false">
    <p class="sub">Näet lajin ja säännöt ennen liittymistä.</p><div class="stack"><button>Tarkista kutsu</button></div></form>`);
}
function inviteBox(c){
  openBox('Kutsu kaverit',`<p>${esc(c.name)} · ${rules(c)}</p><label for="share">Kutsulinkki</label><input id="share" readonly value="${esc(codeLink(c))}">
    <p class="note">${ico('lock')}Jaa vain omalle porukalle. Linkillä voi liittyä kisaan sen päättymiseen asti.</p>
    <div class="stack">${action('copy','Kopioi kutsulinkki','copy')}${navigator.share?action('share','Jaa kutsu','share','ghost'):''}</div><p id="copied" role="status" class="sub"></p>`);
}
function addBox(c){
  const length=c.metric==='length';
  openBox('Lisää saalis',`<p class="muted">${rules(c)}</p>
    <form id="add"><label for="sp">Kalalaji</label><select id="sp" name="species" required>${!c.species?'<option value="">Valitse laji</option>':''}${options(c)}</select>
    <div class="fields"><div><label for="cm">Pituus (cm)${length?' *':''}</label><input id="cm" name="cm" inputmode="decimal" maxlength="6" ${length?'required':''}></div>
    <div><label for="kg">Paino (kg)${length?'':' *'}</label><input id="kg" name="kg" aria-describedby="kg-limit" inputmode="decimal" maxlength="7" ${length?'':'required'}></div></div>
    <p class="sub"><span id="kg-limit" aria-live="polite"></span> Kirjaa vain kisan aikana saatu kala.</p>
    <div class="picker">
      <input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" aria-describedby="photo-note">
      <label for="image" class="choose">${ico('camera')}<span id="choose-text">Lisää kuva</span> <small>(valinnainen)</small></label>
      <div id="preview" hidden>
        <img id="preview-image" alt="Valitun saaliskuvan esikatselu">
        <div class="top"><small class="truncate" id="photo-name"></small>${action('clear-image','Poista kuva','bin','plain')}</div>
      </div>
    </div>
    <p class="note" id="photo-note">${ico('lock')}Vain kisaporukalle. Valitse kuva, jossa kala näkyy selvästi. Enintään 8 Mt. Sijaintitiedot poistetaan.</p>
    <p class="sub">Kuva poistuu 7 vuorokauden kuluttua. Tulos säilyy. Ylläpidon kiinnittämä kuva säilyy, kunnes ylläpito poistaa sen.</p>
    <p id="upload-status" role="status" class="sub" hidden></p>
    <div class="stack"><button>Kirjaa saalis</button>${action('posts','Valitse Saalisvirrasta','camera','ghost')}</div></form>`);
  function showLimit(){
    const limit=maxKg[byId('sp').value];
    byId('kg-limit').textContent=limit?'Paino enintään '+num(limit,3)+' kg.':'';
  }
  byId('sp').addEventListener('change',showLimit);
  showLimit();
}
function updatePreview(){
  clearPreview();
  const field=byId('image'), file=field.files[0], img=byId('preview-image');
  const error=content.querySelector('.err');
  error.textContent='';
  img.removeAttribute('src');
  byId('preview').hidden=true;
  byId('choose-text').textContent='Lisää kuva';
  if(!file)return;
  if(file.size>8*1024*1024 || !file.size || (!/^image\/(?:jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.hei[cf]$/i.test(file.name))){
    error.textContent='Valitse enintään 8 Mt:n JPG-, PNG-, WebP- tai HEIC-kuva.';
    field.value='';
    return;
  }
  byId('preview').hidden=false;
  byId('choose-text').textContent='Vaihda kuva';
  byId('photo-name').textContent=file.name;
  img.hidden=false;
  const url=previewURL=URL.createObjectURL(file);
  img.onerror=()=>{if(url===previewURL){img.hidden=true;byId('photo-name').textContent='Esikatselu ei ole saatavilla.';}};
  img.src=url;
}
content.addEventListener('change',e=>{if(e.target.id==='image')updatePreview();});
function settings(c){
  const owner=c.owner===c.me;
  openBox('Kisan asetukset',`<h3>${esc(c.name)}</h3><p class="sub">Järjestäjä on ${esc(c.players.find(p=>p.id===c.owner).username)}. ${rules(c)}.</p>
    <p class="sub">${time(c.created)} – ${time(c.ends)}<br>Suomen aikaa</p>
    <div class="stack">${owner&&c.ends>now()?action('rotate','Vaihda kutsulinkki','refresh','ghost'):''}
      ${owner?action('destroy','Poista kisa','bin','danger'):action('leave','Poistu kisasta','','danger')}</div>`);
}
function confirmBox(id,value){
  const [title,description]={
    'delete-photo':['Poista kuva','Kuva poistuu pysyvästi. Mitat ja sijoitus säilyvät.'],
    remove:['Poista saalis','Tulos poistuu kisasta ja sijoitukset lasketaan uudelleen. Mahdollinen julkaisu jää Saalisvirtaan.'],
    rotate:['Vaihda kutsulinkki','Vanha kutsu lakkaa toimimasta. Jo liittyneet pysyvät mukana.'],
    leave:['Poistu kisasta','Kaikki omat tuloksesi poistuvat tästä kisasta.'],
    destroy:['Poista kisa','Kisan tulokset ja jäsenyydet poistuvat kaikilta pysyvästi. Julkiset saalisjulkaisut säilyvät.']
  }[id];
  openBox(title+'?',`<p>${description}</p><div class="stack">${action('confirm',title,'',id==='rotate'?'':'danger',id+':'+value)}${action('close','Peruuta','','ghost')}</div>`);
}
async function mutate(fn){
  if(busy)return;
  busy=true;
  const form=content.querySelector('form');
  content.querySelectorAll('button').forEach(b=>b.disabled=true);
  if(content.querySelector('.err'))content.querySelector('.err').textContent='';
  try{await fn();}
  catch(e){handleError(e);}
  finally{
    busy=false;
    if(form?.isConnected || !form)content.querySelectorAll('button').forEach(b=>b.disabled=false);
  }
}
async function saveEntry(c,body){
  await request('/'+c.id+'/catches',body);
  modal.close(); tab='board';
  await openContest(c.id); toast('Saalis kirjattu');
}
content.addEventListener('submit',e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target));
  mutate(async()=>{
    if(e.target.id==='create'){
      if (data.starts) data.starts = new Date(data.starts).getTime();
      else delete data.starts;
      const {id}=await request('',{...data,hours:Number(data.hours)});
      await enter(id);
      if(contest?.id===id)inviteBox(contest);
    }else if(e.target.id==='join'){
      let key=data.key.trim();
      if(!isInvite(key)){
        try {
          const u=new URL(key);
          if(u.origin!==location.origin||!/^\/kisa(?:\/(?:omat\.html|index\.html)?)?$/.test(u.pathname))throw new Error();
          key=u.hash.slice(1);
        }catch{throw new Error('Liitä kokonainen FastFishingin kisakutsu.');}
      }
      if(!isInvite(key))throw new Error('Tarkista kutsulinkki.');
      await goTo(key);
    }else if(e.target.id==='add'){
      function parse(text,places){
        const val=text.trim().replace(',','.');
        if(!val)return null;
        if(!/^\d+(\.\d+)?$/.test(val) || (val.split('.')[1]?.length||0)>places || +val<=0 || (places===1 && +val>500))
          throw new Error('Anna pituus väliltä 0,1–500 cm ja paino gramman tarkkuudella kilogrammoina.');
        return Number(val);
      }
      const entry={species:data.species,cm:parse(data.cm,1),kg:parse(data.kg,3)};
      if(entry.kg>maxKg[entry.species])throw new Error(byId('kg-limit').textContent);
      if (!data.image?.name) return saveEntry(contest,entry);
      const body=new FormData();
      for(const [key,val] of Object.entries(entry))if(val!==null)body.set(key,String(val));
      body.set('image',data.image,'saalis');
      const status=byId('upload-status');
      status.textContent='Kuvaa lähetetään ja tarkistetaan…';
      status.hidden=false;
      const fields=[...e.target.querySelectorAll('input,select')];
      fields.forEach(node=>node.disabled=true);
      try{await saveEntry(contest,body);}
      finally{status.hidden=true;fields.forEach(node=>node.disabled=false);}
    }
  });
});
async function click(id,value){
  const c=contest;
  switch(id){
    case 'help':return openBox('Pelisäännöt',`<div class="rules"><h3>1. Luo kisa</h3><p>Valitse kesto, kalalaji sekä pituus tai paino. Valitse aloitusaika tai aloita heti. Mukaan mahtuu 40 kalastajaa.</p>
      <h3>2. Jaa kutsu</h3><p>Lähetä linkki kavereille. Kaikki käyttävät omia FastFishing-tunnuksiaan. Järjestäjä voi vaihtaa linkin.</p>
      <h3>3. Kirjaa omat kalat</h3><p>Voit liittää saaliiseen kuvan, joka näkyy vain kisaporukalle. Voit myös tuoda oman julkisen saaliisi Saalisvirrasta. Mukaan lasketaan vain ennen määräaikaa kirjatut kalat, enintään 50 kalaa per osallistuja.</p>
      <h3>4. Paras saalis ratkaisee</h3><p>Tasatuloksella sija jaetaan. Voit poistaa oman virheellisen tuloksesi Saaliit-välilehdeltä. Järjestäjä voi poistaa muidenkin virheellisiä kirjauksia. Kuvat poistuvat 7 vuorokauden kuluttua alkuperäisestä julkaisusta. Mitat ja sijoitukset säilyvät. Jos poistat Saalisvirran julkaisun itse, myös siitä tuotu tulos poistuu.</p><p>Vain ylläpitäjä voi kiinnittää kuvan tai poistaa kiinnitetyn kuvan. Jos kuva on kiinnitetty suoraan kisassa, ylläpitäjän pitää ensin vapauttaa tai poistaa se ennen kuin siihen liittyvän kirjauksen, jäsenyyden tai kisan voi poistaa.</p></div>`);
    case 'close':return modal.close();
    case 'home':return goTo();
    case 'open':return goTo(value);
    case 'refresh':return c?openContest(c.id):load();
    case 'create':return createBox();
    case 'join':return joinBox();
    case 'accept':return mutate(async()=>{const {id}=await request('/join',{invite:value});await enter(id);});
    case 'invite':return inviteBox(c);
    case 'settings':return settings(c);
    case 'copy':
      try{await navigator.clipboard.writeText(codeLink(c));byId('copied').textContent='Kutsulinkki kopioitu.';}
      catch{byId('share').select();byId('copied').textContent='Kopioi valittu linkki.';}
      return;
    case 'share':
      try{await navigator.share({title:c.name,text:'Tuu mukaan kalakisaan – '+c.name,url:codeLink(c)});}
      catch(e){if(e.name!=='AbortError')byId('copied').textContent='Kopioi kutsulinkki ja jaa se viestillä.';}
      return;
    case 'clear-image':
      byId('image').value=''; updatePreview(); byId('image').focus(); return;
    case 'photo':{
      const k=c.catches.find(item=>item.id===Number(value));
      if(!k || !photo(k,c))return;
      const p=c.players.find(person=>person.id===k.user);
      const manage=user?.isAdmin && k.hasPhoto;
      const pin=manage && (!k.photoPinned || k.photoExpires>now());
      openBox(k.species+' · '+details(k),`<img class="zoom" ${k.hasPhoto?'crossorigin="use-credentials"':''} src="${photo(k,c)}" alt="${esc(k.species)}"><p class="sub">${esc(p.username)} · ${time(k.created)}</p>
        ${photoStatus(k)}
        ${manage?`<div class="actions">${pin?action('pin-photo',k.photoPinned?'Vapauta':'Kiinnitä','pin','',k.id):''}${action('delete-photo','Poista kuva','bin','danger',k.id)}</div>`:''}
        ${user?.isAdmin&&k.image?'<p class="sub">Hallitse tämän kuvan kiinnitystä <a href="/#saaliit">Saalisvirrassa</a>.</p>':''}`);
      modal.classList.add('viewer');
      if(!k.photoPinned && k.photoExpires)photoTimer=setTimeout(()=>{
        modal.close();
        update();
      },Math.max(0,k.photoExpires-now()));
      return;
    }
    case 'pin-photo':return mutate(async()=>{
      const k=c.catches.find(item=>item.id===Number(value));
      await request('/'+c.id+'/catches/'+value+'/photo/pin',{pinned:!k.photoPinned});
      modal.close();
      await openContest(c.id);
      toast(k.photoPinned?'Kiinnitys poistettu.':'Kuva kiinnitetty.');
    });
    case 'add':return addBox(c);
    case 'catches':case 'board':tab=id;return renderBoard();
    case 'posts':return mutate(async()=>{
      const rows=await request('/'+c.id+'/posts');
      openBox('Valitse oma saalis',`<p class="muted">${rows.length?'Valitse kuva kirjataksesi saaliin kisaan.':'Ei sopivia julkaisuja.'} Valittavissa ovat kisan aikana julkaistut omat saaliit, joissa laji ja vaadittu mitta täsmäävät.</p>
        <div class="stack">${rows.map(k=>action('post',`${photo(k)?`<img src="${photo(k)}" alt="">`:''}<span>${esc(k.species)}<small>${[k.cm&&num(k.cm)+' cm',k.kg&&num(k.kg,3)+' kg'].filter(Boolean).join(' · ')}</small></span>`,'','ghost post',k.id)).join('')}${action('add','Kirjaa käsin','plus','ghost')}</div>`);
    });
    case 'post':return mutate(()=>saveEntry(c,{post:Number(value)}));
    case 'delete-photo':case 'remove':case 'rotate':case 'leave':case 'destroy':return confirmBox(id,value);
    case 'confirm':return mutate(async()=>{
      const [type,entry]=value.split(':');
      const path={'delete-photo':'/catches/'+entry+'/photo',remove:'/catches/'+entry,rotate:'/rotate',leave:'/membership',destroy:''}[type];
      await request('/'+c.id+path,undefined,type==='rotate'?'POST':'DELETE');
      modal.close();
      if(type==='destroy'||type==='leave')return goTo();
      await openContest(c.id);
      if(type==='rotate'&&contest?.invite!==c.invite&&contest)inviteBox(contest);
    });
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-do]');
  if(button && !busy)click(button.dataset.do,button.dataset.val).catch(handleError);
});
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
modal.addEventListener('close',()=>{
  if (!modal.open) clearPreview();
  if(!modal.open && !contest && modal.dataset.route===route() && (isInvite(route())||['uusi','liity'].includes(route()))){
    history.replaceState(null,'',location.pathname); renderAccount();
  }
});
function update(){
  if(!document.hidden && !modal.open && !busy && contest)openContest(contest.id,true);
}
if(document.body.dataset.public==='true'){
  home();
} else {
window.addEventListener('hashchange',load);
window.addEventListener('pageshow',e=>{if(e.persisted)load();});
document.addEventListener('visibilitychange',update);
setInterval(update,20000);
load();
}
