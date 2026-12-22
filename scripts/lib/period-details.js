/**
 * @file What happened in each week (or month): the pages of the "Activity" section that one can go back through.
 * Pure functions on already-loaded commits, pull requests, issues and screens.
 */

import { compactIssue, compactPull, isSolved } from './items.js';
import { unix } from './time.js';
import { periodGrid } from './trends.js';

/** Most recent merged pull requests and solved issues listed one by one; older periods only have their numbers. */
export const MAX_LISTED = 1500;

const TOP_PEOPLE = 50;

/**
 * Adds an amount to a counter.
 * @param {Map<string, number>} map - Counter.
 * @param {string} key - What is counted.
 * @returns {void}
 */
const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);

/**
 * A counter as sorted pairs.
 * @param {Map<string, number>} map - Counter.
 * @returns {[string, number][]} Pairs, biggest first.
 */
const ranked = (map) => [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

/**
 * Builds the details of every period, from the first event to now.
 * @param {{commits: object[], pulls: object[], issues: object[], screens?: {key: string, feature: string, login: string, created: number, repo?: string}[]}} events -
 *   Commits without merges, pull requests and issues with `login` (and `repo` in a group), and dated screens.
 * @param {number} now - Unix seconds.
 * @param {import('../../site/js/shared/period.js').Period} period - Week or month (ctx.period).
 * @returns {object[]} Oldest first: { start: YYYY-MM-DD, end: unix, commits, add, del, prsOpened, prsMerged, issuesOpened, issuesSolved,
 *   people: [[login, commits]], repos: [[repo, commits]] (groups), merged: [compactPull], solved: [compactIssue], screens: [{key, feature, login, repo?}] }.
 */
export function periodDetails({ commits, pulls, issues, screens = [] }, now, period) {
  const times = [...commits.map((c) => c.time), ...pulls.map((p) => unix(p.created_at)), ...issues.map((i) => unix(i.created_at))];
  const grid = periodGrid(times.reduce((a, b) => Math.min(a, b), now), now, period);
  const rows = new Map(grid.map((g) => [g.end, {
    ...g, commits: 0, add: 0, del: 0, prsOpened: 0, prsMerged: 0, issuesOpened: 0, issuesSolved: 0, people: new Map(), repos: new Map(), merged: [], solved: [], screens: [],
  }]));
  const at = (t) => rows.get(period.next(period.start(t)));
  const when = (t, change) => {
    const row = t == null ? null : at(t);
    if (row) change(row);
  };
  for (const c of commits) {
    when(c.time, (r) => {
      r.commits++;
      r.add += c.add;
      r.del += c.del;
      bump(r.people, c.login);
      if (c.repo) bump(r.repos, c.repo);
    });
  }
  for (const p of pulls) when(unix(p.created_at), (r) => { r.prsOpened++; });
  for (const i of issues) when(unix(i.created_at), (r) => { r.issuesOpened++; });
  const newest = (list, field) => [...list].sort((a, b) => unix(b[field]) - unix(a[field]));
  newest(pulls.filter((p) => p.merged_at), 'merged_at').forEach((p, i) => when(unix(p.merged_at), (r) => {
    r.prsMerged++;
    if (i < MAX_LISTED) r.merged.push(compactPull(p));
  }));
  newest(issues.filter(isSolved), 'closed_at').forEach((issue, i) => when(unix(issue.closed_at), (r) => {
    r.issuesSolved++;
    if (i < MAX_LISTED) r.solved.push(compactIssue(issue));
  }));
  for (const { created, ...screen } of screens) when(created, (r) => { r.screens.push(screen); });
  return [...rows.values()].map((r) => ({ ...r, people: ranked(r.people).slice(0, TOP_PEOPLE), repos: ranked(r.repos) }));
}

/**
 * The numbers of the periods, without their lists and without the empty periods.
 * @param {object[]} periods - Result of periodDetails().
 * @returns {object[]} The others, oldest first.
 */
export const periodNumbers = (periods) => periods.map(({ merged, solved, screens, ...numbers }) => numbers)
  .filter((p) => p.commits || p.prsOpened || p.prsMerged || p.issuesOpened || p.issuesSolved);
