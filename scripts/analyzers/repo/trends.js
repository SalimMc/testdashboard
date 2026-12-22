/**
 * @file Repository part of the "Trends" section (scripts/analyzers/trends.js): today's snapshot and the series
 * rebuilt from the commits, pull requests, issues, screens and star dates, per period and per day.
 */

import { weekdayHourMatrix } from './activity.js';
import { screenPeriods } from './screens.js';
import { dailySeries } from '../../lib/daily.js';
import { isSourcePath, sourceLines } from '../../lib/sources.js';
import { cumulativePerPeriod, distinctPerPeriod, linesPerPeriod, periodGrid } from '../../lib/trends.js';
import { unix } from '../../lib/time.js';
import { isTestPath } from '../../../site/js/shared/languages.js';

/** Star dates are read only below this many stars (one API call per 100). */
export const MAX_STAR_DATES = 1000;

/** Snapshot metrics, in display order; `series` names the rebuilt series that already charts the metric (`open`: the one per day). */
export const METRICS = [
  { key: 'stars', label: 'Stars', series: 'stars' }, { key: 'forks', label: 'Forks' }, { key: 'watchers', label: 'Watchers' },
  { key: 'openPulls', label: 'Open pull requests', series: 'open' }, { key: 'openIssues', label: 'Open issues', series: 'open' },
  { key: 'contributors', label: 'Contributors', series: 'contributors' }, { key: 'lines', label: 'Lines of code', series: 'code' },
  { key: 'testLines', label: 'Lines of tests', series: 'code' }, { key: 'files', label: 'Source files' },
];

/**
 * Contributors to count: commit authors that are not hidden (bots when settings.hideBots).
 * @param {object} ctx - Repository context.
 * @param {object[]} commits - Commits with `login`.
 * @returns {{t: number, key: string}[]} One event per commit.
 */
const authorEvents = (ctx, commits) => commits.filter((c) => !ctx.hidden(c.login)).map((c) => ({ t: c.time, key: c.login }));

/** Production source files. */
const isCode = (p) => isSourcePath(p) && !isTestPath(p);

/** Test source files. */
const isTest = (p) => isSourcePath(p) && isTestPath(p);

/**
 * Today's lines of production code and of tests.
 * @param {object} ctx - Repository context.
 * @returns {{code: number, tests: number}} Line totals.
 */
function lineTotals(ctx) {
  let code = 0;
  let tests = 0;
  for (const [p, n] of sourceLines(ctx.base || ctx)) if (isTest(p)) tests += n; else code += n;
  return { code, tests };
}

/**
 * Today's values of the snapshot metrics.
 * @param {object} ctx - Repository context.
 * @returns {Promise<Record<string, number>>} Metric key -> value.
 */
export async function snapshot(ctx) {
  const [commits, pulls, issues] = await Promise.all([ctx.commits(), ctx.pulls(), ctx.issues()]);
  const open = { openPulls: pulls.filter((p) => p.state === 'open' && !ctx.hidden(p.login)).length, openIssues: issues.filter((i) => i.state === 'open').length };
  if (ctx.mine) return open; // the others are about the whole project
  const { code, tests } = lineTotals(ctx);
  const info = ctx.repoInfo;
  return {
    stars: info.stargazers_count, forks: info.forks_count, watchers: info.subscribers_count ?? 0, ...open,
    contributors: new Set(authorEvents(ctx, commits).map((e) => e.key)).size, lines: code, testLines: tests, files: sourceLines(ctx.base || ctx).size,
  };
}

/**
 * Dates at which the repository was starred, when there are few enough stars to read them all (repositories only).
 * @param {object} ctx - Repository context.
 * @returns {Promise<number[] | null>} Unix seconds, or null when unavailable.
 */
async function starDates(ctx) {
  const count = ctx.repoInfo.stargazers_count;
  if (ctx.kind !== 'repo' || ctx.base || !count || count > MAX_STAR_DATES) return null; // groups: stars come from the snapshots
  const stars = await ctx.gh.rest(`/repos/${ctx.repo}/stargazers?per_page=100`,
    { all: true, maxItems: MAX_STAR_DATES, accept: 'application/vnd.github.star+json' }).catch(() => null); // some repositories refuse it (403)
  return stars && stars.map((s) => unix(s.starred_at)).filter(Boolean);
}

/**
 * Series per period rebuilt from past events, from the first commit (or the creation of the repository) to now.
 * @param {object} ctx - Repository context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<{weeks: string[], series: object[]}>} First day of each period and series (see trends.js).
 */
export async function series(ctx, now) {
  if (ctx.mine) return { weeks: [], series: [] }; // these measure a whole project
  const [commits, stars] = await Promise.all([ctx.commits(), starDates(ctx)]);
  const first = commits.length ? commits[commits.length - 1].time : unix(ctx.repoInfo.created_at);
  const periods = periodGrid(Math.min(first, unix(ctx.repoInfo.created_at)), now, ctx.period);
  const { code, tests } = lineTotals(ctx);
  const out = [
    { id: 'code', title: 'Lines of code', note: 'rebuilt from the commits', stacked: true, lines: [
      { label: 'Production', data: linesPerPeriod(commits, periods, code, isCode) },
      { label: 'Tests', data: linesPerPeriod(commits, periods, tests, isTest) },
    ] },
    { id: 'contributors', title: 'Contributors', note: 'people who had committed so far', stacked: false, lines: [
      { label: 'Contributors', data: distinctPerPeriod(authorEvents(ctx, commits), periods) },
    ] },
  ];
  if (stars) out.push({ id: 'stars', title: 'Stars', note: 'from the star dates', stacked: false, lines: [{ label: 'Stars', data: cumulativePerPeriod(stars, periods) }] });
  return { weeks: periods.map((p) => p.start), series: out };
}

/**
 * Daily series and rhythm of the team.
 * @param {object} ctx - Repository context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<{daily: object, heatmap: number[][]}>} Daily series (scripts/lib/daily.js) and commits per weekday × hour.
 */
export async function details(ctx, now) {
  const commits = (await ctx.commits()).filter((c) => !c.merge && !ctx.hidden(c.login));
  const [pulls, issues, facts, screens] = await Promise.all([ctx.pulls(), ctx.issues(), ctx.itemFacts?.() ?? null, ctx.mine ? [] : screenPeriods(ctx.base || ctx, now)]);
  const lines = ctx.mine ? null : [...sourceLines(ctx.base || ctx).values()].reduce((a, b) => a + b, 0);
  return {
    daily: dailySeries({ commits, pulls: pulls.filter((p) => !ctx.hidden(p.login)), issues, facts, lines, isSource: isSourcePath, screens }, now),
    heatmap: weekdayHourMatrix(commits.map((c) => c.time), ctx.settings.timezone),
  };
}
