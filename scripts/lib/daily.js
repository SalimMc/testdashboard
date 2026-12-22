/**
 * @file Day by day series of the "Trends" section: lines, size of the code, commits, pull requests, issues and screens. They cover the life of the project, or its last MAX_DAYS days. Pure functions built on the series of trends.js, with days as periods.
 */

import { STATUSES } from './screen-status.js';
import { linesPerPeriod, openPerPeriod, periodGrid, spansPerPeriod } from './trends.js';
import { unix } from './time.js';

/** Longest daily series: older projects show their last year. */
export const MAX_DAYS = 366;

const DAY = 86400;

/** Calendar days in UTC, with the interface of a period (site/js/shared/period.js). */
const DAYS = { start: (t) => Math.floor(t / DAY) * DAY, next: (start) => start + DAY };

/**
 * Sums dated amounts per day.
 * @param {{end: number}[]} days - Grid of days.
 * @param {{t: number, v?: number}[]} items - Dated items; `v` is the amount (1 when missing).
 * @returns {number[]} Total per day.
 */
export function sumPerDay(days, items) {
  const out = new Array(days.length).fill(0);
  if (!days.length) return out;
  const first = days[0].end - DAY;
  for (const { t, v = 1 } of items) {
    const i = Math.floor((t - first) / DAY);
    if (i >= 0 && i < out.length) out[i] += v;
  }
  return out;
}

/**
 * Days from the first event to now, MAX_DAYS at most.
 * @param {number[]} times - Dates of the events, unix seconds.
 * @param {number} now - Unix seconds.
 * @returns {{days: {start: string, end: number}[], cut: boolean}} Grid, and whether older events are left out.
 */
function dayGrid(times, now) {
  const first = times.reduce((a, b) => Math.min(a, b), now);
  const oldest = now - (MAX_DAYS - 1) * DAY;
  return { days: periodGrid(Math.max(first, oldest), now, DAYS, MAX_DAYS), cut: first < oldest };
}

/**
 * Pull requests and issues open at the end of each day. The drafts and the issues nobody is assigned to need the events of
 * GitHub (item-facts.js): they are left out without them.
 * @param {{pulls: object[], issues: object[], facts: object | null}} input - API objects, and ctx.itemFacts().
 * @param {{end: number}[]} days - Grid of days.
 * @returns {{open: number[], openIssues: number[], drafts?: number[], unassigned?: number[]}} One value per day.
 */
function openItems({ pulls, issues, facts }, days) {
  const key = (x) => `${x.repo || ''}#${x.number}`;
  const spansOf = (items, known, field) => {
    const kept = new Set(items.map(key));
    return known.filter((f) => kept.has(key(f))).flatMap((f) => f[field]);
  };
  return {
    open: openPerPeriod(pulls, days), openIssues: openPerPeriod(issues, days),
    ...(facts && { drafts: spansPerPeriod(spansOf(pulls, facts.pulls, 'drafts'), days), unassigned: spansPerPeriod(spansOf(issues, facts.issues, 'unassigned'), days) }),
  };
}

/**
 * Screens in each status at the end of each day.
 * @param {{status: string, from: number, to: number}[][]} screens - Periods of each screen (screen-status.js).
 * @param {{end: number}[]} days - Grid of days.
 * @param {number} now - Unix seconds: the last day is not over.
 * @returns {Record<string, number[]>} Status -> one value per day.
 */
export function screensPerDay(screens, days, now) {
  const periods = screens.flat();
  const at = (status, t) => periods.filter((p) => p.status === status && p.from < t && p.to >= t).length;
  return Object.fromEntries(STATUSES.map((status) => [status, days.map(({ end }) => at(status, Math.min(end, now)))]));
}

/**
 * Builds the daily series.
 * @param {{commits: object[], pulls: object[], issues: object[], facts?: object | null, lines: number | null, isSource: (path: string) => boolean,
 *   screens?: Array[]}} input - Commits without merges (newest first), pull requests, issues, what GitHub says of them, lines of code
 *   today (null: no size) and which files they count, and periods of each screen when the project has some.
 * @param {number} now - Unix seconds.
 * @returns {object} { days: [YYYY-MM-DD], cut, add, del, commits, opened, merged, open, openIssues, drafts?, unassigned?, size?, screens? }: one value per
 *   day, per status for `screens`; `cut`: the project is older than the series.
 */
export function dailySeries({ commits, pulls, issues, facts = null, lines, isSource, screens = [] }, now) {
  const times = [...commits.map((c) => c.time), ...[...pulls, ...issues].map((p) => unix(p.created_at))];
  const { days, cut } = dayGrid(times, now);
  const dated = (list, field) => list.filter((p) => p[field]).map((p) => ({ t: unix(p[field]) }));
  return {
    days: days.map((d) => d.start), cut,
    add: sumPerDay(days, commits.map((c) => ({ t: c.time, v: c.add }))),
    del: sumPerDay(days, commits.map((c) => ({ t: c.time, v: c.del }))),
    ...(lines != null && { size: linesPerPeriod(commits, days, lines, isSource) }),
    commits: sumPerDay(days, commits.map((c) => ({ t: c.time }))),
    opened: sumPerDay(days, dated(pulls, 'created_at')),
    merged: sumPerDay(days, dated(pulls, 'merged_at')),
    ...openItems({ pulls, issues, facts }, days),
    ...(screens.length && { screens: screensPerDay(screens, days, now) }),
  };
}
