/**
 * @file The numbers behind the "Activity per week" cards (site/js/core/metric-chart.js): commits, pull requests merged and
 * lines, per period.
 */

import { periodSeries, unix } from './time.js';

/**
 * Counts per period, over a range shared by every series of a chart.
 * @param {{commits: object[], pulls: object[]}} work - Commits counted (lines leave the merge commits out) and API pull requests.
 * @param {{from?: number, to?: number}} range - Bounds, unix seconds.
 * @param {import('../../site/js/shared/period.js').Period} period - Week or month (ctx.period).
 * @returns {{commits: number[], merged: number[], added: number[], deleted: number[]}} One number per period.
 */
export function periodValues({ commits, pulls }, range, period) {
  const values = (items) => periodSeries(items, range, period).map((p) => p.v);
  const own = commits.filter((c) => !c.merge);
  return {
    commits: values(commits.map((c) => ({ t: c.time }))),
    merged: values(pulls.filter((p) => p.merged_at).map((p) => ({ t: unix(p.merged_at) }))),
    added: values(own.map((c) => ({ t: c.time, v: c.add }))), deleted: values(own.map((c) => ({ t: c.time, v: c.del }))),
  };
}
