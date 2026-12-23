import { formatFeedTime, feedHeartIcon, feedCommentIcon, feedTrashIcon, toggleLike, toggleCommentsPanel, submitComment } from './comments.js';
import { deletePost, feedImageRetryUrl, openFeedImage, feedDeadline, changeFeedPin } from './media.js';
import { feedNow, feedAssetUrl } from './session.js';

function renderPostCard(post){
  const card = document.createElement('article');
  card.className = 'feed-post-card';

  const header = document.createElement('header');
  header.className = 'feed-post-header';
  const extra = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Tiedot ja kommentit';
  extra.append(summary);

  const avatar = document.createElement('span');
  avatar.className = 'feed-post-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = String(post.username || '?').trim().charAt(0).toUpperCase() || '?';

  const meta = document.createElement('div');
  meta.className = 'feed-post-meta';

  const userSpan = document.createElement('span');
  userSpan.className = 'feed-post-user';
  userSpan.textContent = post.username;

  const timeSpan = document.createElement('time');
  timeSpan.className = 'feed-post-time';
  timeSpan.textContent = formatFeedTime(post.createdAt);

  meta.append(userSpan, timeSpan);
  if (post.pinned || post.expiresAt) {
    const status = document.createElement('span');
    status.className = 'feed-expiry' + (post.pinned ? ' is-pinned' : '');
    status.textContent = post.pinned ? 'Kiinnitetty' : 'Poistuu ' + feedDeadline(post.expiresAt);
    extra.append(status);
  }
  header.append(avatar, meta);
  if (post.canPin && (!post.pinned || post.expiresAt > feedNow())) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'feed-action-btn feed-pin-btn';
    pin.setAttribute('aria-pressed',String(!!post.pinned));
    pin.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 7 4 4v1H5v-1l4-4zM12 15v6"/></svg>';
    pin.append(document.createTextNode(post.pinned ? 'Vapauta' : 'Kiinnitä'));
    pin.title=post.pinned?'Palauta alkuperäinen määräaika':'Säilytä kuva ylläpidon poistoon asti';
    pin.addEventListener('click',()=>changeFeedPin(post,pin));
    extra.append(pin);
  }
  card.appendChild(header);

  const imageUrl = feedAssetUrl(post.imageUrl);
  const imageButton = document.createElement('button');
  imageButton.type = 'button';
  imageButton.className = 'feed-image-button';
  imageButton.setAttribute('aria-label', 'Avaa saaliskuva suurena');
  imageButton.title = 'Avaa kuva';

  const img = document.createElement('img');
  img.className = 'feed-post-image';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = 'Saaliskuva käyttäjältä ' + post.username;

  const imageStatus = document.createElement('span');
  imageStatus.className = 'feed-image-status';
  imageStatus.hidden = true;

  let retryCount = 0;
  let imageFailed = false;
  const loadImage = () => {
    imageFailed = false;
    imageButton.classList.remove('is-error');
    imageStatus.hidden = true;
    img.src = retryCount ? feedImageRetryUrl(imageUrl) : imageUrl;
  };
  img.addEventListener('load', () => {
    // Käytä kortissa kuvan omaa kuvasuhdetta. Kuvan ja kehyksen yhteinen korkeusraja
    // varmistaa, että myös pystykuva näkyy kokonaan eikä vuoda rajatun kehyksen ulkopuolelle.
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      imageButton.style.setProperty('--feed-image-ratio', img.naturalWidth + ' / ' + img.naturalHeight);
    }
    imageFailed = false;
    imageButton.classList.remove('is-error');
    imageStatus.hidden = true;
  });
  img.addEventListener('error', () => {
    if (retryCount < 1) {
      retryCount += 1;
      setTimeout(loadImage, 500);
      return;
    }
    imageFailed = true;
    imageButton.classList.add('is-error');
    imageStatus.textContent = 'Kuvan lataus epäonnistui. Paina ja yritä uudelleen.';
    imageStatus.hidden = false;
  });
  imageButton.addEventListener('click', () => {
    if (imageFailed) {
      retryCount = 0;
      loadImage();
      return;
    }
    openFeedImage(img.currentSrc || img.src, img.alt, imageButton);
  });

  imageButton.append(img, imageStatus);
  card.appendChild(imageButton);
  loadImage();

  const body = document.createElement('div');
  body.className = 'feed-post-body';

  const heading = document.createElement('h3');
  const measures = [post.species || 'Saalis'];
  if (post.weightKg > 0) measures.push(Number(post.weightKg).toLocaleString('fi-FI') + ' kg');
  if (post.lengthCm > 0) measures.push(Number(post.lengthCm).toLocaleString('fi-FI') + ' cm');
  heading.textContent = measures.join(' · ');
  body.append(heading);
  if (post.catchLocation) {
    const place = document.createElement('div');
    place.className = 'catch-place';
    place.innerHTML = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
    place.append(document.createTextNode(post.catchLocation));
    body.append(place);
  }
  for (const text of [post.caption, post.lure && 'Viehe tai syötti: ' + post.lure]) {
    if (!text) continue;
    const line = document.createElement('p');
    line.textContent = text;
    extra.append(line);
  }

  const actions = document.createElement('div');
  actions.className = 'feed-post-actions';

  const likeBtn = document.createElement('button');
  likeBtn.type = 'button';
  likeBtn.className = 'feed-action-btn feed-like-btn' + (post.likedByMe ? ' liked' : '');
  likeBtn.setAttribute('aria-label', 'Tykkää');
  likeBtn.innerHTML = feedHeartIcon() + '<span class="feed-like-count">' + (post.likeCount || 0) + '</span>';
  extra.append(actions);
  actions.appendChild(likeBtn);

  const commentsWrap = document.createElement('div');
  commentsWrap.className = 'feed-comments';
  commentsWrap.hidden = true;
  commentsWrap.innerHTML = '<div class="feed-comment-list"></div>' +
    '<div class="feed-comment-form"><input type="text" class="feed-comment-input" maxlength="300" aria-label="Kirjoita kommentti"><button type="button" class="btn feed-comment-submit">Lähetä</button></div>' +
    '<p class="feed-comment-status"></p>';

  const commentBtn = document.createElement('button');
  commentBtn.type = 'button';
  commentBtn.className = 'feed-action-btn feed-comment-btn';
  commentBtn.setAttribute('aria-label', 'Kommentit');
  commentBtn.innerHTML = feedCommentIcon() + '<span class="feed-comment-count">' + (post.commentCount || 0) + '</span>';
  actions.appendChild(commentBtn);
  const commentCountEl = commentBtn.querySelector('.feed-comment-count');

  likeBtn.addEventListener('click', () => toggleLike(post.id, likeBtn));
  commentBtn.addEventListener('click', () => toggleCommentsPanel(post.id, commentsWrap, commentCountEl));
  commentsWrap.querySelector('.feed-comment-submit').addEventListener('click', () => submitComment(post.id, commentsWrap, commentCountEl));
  commentsWrap.querySelector('.feed-comment-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitComment(post.id, commentsWrap, commentCountEl); }
  });

  if (post.canDelete) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'feed-action-btn feed-delete-btn';
    delBtn.setAttribute('aria-label', 'Poista');
    delBtn.innerHTML = feedTrashIcon() + '<span>Poista</span>';
    delBtn.addEventListener('click', () => deletePost(post.id));
    actions.appendChild(delBtn);
  }

  extra.append(commentsWrap);
  body.append(extra);
  card.appendChild(body);
  return card;
}

export { renderPostCard };
