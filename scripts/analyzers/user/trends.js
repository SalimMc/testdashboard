/**
 * @file Profile part of the "Trends" section (scripts/analyzers/trends.js): today's snapshot and the series
 * rebuilt from the creation dates of the repositories.
 */

import { repoTotals } from './profile.js';
import { cumulativePerPeriod, periodGrid } from '../../lib/trends.js';
import { unix } from '../../lib/time.js';

/** Snapshot metrics, in display order; `series` names the rebuilt series that already charts the metric. */
export const METRICS = [
  { key: 'followers', label: 'Followers' }, { key: 'following', label: 'Following' },
  { key: 'publicRepos', label: 'Public repositories', series: 'repositories' }, { key: 'stars', label: 'Stars received' },
  { key: 'forks', label: 'Forks received' },
];

/**
 * Today's values of the snapshot metrics.
 * @param {object} ctx - User context.
 * @returns {Promise<Record<string, number>>} Metric key -> value.
 */
export async function snapshot(ctx) {
  const { stars, forks } = repoTotals(await ctx.repos());
  return { followers: ctx.user.followers, following: ctx.user.following, publicRepos: ctx.user.public_repos, stars, forks };
}

/**
 * Series per period rebuilt from the repositories, from the creation of the account to now.
 * @param {object} ctx - User context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<{weeks: string[], series: object[]}>} First day of each period and series (see trends.js).
 */
export async function series(ctx, now) {
  const repos = await ctx.repos();
  const periods = periodGrid(unix(ctx.user.created_at), now, ctx.period);
  const created = (list) => cumulativePerPeriod(list.map((r) => unix(r.created)), periods);
  return {
    weeks: periods.map((p) => p.start),
    series: [{ id: 'repositories', title: 'Repositories', note: 'by creation date, among the analyzed repositories', stacked: true, lines: [
      { label: 'Own', data: created(repos.filter((r) => !r.fork)) },
      { label: 'Forks', data: created(repos.filter((r) => r.fork)) },
    ] }],
  };
}
