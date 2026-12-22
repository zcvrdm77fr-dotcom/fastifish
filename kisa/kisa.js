import { renderAccount, home, renderBoard } from './board.js';
import { toast, preview, clearPreview, openBox, handleError, request } from './dialog.js';
import { createBox, joinBox, inviteBox, addBox, updatePreview, settings, confirmBox } from './forms.js';
import { openContest, goTo, load, enter } from './load.js';
import { byId, modal, content, esc, time, num, details, photo, photoStatus, action, isInvite, route } from './shared.js';
import { contestState, now, codeLink } from './state.js';

async function mutate(fn){
  if(contestState.busy)return;
  contestState.busy=true;
  const form=content.querySelector('form');
  content.querySelectorAll('button').forEach(b=>b.disabled=true);
  if(content.querySelector('.err'))content.querySelector('.err').textContent='';
  try{await fn();}
  catch(e){handleError(e);}
  finally{
    contestState.busy=false;
    if(form?.isConnected || !form)content.querySelectorAll('button').forEach(b=>b.disabled=false);
  }
}
async function saveEntry(c,body){
  await request('/'+c.id+'/catches',body);
  modal.close(); contestState.tab='board';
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
      if(contestState.contest?.id===id)inviteBox(contestState.contest);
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
      if(entry.kg>contestState.maxKg[entry.species])throw new Error(byId('kg-limit').textContent);
      if (!data.image?.name) return saveEntry(contestState.contest,entry);
      const body=new FormData();
      for(const [key,val] of Object.entries(entry))if(val!==null)body.set(key,String(val));
      body.set('image',data.image,'saalis');
      const status=byId('upload-status');
      status.textContent='Kuvaa lähetetään ja tarkistetaan…';
      status.hidden=false;
      const fields=[...e.target.querySelectorAll('input,select')];
      fields.forEach(node=>node.disabled=true);
      try{await saveEntry(contestState.contest,body);}
      finally{status.hidden=true;fields.forEach(node=>node.disabled=false);}
    }
  });
});
async function click(id,value){
  const c=contestState.contest;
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
      const manage=contestState.user?.isAdmin && k.hasPhoto;
      const pin=manage && (!k.photoPinned || k.photoExpires>now());
      openBox(k.species+' · '+details(k),`<img class="zoom" ${k.hasPhoto?'crossorigin="use-credentials"':''} src="${photo(k,c)}" alt="${esc(k.species)}"><p class="sub">${esc(p.username)} · ${time(k.created)}</p>
        ${photoStatus(k)}
        ${manage?`<div class="actions">${pin?action('pin-photo',k.photoPinned?'Vapauta':'Kiinnitä','pin','',k.id):''}${action('delete-photo','Poista kuva','bin','danger',k.id)}</div>`:''}
        ${contestState.user?.isAdmin&&k.image?'<p class="sub">Hallitse tämän kuvan kiinnitystä <a href="/#saaliit">Saalisvirrassa</a>.</p>':''}`);
      modal.classList.add('viewer');
      if(!k.photoPinned && k.photoExpires)preview.photoTimer=setTimeout(()=>{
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
    case 'catches':case 'board':contestState.tab=id;return renderBoard();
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
      if(type==='rotate'&&contestState.contest?.invite!==c.invite&&contestState.contest)inviteBox(contestState.contest);
    });
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-do]');
  if(button && !contestState.busy)click(button.dataset.do,button.dataset.val).catch(handleError);
});
modal.addEventListener('cancel',e=>{if(contestState.busy)e.preventDefault();});
modal.addEventListener('close',()=>{
  if (!modal.open) clearPreview();
  if(!modal.open && !contestState.contest && modal.dataset.route===route() && (isInvite(route())||['uusi','liity'].includes(route()))){
    history.replaceState(null,'',location.pathname); renderAccount();
  }
});
function update(){
  if(!document.hidden && !modal.open && !contestState.busy && contestState.contest)openContest(contestState.contest.id,true);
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
