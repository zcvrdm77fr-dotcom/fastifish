import { promptAction } from '../ui/prompt.js';
import { actions } from '../actions.js';
import { session, feedApi, removeFeedItem } from './session.js';

function formatFeedTime(value) {
  try {
    if (!value) return '';

    const str = String(value);
    const d = new Date(
      str.includes('T') ? str : str.replace(' ', 'T') + 'Z'
    );

    if (Number.isNaN(d.getTime())) return '';

    return d.toLocaleString('fi-FI', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return '';
  }
}

function feedHeartIcon(){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"></path></svg>';
}
function feedCommentIcon(){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-3.8 7.1 8.5 8.5 0 0 1-9 .4L3 21l1.9-5.2a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>';
}
function feedTrashIcon(){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
}

// Jos käyttäjä ei ole kirjautunut, viedään näkyviin kirjautumislomakkeeseen sen sijaan että
// yritettäisiin API-kutsua joka joka tapauksessa hylättäisiin 401:llä.
function feedPromptLogin(){
  const card = document.getElementById('feedAuthCard');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function toggleLike(postId, btn){
  if (!session.feedUser) { feedPromptLogin(); return; }
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    const data = await feedApi('/api/posts/' + postId + '/like', { method: 'POST' });
    btn.classList.toggle('liked', data.liked);
    const countEl = btn.querySelector('.feed-like-count');
    if (countEl) countEl.textContent = data.likeCount;
    const post = session.feedPosts.find(item => item.id === postId);
    if (post) {
      post.likedByMe = data.liked;
      post.likeCount = data.likeCount;
    }
  } catch(e) {
    // Hiljainen epäonnistuminen (esim. verkkokatkos) - painike jää ennalleen, voi yrittää uudelleen.
  } finally {
    btn.disabled = false;
  }
}

async function deleteComment(postId, commentId, item, countEl){
  if (!await promptAction('Poistetaanko tämä kommentti?')) return;
  try {
    await removeFeedItem('/api/posts/' + postId + '/comments/' + commentId);
    item.remove();
    if (countEl) countEl.textContent = String(Math.max(0, (parseInt(countEl.textContent, 10) || 1) - 1));
    actions.updateFeedPostCommentCount(postId, -1);
  } catch(e) {
    await promptAction(e.message || 'Poisto epäonnistui.', false);
  }
}

function renderFeedComment(c, postId, countEl){
  const item = document.createElement('div');
  item.className = 'feed-comment-item';
  const head = document.createElement('span');
  head.innerHTML = '<span class="feed-comment-user"></span><span class="feed-comment-time"></span>';
  head.querySelector('.feed-comment-user').textContent = c.username;
  head.querySelector('.feed-comment-time').textContent = formatFeedTime(c.createdAt);
  item.appendChild(head);
  const body = document.createElement('p');
  body.textContent = c.body;
  item.appendChild(body);
  if (c.canDelete) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'feed-comment-delete-btn';
    delBtn.setAttribute('aria-label', 'Poista kommentti');
    delBtn.innerHTML = feedTrashIcon();
    delBtn.addEventListener('click', () => deleteComment(postId, c.id, item, countEl));
    item.appendChild(delBtn);
  }
  return item;
}

async function loadComments(postId, wrap, countEl){
  const listEl = wrap.querySelector('.feed-comment-list');
  listEl.textContent = 'Ladataan kommentteja...';
  try {
    const data = await feedApi('/api/posts/' + postId + '/comments');
    listEl.innerHTML = '';
    if (!data.comments.length) {
      const p = document.createElement('p');
      p.className = 'feed-comment-status';
      p.textContent = 'Ei vielä kommentteja.';
      listEl.appendChild(p);
    } else {
      data.comments.forEach(c => listEl.appendChild(renderFeedComment(c, postId, countEl)));
    }
  } catch(e) {
    listEl.textContent = 'Kommenttien lataus epäonnistui.';
  }
}

function toggleCommentsPanel(postId, wrap, countEl){
  const wasHidden = wrap.hidden;
  wrap.hidden = !wasHidden;
  if (wasHidden && !wrap.dataset.loaded) {
    wrap.dataset.loaded = '1';
    loadComments(postId, wrap, countEl);
  }
}

async function submitComment(postId, wrap, countEl){
  if (!session.feedUser) { feedPromptLogin(); return; }
  const input = wrap.querySelector('.feed-comment-input');
  const statusEl = wrap.querySelector('.feed-comment-status');
  const body = input.value.trim();
  if (!body) return;
  input.disabled = true;
  try {
    const comment = await feedApi('/api/posts/' + postId + '/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body })
    });
    const listEl = wrap.querySelector('.feed-comment-list');
    const emptyMsg = listEl.querySelector('.feed-comment-status');
    if (emptyMsg) emptyMsg.remove();
    listEl.appendChild(renderFeedComment(comment, postId, countEl));
    input.value = '';
    if (statusEl) statusEl.textContent = '';
    if (countEl) countEl.textContent = String((parseInt(countEl.textContent, 10) || 0) + 1);
    actions.updateFeedPostCommentCount(postId, 1);
  } catch(e) {
    if (statusEl) statusEl.textContent = e.message || 'Kommentin lähetys epäonnistui.';
  } finally {
    input.disabled = false;
  }
}

export { formatFeedTime, feedHeartIcon, feedCommentIcon, feedTrashIcon, toggleLike, toggleCommentsPanel, submitComment };
