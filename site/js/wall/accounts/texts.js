/**
 * @file Names of the numbers and of the actions of an account, in English: t() translates them.
 */

import { later } from '../../core/i18n.js';

/** Speeds of the games. */
export const SPEEDS = {
  ultraBullet: 'UltraBullet', bullet: later('Bullet'), blitz: later('Blitz'), rapid: later('Rapid'), classical: later('Classical'), correspondence: later('Correspondence'), daily: later('Daily'),
};

/** What the activity of GitLab can be; the rest is not named. */
export const ACTIONS = {
  'pushed to': later('pushed'), 'pushed new': later('pushed'), opened: later('opened'), closed: later('closed'), accepted: later('merged'), approved: later('approved'), 'commented on': later('commented'), created: later('created'), joined: later('joined'),
};

/** Counts. */
export const COUNTS = {
  followers: later('Followers'), repositories: later('Repositories'), members: later('Members'), online: later('Online'), reputation: later('Reputation'), today: later('Reputation today'), badges: later('Badges'),
};
