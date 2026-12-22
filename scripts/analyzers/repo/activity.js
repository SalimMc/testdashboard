/**
 * @file "Activity" section: rhythm of the project.
 *
 * Output:
 *   { weeks: [YYYY-MM-DD], commits: [number], added: [number], deleted: [number] (per period, oldest first),
 *     heatmap: number[7][24] (commits per weekday × hour in settings.timezone, Monday first),
 *     busiestDay: { day: YYYY-MM-DD, commits } | null, activeDays: number, since: unix | null (first commit),
 *     recent: [{ sha, subject, login, time, repo? }] (15 latest commits; `repo` in group dashboards),
 *     periods: [PeriodDetails] (every week or month, oldest first: see scripts/lib/period-details.js),
 *     hasScreens: boolean (the project has UI screens, listed in the periods),
 *     views: { "owner/name" | "mine" | "owner/name|mine": the same without hasScreens (site/js/shared/views.js), where `periods` only holds
 *       those with something in them, without their lists: the page filters the lists of the whole section } }
 * Commits are dated when they were written (author date). Merge commits are left out.
 */

import { assigneesOf } from '../../lib/items.js';
import { periodDetails, periodNumbers } from '../../lib/period-details.js';
import { buildViews } from '../../lib/scopes.js';
import { isoDay, periodSeries, zonedClock } from '../../lib/time.js';
import { datedScreens } from './screens.js';

/**
 * Counts commits per weekday and hour.
 * @param {number[]} times - Unix seconds.
 * @param {string} timeZone - IANA time zone.
 * @returns {number[][]} 7 rows (Monday first) of 24 hours.
 */
export function weekdayHourMatrix(times, timeZone) {
  const clock = zonedClock(timeZone);
  const grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const t of times) {
    const { weekday, hour } = clock(t);
    grid[weekday][hour]++;
  }
  return grid;
}

/**
 * Activity of a context.
 * @param {object} ctx - Repository or group context, or one of its scopes.
 * @param {object[]} screens - Dated screens.
 * @returns {Promise<object>} What is described above, from `weeks` to `periods`.
 */
async function activityOf(ctx, screens) {
  const commits = (await ctx.commits()).filter((c) => !c.merge && !ctx.hidden(c.login));
  const [pulls, issues] = await Promise.all([ctx.pulls(), ctx.issues()]);
  const visible = issues.map((i) => ({ ...i, assignees: assigneesOf(i, ctx.hidden).map((login) => ({ login })) })); // the page filters the lists by person
  const now = Math.floor(Date.now() / 1000);
  const since = commits.at(-1)?.time ?? null;
  const range = commits.length ? { from: since, to: Math.max(now, commits[0].time) } : {};
  const series = (pick) => periodSeries(commits.map((c) => ({ t: c.time, v: pick(c) })), range, ctx.period);
  const perCommit = series(() => 1);

  const perDay = new Map();
  for (const c of commits) perDay.set(isoDay(c.time), (perDay.get(isoDay(c.time)) || 0) + 1);
  const busiest = [...perDay].sort((a, b) => b[1] - a[1])[0];

  return {
    weeks: perCommit.map((p) => p.start),
    commits: perCommit.map((p) => p.v),
    added: series((c) => c.add).map((p) => p.v),
    deleted: series((c) => c.del).map((p) => p.v),
    heatmap: weekdayHourMatrix(commits.map((c) => c.time), ctx.settings.timezone),
    busiestDay: busiest ? { day: busiest[0], commits: busiest[1] } : null,
    activeDays: perDay.size, since,
    recent: commits.slice(0, 15).map((c) => ({ sha: c.sha, subject: c.subject, login: c.login, time: c.time, repo: c.repo })),
    periods: periodDetails({ commits, pulls: pulls.filter((p) => !ctx.hidden(p.login)), issues: visible, screens }, now, ctx.period),
  };
}

/**
 * Builds the activity section.
 * @param {object} ctx - Repository or group context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const screens = await datedScreens(ctx);
  const views = await buildViews(ctx, async (scope) => {
    const { periods, ...view } = await activityOf(scope, []);
    return { ...view, periods: periodNumbers(periods) };
  });
  return { ...await activityOf(ctx, screens), hasScreens: screens.length > 0, views };
}
