const API_BASE = String(window.FASTFISH_API_BASE || '').trim().replace(/\/+$/, '');

const { escapeHtml, imageUrl, request } = window.fishingClient;
const assetUrl = path => imageUrl(API_BASE, path);
const api = path => request(API_BASE + path, {
  credentials: window.FASTFISH_ACCOUNT_URL ? 'omit' : 'include'
});

async function loadWeeklyInsights(){
  const section = document.getElementById('feedi');
  if (!section || document.getElementById('ffWeeklyInsights')) return;
  const card = document.createElement('section');
  card.id = 'ffWeeklyInsights'; card.className='ff-next-card ff-next-insights';
  card.innerHTML = '<h2>Viikon saaliit</h2><p class="ff-next-muted">Ladataan Saalisvirran havaintoja…</p>';
  document.getElementById('feedFilters').append(card);
  try {
    const data = await api('/api/insights/weekly');
    const species = data.topSpecies?.length ? data.topSpecies.map(x=>`<span class="ff-next-chip">${escapeHtml(x.name)} · ${x.catches}</span>`).join('') : '<span class="ff-next-muted">Lajihavaintoja ei vielä tarpeeksi.</span>';
    const lures = data.topLures?.length ? data.topLures.map(x=>`<span class="ff-next-chip">${escapeHtml(x.name)} · ${x.catches}</span>`).join('') : '<span class="ff-next-muted">Viehehavaintoja ei vielä tarpeeksi.</span>';
    card.innerHTML = `<h2>Viikon saaliit</h2><p><strong>${data.totalCatches}</strong> saalishavaintoa viimeisen 7 päivän aikana.</p><h3>Lajit</h3><div class="ff-next-chips">${species}</div><h3>Vieheet / syötit</h3><div class="ff-next-chips">${lures}</div>${data.busiestHour ? `<p class="ff-next-muted">Eniten julkaisuja noin klo ${String(data.busiestHour.hour).padStart(2,'0')}:00.</p>`:''}`;
  } catch { card.innerHTML = '<h2>Viikon saaliit</h2><p class="ff-next-muted">Trendit eivät ole juuri nyt saatavilla.</p>'; }
}

function profileModal(){
  let backdrop = document.getElementById('ffProfileBackdrop');
  if (backdrop) return backdrop;
  backdrop = document.createElement('dialog'); backdrop.id='ffProfileBackdrop'; backdrop.className='ff-next-modal-backdrop'; backdrop.setAttribute('aria-labelledby','ffProfileTitle');
  backdrop.innerHTML='<div class="ff-next-modal"><div class="ff-next-modal-head"><h2 id="ffProfileTitle">Profiili</h2><button class="ff-next-close" id="ffProfileClose" type="button" aria-label="Sulje">×</button></div><div id="ffProfileBody"></div></div>';
  document.body.appendChild(backdrop);
  const close = () => backdrop.close();
  document.getElementById('ffProfileClose').addEventListener('click', close);
  backdrop.addEventListener('click', e=>{if(e.target===backdrop) close();});
  return backdrop;
}

let activeProfile = 0;
async function openProfile(username){
  const request = ++activeProfile;
  const modal=profileModal(); const body=document.getElementById('ffProfileBody');
  document.getElementById('ffProfileTitle').textContent=`@${username}`; body.innerHTML='<p>Ladataan profiilia…</p>'; modal.showModal();
  try {
    const { profile:p } = await api(`/api/profiles/${encodeURIComponent(username)}`);
    if (request !== activeProfile) return;
    body.innerHTML=`<div class="ff-next-stats"><div class="ff-next-stat"><strong>${p.postCount}</strong>saalista</div><div class="ff-next-stat"><strong>${p.speciesCount}</strong>lajia</div><div class="ff-next-stat"><strong>${p.likesReceived}</strong>tykkäystä</div><div class="ff-next-stat"><strong>${p.biggestWeightKg ?? '–'} kg</strong>ennätyspaino</div><div class="ff-next-stat"><strong>${p.longestFishCm ?? '–'} cm</strong>pisin kala</div></div>
      ${p.topSpecies?.length?`<h3>Yleisimmät lajit</h3><div class="ff-next-chips">${p.topSpecies.map(x=>`<span class="ff-next-chip">${escapeHtml(x.species)} · ${x.catches}</span>`).join('')}</div>`:''}
      ${p.topLures?.length?`<h3>Yleisimmät vieheet</h3><div class="ff-next-chips">${p.topLures.map(x=>`<span class="ff-next-chip">${escapeHtml(x.lure)} · ${x.catches}</span>`).join('')}</div>`:''}
      ${p.recentPosts?.length?`<h3>Viimeisimmät saaliit</h3><div class="ff-next-gallery">${p.recentPosts.map(x=>`<img loading="lazy" src="${assetUrl(x.imageUrl)}" alt="${escapeHtml(x.species || 'Saaliskuva')}">`).join('')}</div>`:'<p>Ei vielä julkaistuja saaliita.</p>'}`;
  } catch { if (request === activeProfile) body.innerHTML='<p>Profiilia ei voitu ladata.</p>'; }
}

function decorateProfiles(root){
  root.querySelectorAll?.('.feed-post-user,.feed-comment-user').forEach(el=>{
    if (el.dataset.ffProfileReady) return;
    el.dataset.ffProfileReady='1'; el.classList.add('ff-next-profile-trigger'); el.tabIndex=0; el.setAttribute('role','button'); el.setAttribute('aria-label',`Avaa käyttäjän ${el.textContent.trim()} profiili`);
    const open=()=>openProfile(el.textContent.trim()); el.addEventListener('click',open); el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
  });
}

function init(){
  document.getElementById('feedFilters')?.addEventListener('toggle', loadWeeklyInsights, { once: true });
  const feed = document.getElementById('feedi');
  if (!feed) return;
  decorateProfiles(feed);
  new MutationObserver(mutations=>mutations.forEach(m=>m.addedNodes.forEach(node=>{if(node.nodeType===1) decorateProfiles(node);}))).observe(feed,{childList:true,subtree:true});
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true }); else init();
