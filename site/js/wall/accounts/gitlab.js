/**
 * @file GitLab accounts: public activity. The site does not give the followers without an account.
 */

import { failure, webUrl } from './read.js';
import { ACTIONS } from './texts.js';

const API = 'https://gitlab.com/api/v4/users';
const MAX_EVENTS = 4;

/** @type {import('./index.js').Reader} */
export const gitlab = {
  every: 10,
  async read(id, get) {
    const [user] = await get(`${API}?username=${encodeURIComponent(id)}`);
    if (!user) throw failure('not found', { missing: true });
    const events = await get(`${API}/${Number(user.id)}/events?per_page=${MAX_EVENTS}`);
    return {
      name: user.name, picture: webUrl(user.avatar_url), counts: {},
      lines: events.map((e) => ({ id: e.id, icon: '🦊', title: e.push_data?.commit_title || e.target_title || e.push_data?.ref || user.username, note: ACTIONS[e.action_name], time: e.created_at, url: webUrl(user.web_url) })),
    };
  },
};
