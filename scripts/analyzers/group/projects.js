/**
 * @file "Projects" section of a group: one row per member repository, totals, and commits per period per repository.
 *
 * Output:
 *   { repos: [{ repo, url, description, language, type, label, confidence, stars, forks, commits, contributors,
 *       openPulls, openIssues, lines, add, del, lastCommit: unix | null, report }] (most commits first; `add`, `del`: lines added and
 *       deleted since the beginning, merge commits excluded; `report`: see repoReport() in scripts/lib/repo-report.js),
 *     totals: { repos, commits, contributors, openPulls, openIssues, stars, add, del },
 *     skipped: [{ repo, reason }] (members that could not be analyzed),
 *     weeks: [YYYY-MM-DD], perRepo: [{ repo, commits, merged, added, deleted }] (one number per period, same periods for all:
 *       commits, pull requests merged, lines added and deleted) }
 */

import { periodValues } from '../../lib/period-values.js';
import { repoReport } from '../../lib/repo-report.js';
import { sourceLines } from '../../lib/sources.js';
import { periodSeries } from '../../lib/time.js';

/**
 * Summary of one member.
 * @param {object} ctx - Group context (for hidden()).
 * @param {{repo: string, ctx: object, detection: object}} part - Member.
 * @returns {Promise<object>} Row of `repos` (see Output), plus `logins` (Set) for the totals.
 */
export async function memberSummary(ctx, part) {
  const [commits, pulls, issues] = await Promise.all([part.ctx.commits(), part.ctx.pulls(), part.ctx.issues()]);
  const info = part.ctx.repoInfo;
  const own = commits.filter((c) => !c.merge);
  const logins = new Set(commits.map((c) => c.login).filter((l) => !ctx.hidden(l)));
  return {
    repo: part.repo, url: info.html_url, description: info.description || null, language: info.language || null,
    type: part.detection.type, label: part.detection.label, confidence: part.detection.confidence,
    stars: info.stargazers_count || 0, forks: info.forks_count || 0, commits: commits.length, contributors: logins.size,
    openPulls: pulls.filter((p) => p.state === 'open').length, openIssues: issues.filter((i) => i.state === 'open').length,
    lines: [...sourceLines(part.ctx).values()].reduce((a, b) => a + b, 0),
    add: own.reduce((n, c) => n + c.add, 0), del: own.reduce((n, c) => n + c.del, 0), lastCommit: commits[0]?.time ?? null, logins,
    report: repoReport({ commits, pulls, issues, tags: part.ctx.tags(), archived: Boolean(info.archived) }, ctx.hidden, Math.floor(Date.now() / 1000)),
  };
}

/**
 * Builds the projects section.
 * @param {object} ctx - Group context (scripts/lib/group-context.js).
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const rows = [];
  for (const part of ctx.parts) rows.push(await memberSummary(ctx, part));
  const all = await ctx.commits();
  const range = all.length ? { from: all[all.length - 1].time, to: all[0].time } : {};
  const perRepo = await Promise.all(ctx.parts.map(async (p) => ({
    repo: p.repo, ...periodValues({ commits: await p.ctx.commits(), pulls: await p.ctx.pulls() }, range, ctx.period),
  })));
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0);
  return {
    repos: rows.sort((a, b) => b.commits - a.commits).map(({ logins, ...row }) => row),
    totals: {
      repos: rows.length, commits: sum('commits'), contributors: new Set(rows.flatMap((r) => [...r.logins])).size,
      openPulls: sum('openPulls'), openIssues: sum('openIssues'), stars: sum('stars'), add: sum('add'), del: sum('del'),
    },
    skipped: ctx.skipped || [],
    weeks: periodSeries([], range, ctx.period).map((p) => p.start),
    perRepo,
  };
}
