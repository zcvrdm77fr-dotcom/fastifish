import { actions } from '../actions.js';
import './profiles.js';
import { renderFeedAuth } from './auth.js';
import { updateFeedPostCommentCount, renderFeedPosts, loadFeed, initFeedPage } from './list.js';

Object.assign(actions, { renderFeedAuth, updateFeedPostCommentCount, renderFeedPosts, loadFeed, initFeedPage });
export { initFeedPage };
