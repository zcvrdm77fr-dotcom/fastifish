import { warn, preview, clearPreview, openBox, needAccount } from './dialog.js';
import { byId, content, ico, esc, time, num, action } from './shared.js';
import { contestState, now, rules, codeLink } from './state.js';

function options(c){
  return (c?.species?[c.species]:contestState.fish).map(f=>`<option>${esc(f)}</option>`).join('');
}
function createBox(){
  if(!contestState.user)return needAccount('uusi');
  if(!contestState.fish.length)return warn('Kalalajeja ei ole vielä ladattu. Yritä hetken päästä uudelleen.');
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
    const limit=contestState.maxKg[byId('sp').value];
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
  const url=preview.previewURL=URL.createObjectURL(file);
  img.onerror=()=>{if(url===preview.previewURL){img.hidden=true;byId('photo-name').textContent='Esikatselu ei ole saatavilla.';}};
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

export { createBox, joinBox, inviteBox, addBox, updatePreview, settings, confirmBox };
