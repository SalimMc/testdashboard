/**
 * @file Stack Overflow accounts: reputation and badges (https://api.stackexchange.com/docs). A connection has 300 requests per day,
 * and an answer can ask to wait (`backoff`).
 */

import { decodeEntities } from '../../shared/entities.js';
import { failure, webUrl } from './read.js';

/** @type {import('./index.js').Reader} */
export const stackoverflow = {
  every: 15,
  async read(id, get) {
    const { items: [user] = [], backoff, quota_remaining: left } = await get(`https://api.stackexchange.com/2.3/users/${id}?site=stackoverflow`);
    if (!user) throw failure('not found', { missing: true });
    const { gold = 0, silver = 0, bronze = 0 } = user.badge_counts || {};
    return {
      name: decodeEntities(user.display_name), picture: webUrl(user.profile_image), lines: [],
      counts: { reputation: user.reputation, today: user.reputation_change_day, badges: gold + silver + bronze },
      wait: left === 0 ? 3600 : backoff, // seconds
    };
  },
};
