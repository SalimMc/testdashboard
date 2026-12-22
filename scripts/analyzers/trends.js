/**
 * @file "Trends" section, for repositories, groups and profiles: how the key numbers evolve.
 *
 * Two sources are combined:
 *   - series rebuilt from past events (commits, pull requests, issues, star dates…), complete from the first build;
 *   - daily snapshots of numbers that cannot be rebuilt (followers, watchers…), stored between builds on the
 *     `data` branch of the dashboard repository (scripts/lib/snapshots.js). They start with the first build.
 *
 * Output:
 *   { day: "YYYY-MM-DD" (today's snapshot),
 *     metrics: [{ key, label, series? }] (snapshot metrics, display order; `series`: id of the rebuilt series
 *       that already charts it, so the site draws no snapshot chart for it while that series exists),
 *     snapshots: [{ day, <key>: number, … }] (previous snapshots + today's, sorted by day),
 *     weeks: ["YYYY-MM-DD", …] (first day of each period, shared by every series),
 *     series: [{ id, title, note, stacked: boolean, lines: [{ label, data: number[] }] }],
 *     daily: { days: ["YYYY-MM-DD"], cut, add, del, size, commits, opened, merged, open, openIssues, drafts?, unassigned?, screens? }
 *       (repositories and groups: one number per day, see scripts/lib/daily.js),
 *     heatmap: number[7][24] (repositories and groups: commits per weekday × hour, Monday first),
 *     views: { "owner/name" | "mine" | "owner/name|mine": the same for a part of the work (site/js/shared/views.js) } (repositories and
 *       groups); what only makes sense for a whole project is left out of "mine" }
 * The build writes `snapshots` back to history.json (scripts/build.js).
 */

import * as repo from './repo/trends.js';
import * as user from './user/trends.js';
import { buildViews } from '../lib/scopes.js';
import { mergeSnapshot } from '../lib/snapshots.js';
import { isoDay } from '../lib/time.js';

/**
 * Trends of a context.
 * @param {object} ctx - Context, or one of its scopes; `ctx.history` holds the previous snapshots (may be absent).
 * @param {object} kind - Module of its kind.
 * @param {number} now - Unix seconds.
 * @returns {Promise<object>} What is described above, without the views.
 */
async function trendsOf(ctx, kind, now) {
  const day = isoDay(now);
  const [values, rebuilt, details] = await Promise.all([kind.snapshot(ctx), kind.series(ctx, now), kind.details?.(ctx, now)]);
  return {
    day,
    metrics: kind.METRICS.filter((m) => m.key in values),
    snapshots: mergeSnapshot((!ctx.mine && ctx.history) || [], { day, ...values }),
    ...rebuilt,
    ...details,
  };
}

/**
 * Builds the trends section.
 * @param {object} ctx - Repository, group or user context. Groups use the repository part on their merged context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const now = Math.floor(Date.now() / 1000);
  if (ctx.kind === 'user') return trendsOf(ctx, user, now);
  return { ...await trendsOf(ctx, repo, now), views: await buildViews(ctx, (scope) => trendsOf(scope, repo, now)) };
}
