/**
 * @file The big numbers of a Profile page: shown in the banner of the "Profile" section, or on top of "Work" without it.
 */

import { fmtDate } from '../core/dates.js';
import { esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { counter } from '../core/motion.js';
import { fmtHours } from './pull-requests.js';

/**
 * Part of a total.
 * @param {number} n - Count.
 * @param {number} all - Total.
 * @returns {string} For example "42%".
 */
export const share = (n, all) => `${all ? Math.round((n / all) * 100) : 0}%`;

/**
 * A row of big numbers.
 * @param {[string, string | number, string?][]} items - [label, value, note].
 * @returns {string} HTML.
 */
export const figures = (items) => `<dl class="figures">${items.map(([name, value, note]) => `<div><dt>${esc(name)}</dt><dd>${typeof value === 'number' ? counter(value) : esc(value)}</dd>${note ? `<p>${esc(note)}</p>` : ''}</div>`).join('')}</dl>`;

/**
 * Whether the contributions are those of the whole year, as on the GitHub profile.
 * @param {object} [contributions] - Data of the "Contributions" section.
 * @returns {boolean} False without them, or when they come from the public events.
 */
export const isWholeYear = (contributions) => contributions?.source === 'graphql';

/**
 * Numbers of the work of a person. Commits and days are those of the last 12 months everywhere on GitHub when they are
 * known, so that they agree with the calendar of the same page; otherwise, and for the rest, those of the repositories.
 * @param {object} data - Data of the "Work" section.
 * @param {object} [contributions] - Data of the "Contributions" section.
 * @returns {string} HTML.
 */
export const workFigures = (data, contributions) => figures([
  ...(isWholeYear(contributions) ? [[t('Commits'), contributions.kinds.commits, t('over the past year')]] : [[t('Commits'), data.commits, t('{percent} of the commits of the team', { percent: share(data.commits, data.allCommits) })]]),
  [t('Lines changed'), data.add + data.del, `\u200E+${fmtNum(data.add)} −${fmtNum(data.del)}`],
  [t('PRs merged'), data.prsMerged, data.medianHoursToMerge == null ? '' : t('median time: {time}', { time: fmtHours(data.medianHoursToMerge) })],
  [t('Issues solved'), data.issuesSolved, t('{n} opened', { n: fmtNum(data.issuesOpened) })],
  ...(isWholeYear(contributions)
    ? [[t('Active days'), contributions.days.filter(([, n]) => n).length, t('over the past year')], [t('Longest streak'), count(contributions.longestStreak, 'day'), t('over the past year')]]
    : [[t('Active days'), data.activeDays, data.first ? t('since {date}', { date: fmtDate(data.first) }) : ''], [t('Longest streak'), count(data.longestStreak, 'day')]]),
]);
