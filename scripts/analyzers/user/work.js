/**
 * @file "Work" section of the dashboard of a person: what they did in the repositories of the group.
 *
 * Output:
 *   { commits, merges, add, del, first: unix | null, last: unix | null, prsOpened, prsMerged, prsOpen, issuesOpened, issuesSolved
 *       (see ../repo/contributors.js), allCommits (of everybody), medianHoursToMerge: number | null, activeDays, longestStreak,
 *     days: [[YYYY-MM-DD, commits]] (every day from the first commit to today),
 *     repos: [{ repo, description, commits, allCommits, add, del, prsMerged, issuesSolved, last }] (those they worked on, most commits first),
 *     languages: [{ language, lines }] (lines they added in source files, most first),
 *     weeks: [YYYY-MM-DD], perRepo: [{ repo, commits, merged, added, deleted }] (one number per period, until today),
 *     heatmap: number[7][24] (commits per weekday × hour, Monday first),
 *     recent: [{ sha, subject, time, repo }] (15 latest commits),
 *     pulls: [{ n, title, created, merged?, repo, state }] (15 latest pull requests) }
 * Merge commits are only counted in `merges`.
 */

import { languageOf } from '../../../site/js/shared/languages.js';
import { compactPull } from '../../lib/items.js';
import { periodValues } from '../../lib/period-values.js';
import { isSourcePath } from '../../lib/sources.js';
import { isoDay, periodSeries, unix } from '../../lib/time.js';
import { weekdayHourMatrix } from '../repo/activity.js';
import { totalsByPerson } from '../repo/contributors.js';
import { medianHoursToMerge } from '../repo/pull-requests.js';
import { daysBetween, streaks } from './contributions.js';

const LISTED = 15;

/**
 * Lines added per language.
 * @param {object[]} commits - Commits with their files; paths start with the repository.
 * @returns {{language: string, lines: number}[]} Languages, most lines first.
 */
export function languagesWritten(commits) {
  const lines = new Map();
  for (const { files } of commits) {
    for (const f of files) if (f.add && isSourcePath(f.path)) lines.set(languageOf(f.path), (lines.get(languageOf(f.path)) || 0) + f.add);
  }
  return [...lines].map(([language, n]) => ({ language, lines: n })).sort((a, b) => b.lines - a.lines);
}

/**
 * Builds the section.
 * @param {object} ctx - User context with `group`, the context of the repositories.
 * @param {null} _detection - Unused.
 * @param {number} [now] - Unix seconds.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, _detection, now = Math.floor(Date.now() / 1000)) {
  const { group, login } = ctx;
  const [all, allPulls, issues] = await Promise.all([group.commits(), group.pulls(), group.issues()]);
  const isTheirs = (x) => x.login?.toLowerCase() === login.toLowerCase();
  const totals = (commits, pulls, list) => [...totalsByPerson(commits, pulls, list).values()].find(isTheirs)
    || { ...totalsByPerson([{ login, merge: true }], [], []).get(login), merges: 0 };
  const own = all.filter((c) => isTheirs(c) && !c.merge);
  const pulls = allPulls.filter(isTheirs);
  const within = (list, repo) => list.filter((x) => x.repo === repo);
  const countOwn = (list) => list.filter((c) => !c.merge).length;

  const repos = group.parts.map(({ repo, ctx: member }) => {
    const { commits, add, del, prsOpened, prsMerged, issuesSolved, last } = totals(within(all, repo), within(allPulls, repo), within(issues, repo));
    return { repo, description: member.repoInfo.description, commits, allCommits: countOwn(within(all, repo)), add, del, prsOpened, prsMerged, issuesSolved, last };
  }).filter((r) => r.commits || r.prsOpened || r.issuesSolved).sort((a, b) => b.commits - a.commits);

  const dates = [...own.map((c) => c.time), ...pulls.filter((p) => p.merged_at).map((p) => unix(p.merged_at))];
  const range = dates.length ? { from: dates.reduce((a, b) => Math.min(a, b)), to: now } : {};
  const perDay = new Map();
  for (const c of own) perDay.set(isoDay(c.time), (perDay.get(isoDay(c.time)) || 0) + 1);
  const days = daysBetween(own.length ? new Map([...perDay, [isoDay(now), perDay.get(isoDay(now)) || 0]]) : perDay);
  const { login: _, ...numbers } = totals(all, allPulls, issues);
  return {
    ...numbers, allCommits: countOwn(all), medianHoursToMerge: medianHoursToMerge(pulls),
    activeDays: perDay.size, longestStreak: streaks(days).longest, days,
    repos, languages: languagesWritten(own),
    weeks: periodSeries([], range, group.period).map((p) => p.start),
    perRepo: repos.map(({ repo }) => ({ repo, ...periodValues({ commits: within(own, repo), pulls: within(pulls, repo) }, range, group.period) })),
    heatmap: weekdayHourMatrix(own.map((c) => c.time), ctx.settings.timezone),
    recent: own.slice(0, LISTED).map((c) => ({ sha: c.sha, subject: c.subject, time: c.time, repo: c.repo })),
    pulls: pulls.slice(0, LISTED).map((p) => ({ ...compactPull(p), login: undefined, state: p.state })),
  };
}
