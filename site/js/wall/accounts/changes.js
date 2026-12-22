/**
 * @file What changed between two readings of an account, as announcements (news.js). Pure function. Losses of followers, members or
 * reputation are shown by the scene, never announced.
 */

import { fmtNum, fmtSigned } from '../../core/format.js';
import { count, t } from '../../core/i18n.js';
import { SPEEDS } from './texts.js';

/** Biggest server whose new members are announced: they come all the time on the others. */
const SMALL_SERVER = 1000;

/**
 * Announcement of the games played.
 * @param {import('./index.js').Facts} before - Facts of the previous reading.
 * @param {import('./index.js').Facts} now - Facts just read.
 * @returns {object | null} Announcement, or null without a new game.
 */
function gamesNews(before, now) {
  if (!before.games || !now.games) return null;
  const more = Object.fromEntries(['win', 'draw', 'loss'].map((key) => [key, Math.max(0, now.games[key] - before.games[key]) || 0]));
  const played = more.win + more.draw + more.loss;
  if (!played) return null;
  const moved = now.ratings.map((r) => ({ ...r, by: r.value - (before.ratings.find((b) => b.id === r.id)?.value ?? r.value) })).filter((r) => r.by);
  const rating = moved.map((r) => `${t(SPEEDS[r.id])} ${fmtNum(r.value)} (${fmtSigned(r.by)})`).join(' · ');
  if (played > 1) return { icon: '♟️', label: count(played, 'new game'), title: [t('{win} won · {draw} drawn · {loss} lost', more), rating].filter(Boolean).join(' · '), symbols: more.win > more.loss ? ['🏆', '✨'] : undefined };
  const [icon, label, symbols] = more.win ? ['🏆', t('Game won'), ['🏆', '🎉', '✨']] : more.draw ? ['🤝', t('Game drawn')] : ['♟️', t('Game lost')];
  return { icon, label, title: rating || now.lines[0]?.title || now.name, symbols };
}

/**
 * Announcements of what changed.
 * @param {import('./index.js').Facts | undefined} before - Facts of the previous reading; nothing is new on the first one.
 * @param {import('./index.js').Facts} now - Facts just read.
 * @returns {{icon: string, label: string, title: string, symbols?: string[]}[]} Announcements.
 */
export function changesOf(before, now) {
  if (!before) return [];
  const more = (key) => Math.max(0, now.counts[key] - before.counts[key]) || 0;
  const news = [gamesNews(before, now)];
  if (more('followers')) {
    const names = before.fans && now.fans ? now.fans.filter((login) => !before.fans.includes(login)) : [];
    news.push({ icon: '💜', label: count(more('followers'), 'new follower'), title: names.join(', ') || now.name, symbols: ['💜', '✨'] });
  }
  if (more('reputation')) news.push({ icon: '📈', label: t('Reputation gained'), title: `+${fmtNum(more('reputation'))}`, symbols: ['📈', '✨'] });
  if (more('badges')) news.push({ icon: '🏅', label: count(more('badges'), 'new badge'), title: now.name, symbols: ['🏅', '✨'] });
  if (more('members') && now.counts.members <= SMALL_SERVER) news.push({ icon: '👋', label: count(more('members'), 'new member'), title: now.name, symbols: ['👋', '✨'] });
  const [line] = now.lines;
  if (line?.id && line.id !== before.lines[0]?.id) news.push({ icon: line.icon, label: t('New activity'), title: line.title });
  return news.filter(Boolean);
}
