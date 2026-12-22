/**
 * @file Series per week or month rebuilt from past events, so that trend charts are complete from the very first build.
 *
 * All functions are pure and work on a list of periods built by periodGrid(): each value is measured at the
 * end of its period. Inputs are already-loaded commits, pull requests, issues or dates.
 */

import { DEFAULT_PERIOD } from '../../site/js/shared/period.js';
import { isoDay, unix } from './time.js';

/** Longest series returned (five years of weeks). */
export const MAX_PERIODS = 260;

/**
 * Periods from the one containing `from` to the one containing `to`, at most MAX_PERIODS (the most recent ones).
 * @param {number} from - Unix seconds of the first event.
 * @param {number} to - Unix seconds of the last measure (usually now).
 * @param {import('../../site/js/shared/period.js').Period} [period] - Week or month (ctx.period).
 * @param {number} [max] - Longest grid returned.
 * @returns {{start: string, end: number}[]} First day as YYYY-MM-DD and end (unix seconds) of each period, oldest first.
 */
export function periodGrid(from, to, period = DEFAULT_PERIOD, max = MAX_PERIODS) {
  const out = [];
  for (let p = period.start(from); p <= period.start(to); p = period.next(p)) out.push({ start: isoDay(p), end: period.next(p) });
  return out.slice(-max);
}

/**
 * Number of items open at the end of each period (pull requests, issues).
 * @param {{created_at: string, closed_at?: string | null}[]} items - API objects.
 * @param {{end: number}[]} periods - Grid from periodGrid().
 * @returns {number[]} Open items per period.
 */
export const openPerPeriod = (items, periods) => spansPerPeriod(items.map((i) => [unix(i.created_at), i.closed_at ? unix(i.closed_at) : null]), periods);

/**
 * Number of spans of time that are not over at the end of each period.
 * @param {[number, number | null][]} spans - Start and end, unix seconds; null when it still goes on.
 * @param {{end: number}[]} periods - Grid from periodGrid().
 * @returns {number[]} Spans per period.
 */
export const spansPerPeriod = (spans, periods) => periods.map(({ end }) => spans.reduce((n, [from, to]) => n + (from < end && (to ?? Infinity) >= end ? 1 : 0), 0));

/**
 * Lines at the end of each period, rebuilt backwards from today's count: lines(w) = today - net changes after w.
 * Working backwards keeps the levels right even when the history is cut by limits.commits.
 * @param {object[]} commits - Commits with `time`, `merge` and `files` ({path, add, del}).
 * @param {{end: number}[]} periods - Grid from periodGrid().
 * @param {number} current - Lines today.
 * @param {(path: string) => boolean} counts - Whether a file is part of this measure.
 * @returns {number[]} Lines per period (never negative).
 */
export function linesPerPeriod(commits, periods, current, counts) {
  const net = new Map();
  for (const c of commits) {
    if (c.merge) continue;
    const delta = c.files.reduce((n, f) => n + (counts(f.path) ? f.add - f.del : 0), 0);
    if (delta) net.set(c.time, (net.get(c.time) || 0) + delta);
  }
  const changes = [...net].sort((a, b) => b[0] - a[0]);
  const out = [];
  let level = current;
  let i = 0;
  for (let w = periods.length - 1; w >= 0; w--) {
    for (; i < changes.length && changes[i][0] >= periods[w].end; i++) level -= changes[i][1];
    out.push(Math.max(0, level));
  }
  return out.reverse();
}

/**
 * Running count of distinct keys seen up to the end of each period (contributors, for example).
 * @param {{t: number, key: string}[]} events - Dated keys.
 * @param {{end: number}[]} periods - Grid from periodGrid().
 * @returns {number[]} Distinct keys per period.
 */
export function distinctPerPeriod(events, periods) {
  const firstSeen = new Map();
  for (const { t, key } of events) if (!firstSeen.has(key) || t < firstSeen.get(key)) firstSeen.set(key, t);
  return cumulativePerPeriod([...firstSeen.values()], periods);
}

/**
 * Running count of dated events up to the end of each period (stars, repositories created…).
 * @param {number[]} times - Unix seconds.
 * @param {{end: number}[]} periods - Grid from periodGrid().
 * @param {number} [offset] - Count before the first event (events older than the data).
 * @returns {number[]} Cumulative count per period.
 */
export function cumulativePerPeriod(times, periods, offset = 0) {
  const sorted = [...times].sort((a, b) => a - b);
  let i = 0;
  return periods.map(({ end }) => {
    while (i < sorted.length && sorted[i] < end) i++;
    return offset + i;
  });
}
