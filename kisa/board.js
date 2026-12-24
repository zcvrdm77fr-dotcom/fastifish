import { byId, view, hero, paths, ico, esc, metric, time, weight, lengthOf, best, details, photo, photoStatus, catchImage, avatar, tag, action, tool, route, validRoute, login } from './shared.js';
import { contestState, now, upcoming, active, remaining, rules } from './state.js';

function renderAccount(){
  byId('account').innerHTML = contestState.user ? `<a class="account" href="/#saaliit">${avatar(contestState.user)}<b>${esc(contestState.user.username)}</b></a>` : `<a class="account" href="/saaliit/#kisa${validRoute(route())?'='+route():''}">${ico('user')}Kirjaudu</a>`;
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
        '<div class="art"><img src="/web/lures/hauki.webp" srcset="/web/lures/hauki-sm.webp 400w, /web/lures/hauki.webp 800w" sizes="340px" width="800" height="520" loading="lazy" alt="Hauki – esimerkkikuva"></div>'}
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
  if (!contestState.user) {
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
  const c=contestState.contest;
  hero.hidden=true;
  const old=document.activeElement?.dataset.do;
  view.innerHTML=`<div class="breadcrumb">${action('home','Omat kisat','','plain')}</div>
    <section class="hero mini"><div class="copy">
      <div class="eyebrow">${ico('cup')}${remaining(c)}</div><h1>${esc(c.name)}</h1>
      <p>${rules(c)} · ${c.players.length} mukana</p>
      <p class="sub">${c.ends>now()?'Päättyy':'Päättyi'} ${time(c.ends)} Suomen aikaa</p>
      <div class="actions">${active(c)?action('add','Lisää saalis','plus'):''}${c.ends>now()?action('invite','Kutsu','link','ghost'):''}${action('settings','Asetukset','gear','ghost')}</div>
    </div></section>
    <div class="tabs">${action('board','Tulokset','','tab'+(contestState.tab==='board'?' active':''))}${action('catches',`Saaliit (${c.catches.length})`,'','tab'+(contestState.tab==='catches'?' active':''))}${tool('refresh','Päivitä tulokset','refresh')}</div>
    ${upcoming(c)?'<p>Saaliita voi kirjata kisan alettua.</p>':contestState.tab==='board'?ranking(c):catchList(c)}
    <p class="note">${ico('lock')}Vain osallistujille. ${c.ends>now()?'Tulokset päivittyvät 20 sekunnin välein.':'Kisa on päättynyt.'}</p>`;
  if(['board','catches','refresh','settings','invite','add'].includes(old))view.querySelector('[data-do="'+old+'"]')?.focus({preventScroll:true});
}

export { renderAccount, home, renderBoard };
