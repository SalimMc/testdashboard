/**
 * @file Lichess accounts: ratings, their progress and games (https://lichess.org/api). One request at a time.
 */

import { later } from '../../core/i18n.js';
import { failure, webUrl } from './read.js';

const SPEEDS = ['ultraBullet', 'bullet', 'blitz', 'rapid', 'classical', 'correspondence'];

/** @type {import('./index.js').Reader} */
export const lichess = {
  every: 5,
  async read(id, get) {
    const user = await get(`https://lichess.org/api/user/${id}`);
    if (user.disabled) throw failure('closed', { missing: true });
    const { win, draw, loss } = user.count || {};
    const playing = webUrl(user.playing);
    return {
      name: user.username, games: { win, draw, loss }, counts: {},
      ratings: SPEEDS.map((speed) => ({ id: speed, ...user.perfs?.[speed] })).filter((s) => s.games).sort((a, b) => b.games - a.games).slice(0, 3)
        .map((s) => ({ id: s.id, value: s.rating, trend: s.prog })),
      lines: playing ? [{ icon: '🟢', label: later('Playing now'), url: playing }] : [],
    };
  },
};
