/**
 * @file Chess.com accounts: ratings, games and followers (https://www.chess.com/news/view/published-data-api). The site asks for
 * one request at a time. The games of the month can be a big file: they are read only after a new game.
 */

import { webUrl } from './read.js';
import { SPEEDS as SPEED_NAMES } from './texts.js';

const API = 'https://api.chess.com/pub/player';
const SPEEDS = ['bullet', 'blitz', 'rapid', 'daily'];
const MAX_GAMES = 4;
/** Results of the player that are neither a win nor a loss. */
const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];

/**
 * Last games of a player, newest first.
 * @param {object[]} games - Games of a month, oldest first.
 * @param {string} id - Player.
 * @returns {{icon: string, title: string, note: string, time: string, url?: string}[]} Lines: opponent and speed.
 */
export const gameLines = (games, id) => games.slice(-MAX_GAMES).reverse().map(({ white, black, url, end_time: end, time_class: speed }) => {
  const [me, other] = white.username.toLowerCase() === id.toLowerCase() ? [white, black] : [black, white];
  return { icon: me.result === 'win' ? '🏆' : DRAWS.includes(me.result) ? '🤝' : '♟️', title: `${other.username} (${other.rating})`, note: SPEED_NAMES[speed], time: new Date(end * 1000).toISOString(), url: webUrl(url) };
});

/** @type {import('./index.js').Reader} */
export const chess = {
  every: 5,
  async read(id, get, before) {
    const path = `${API}/${id.toLowerCase()}`;
    const player = await get(path);
    const stats = await get(`${path}/stats`);
    const played = SPEEDS.map((speed) => ({ id: speed, ...stats[`chess_${speed}`] })).filter((s) => s.last);
    const total = (result) => played.reduce((n, s) => n + (s.record?.[result] || 0), 0);
    const games = { win: total('win'), draw: total('draw'), loss: total('loss') };
    const same = before?.lines && Object.keys(games).every((key) => before.games?.[key] === games[key]);
    const month = new Date().toISOString().slice(0, 7).replace('-', '/');
    return {
      name: player.name || player.username, picture: webUrl(player.avatar), games, counts: { followers: player.followers },
      ratings: played.sort((a, b) => b.last.date - a.last.date).slice(0, 3).map((s) => ({ id: s.id, value: s.last.rating, best: s.best?.rating })),
      lines: same ? before.lines : gameLines((await get(`${path}/games/${month}`)).games || [], id),
    };
  },
};
