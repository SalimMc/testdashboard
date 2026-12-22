/**
 * @file "Contributors" section: what each person did, and the commits per period of the most active people.
 *
 * Output:
 *   { people: [{ login, name, avatar, url, commits, merges, add, del, first: unix, last: unix, prsOpened, prsMerged, prsOpen,
 *                issuesOpened, issuesSolved }] (most commits first; `issuesSolved`: assigned to them and completed),
 *     weekly: { weeks: [YYYY-MM-DD], series: [{ login, commits, merged, added, deleted }] } (top 8 people, one number per
 *       period: commits, pull requests merged, lines) }
 * Merge commits are only counted in `merges`: they carry no work of their own.
 */

import { isSolved } from '../../lib/items.js';
import { periodValues } from '../../lib/period-values.js';
import { periodSeries } from '../../lib/time.js';

const TOP = 8;

/**
 * Sums commits, lines, pull requests and issues per person.
 * @param {object[]} commits - Commits with `login` (context.commits()).
 * @param {object[]} pulls - Pull requests with `login`.
 * @param {object[]} issues - Issues with `login`.
 * @returns {Map<string, object>} login -> totals.
 */
export function totalsByPerson(commits, pulls, issues) {
  const rows = new Map();
  const row = (login) => rows.get(login) || rows.set(login, {
    login, commits: 0, merges: 0, add: 0, del: 0, first: null, last: null, prsOpened: 0, prsMerged: 0, prsOpen: 0, issuesOpened: 0, issuesSolved: 0,
  }).get(login);
  for (const c of commits) {
    const r = row(c.login);
    if (c.merge) {
      r.merges++;
      continue;
    }
    r.commits++;
    r.add += c.add;
    r.del += c.del;
    r.first = r.first == null ? c.time : Math.min(r.first, c.time);
    r.last = r.last == null ? c.time : Math.max(r.last, c.time);
  }
  for (const p of pulls) {
    if (!p.login) continue;
    row(p.login).prsOpened++;
    if (p.merged_at) row(p.login).prsMerged++;
    if (p.state === 'open') row(p.login).prsOpen++;
  }
  for (const i of issues) {
    if (i.login) row(i.login).issuesOpened++;
    if (isSolved(i)) for (const a of i.assignees || []) row(a.login).issuesSolved++;
  }
  return rows;
}

/**
 * Builds the contributors section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const [commits, pulls, issues] = await Promise.all([ctx.commits(), ctx.pulls(), ctx.issues()]);
  const people = [...totalsByPerson(commits, pulls, issues).values()]
    .filter((r) => !ctx.hidden(r.login))
    .map((r) => ({ ...r, name: ctx.people[r.login]?.name || r.login, avatar: ctx.people[r.login]?.avatar || null, url: ctx.people[r.login]?.url || null }))
    .sort((a, b) => b.commits - a.commits || b.prsMerged - a.prsMerged || a.login.localeCompare(b.login));

  const own = commits.filter((c) => !c.merge);
  const range = own.length ? { from: own[own.length - 1].time, to: own[0].time } : {};
  const top = people.slice(0, TOP).filter((p) => p.commits > 0);
  const by = (login) => (x) => x.login === login;
  const series = top.map(({ login }) => ({ login, ...periodValues({ commits: own.filter(by(login)), pulls: pulls.filter(by(login)) }, range, ctx.period) }));
  const weeks = periodSeries([], range, ctx.period).map((p) => p.start);
  return { people, weekly: { weeks, series } };
}
