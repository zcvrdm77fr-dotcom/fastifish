import { promptAction } from '../ui/prompt.js';
import { actions } from '../actions.js';
import { session, feedNow, feedAssetUrl, feedApi, removeFeedItem } from './session.js';

async function deletePost(postId){
  if (!await promptAction('Poistetaanko tämä saaliskuva pysyvästi?')) return;
  try {
    await removeFeedItem('/api/posts/' + postId);
    session.feedPosts = session.feedPosts.filter(post => post.id !== postId);
    actions.renderFeedPosts();
  } catch(e) {
    await promptAction(e.message || 'Poisto epäonnistui.', false);
  }
}

function feedImageRetryUrl(url){
  const retryUrl = new URL(url, window.location.href);
  retryUrl.searchParams.set('ff_retry', String(Date.now()));
  return retryUrl.href;
}

function openFeedImage(url, alt, trigger){
  const modal = document.createElement('div');
  modal.className = 'feed-image-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Saaliskuva suurena');

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'feed-image-modal-close';
  closeBtn.setAttribute('aria-label', 'Sulje suuri kuva');
  closeBtn.textContent = '×';

  const largeImg = document.createElement('img');
  largeImg.src = url;
  largeImg.alt = alt;

  const previousOverflow = document.body.style.overflow;
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    document.body.style.overflow = previousOverflow;
    modal.remove();
    if (trigger) trigger.focus();
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape') close();
  };

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener('keydown', onKeyDown);
  modal.append(closeBtn, largeImg);
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  closeBtn.focus();
}

function feedDeadline(timestamp) {
  return new Date(timestamp).toLocaleString('fi-FI',{
    timeZone:'Europe/Helsinki', day:'numeric', month:'numeric',hour:'2-digit',minute:'2-digit'
  });
}

async function changeFeedPin(post,button) {
  if (button.disabled || !post.canPin) return;
  if (post.pinned && !await promptAction('Vapautetaanko kuva? Se poistuu alkuperäisen viikon määräajan päättyessä.')) return;
  button.disabled = true;
  try {
    await feedApi('/api/posts/'+post.id+'/pin', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({pinned:!post.pinned})
    });
    await actions.loadFeed(true);
  } catch (error) {
    await promptAction(error.message || 'Kuvan kiinnitystä ei voitu muuttaa.', false);
  } finally {
    button.disabled = false;
  }
}

function scheduleFeedExpiry() {
  clearTimeout(session.feedExpiryTimer);
  const next = session.feedPosts.reduce((t,p)=>!p.pinned && p.expiresAt ? Math.min(t,p.expiresAt) : t, Infinity);
  if (!Number.isFinite(next)) return;
  session.feedExpiryTimer=setTimeout(()=>{
    const expired=session.feedPosts.filter(p=>!p.pinned && p.expiresAt && p.expiresAt<=feedNow());
    if (!expired.length) return scheduleFeedExpiry();
    const modal=document.querySelector('.feed-image-modal');
    const src=modal?.querySelector('img')?.src;
    if(src && expired.some(p=>src.split('?')[0]===new URL(feedAssetUrl(p.imageUrl),location.href).href)){
      modal.querySelector('.feed-image-modal-close')?.click();
    }
    session.feedPosts=session.feedPosts.filter(p=>!expired.includes(p));
    actions.renderFeedPosts();
    // A different administrator may have pinned a picture while this tab was open.
    if (!session.feedLoading && document.getElementById('feedi')?.classList.contains('active')) actions.loadFeed(true);
  }, Math.max(50, Math.min(604800000,next-feedNow()+20)));
}

export { deletePost, feedImageRetryUrl, openFeedImage, feedDeadline, changeFeedPin, scheduleFeedExpiry };
