import { actions } from '../actions.js';
import { renderPostCard } from './card.js';
import { scheduleFeedExpiry } from './media.js';
import { session, updateFeedWeightLimit, feedApi, fetchFeedUser } from './session.js';

function updateFeedPostCommentCount(postId, delta){
  const post = session.feedPosts.find(item => item.id === postId);
  if (post) post.commentCount = Math.max(0, Number(post.commentCount || 0) + delta);
}

function feedSearchText(post){
  return [post.username, post.caption, post.species, post.catchLocation, post.lure]
    .filter(Boolean).join(' ').toLocaleLowerCase('fi-FI');
}

function addStatusAction(status, label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', action);
  status.append(button);
}

function renderFeedPosts(){
  const listEl = document.getElementById('feedList');
  const statusEl = document.getElementById('feedListStatus');
  const countEl = document.getElementById('feedVisibleCount');
  const searchEl = document.getElementById('feedSearchInput');
  const speciesEl = document.getElementById('feedSpeciesFilter');
  if (!listEl) return;

  const query = String(searchEl && searchEl.value || '').trim().toLocaleLowerCase('fi-FI');
  const species = String(speciesEl && speciesEl.value || '');
  scheduleFeedExpiry();
  const visible = session.feedPosts.filter(post => {
    if (species && post.species !== species) return false;
    return !query || feedSearchText(post).includes(query);
  });

  listEl.replaceChildren(...visible.map(renderPostCard));
  if (countEl) countEl.textContent = session.feedPosts.length
    ? visible.length + ' / ' + session.feedPosts.length + ' ladatusta julkaisusta'
    : '';

  if (statusEl && !session.feedLoading) {
    statusEl.classList.toggle('empty-state', !visible.length);
    statusEl.textContent = session.feedPosts.length === 0
      ? 'Ei vielä saaliskuvia – ole ensimmäinen!'
      : (visible.length === 0 ? 'Näillä hakuehdoilla ei löytynyt saaliita.' : '');
    if (!visible.length && session.feedPosts.length) {
      addStatusAction(statusEl, 'Tyhjennä haku', () => {
        searchEl.value = '';
        speciesEl.value = '';
        renderFeedPosts();
        searchEl.focus();
      });
    } else if (!session.feedPosts.length) {
      addStatusAction(statusEl, 'Kirjaa saalis', () => actions.showPage('feedi', false, true));
    }
  }
}

function showFeedSkeleton(){
  const listEl = document.getElementById('feedList');
  if (!listEl) return;
  listEl.innerHTML = '';
  for (let i = 0; i < 2; i += 1) {
    const skeleton = document.createElement('article');
    skeleton.className = 'feed-skeleton';
    skeleton.setAttribute('aria-hidden', 'true');
    skeleton.innerHTML =
      '<div class="feed-skeleton-head"><span class="feed-skeleton-avatar"></span>' +
      '<span class="feed-skeleton-lines"><i class="feed-skeleton-line"></i><i class="feed-skeleton-line"></i></span></div>' +
      '<div class="feed-skeleton-image"></div><div class="feed-skeleton-body"></div>';
    listEl.appendChild(skeleton);
  }
}

async function loadFeed(reset){
  if (session.feedLoading) return;
  session.feedLoading = true;
  const listEl = document.getElementById('feedList');
  const statusEl = document.getElementById('feedListStatus');
  const moreBtn = document.getElementById('feedLoadMoreBtn');

  let skeletonTimer;
  if (reset) {
    session.feedCursor = null;
    session.feedHasMore = true;
    session.feedPosts = [];
    skeletonTimer = setTimeout(showFeedSkeleton, 150);
  }
  if (statusEl) statusEl.textContent = '';
  if (moreBtn) {
    moreBtn.hidden = true;
    moreBtn.disabled = true;
  }

  try {
    const qs = session.feedCursor ? `?before=${session.feedCursor.id}&beforePinned=${session.feedCursor.pinned ? 1 : 0}&limit=20` : '?limit=20';
    const data = await feedApi('/api/posts' + qs);
    if (data.maxKg) {
      session.feedMaxKg = data.maxKg;
      updateFeedWeightLimit();
    }
    if (Number.isFinite(data.now)) session.feedClockOffset=data.now-Date.now();
    const posts = data.posts || [];
    const knownIds = new Set(session.feedPosts.map(post => post.id));
    posts.forEach(post => {
      if (knownIds.has(post.id)) return;
      knownIds.add(post.id);
      session.feedPosts.push(post);
    });
    session.feedHasMore = posts.length === 20;
    if (posts.length) session.feedCursor = posts[posts.length - 1];
    session.feedLoading = false;
    renderFeedPosts();
    if (moreBtn) moreBtn.hidden = !session.feedHasMore;
  } catch(e) {
    if (listEl && reset) listEl.innerHTML = '';
    if (statusEl) {
      statusEl.classList.add('empty-state');
      statusEl.textContent = e.offline ? 'Yhteys saalisvirtaan katkesi.' : 'Saaliiden lataus epäonnistui.';
      addStatusAction(statusEl, 'Yritä uudelleen', () => loadFeed(reset));
    }
    if (e.offline) actions.renderFeedAuth();
  } finally {
    clearTimeout(skeletonTimer);
    session.feedLoading = false;
    if (moreBtn) moreBtn.disabled = false;
  }
}

document.getElementById('feedLoadMoreBtn')?.addEventListener('click', () => loadFeed(false));
document.getElementById('feedSearchInput')?.addEventListener('input', renderFeedPosts);
document.getElementById('feedSpeciesFilter')?.addEventListener('change', renderFeedPosts);


async function initFeedPage(compose = false){
  await fetchFeedUser();
  actions.renderFeedAuth();
  if (compose && !session.feedApiOffline && document.querySelector('#feedi.active')) {
    if (!session.feedUser && window.FASTFISH_ACCOUNT_URL) {
      location.assign(window.FASTFISH_ACCOUNT_URL + '#uusi');
      return;
    }
    document.querySelector('#feedComposerToggle, #feedAuthToggle')?.click();
  }
  await loadFeed(true); // asettaa feedApiOffline:n jos palvelinta ei tavoiteta
}

export { updateFeedPostCommentCount, renderFeedPosts, loadFeed, initFeedPage };
