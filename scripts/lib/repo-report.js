/**
 * @file Short report on a repository: whether it still moves, what happened in the last 30 days, and what is waiting.
 * Pure functions.
 */

import { isSolved } from './items.js';
import { unix } from './time.js';

const DAY = 86400;

/** Days compared with the same number of days before them. */
export const REPORT_DAYS = 30;

/** Days without any news after which an open pull request is waiting for somebody. */
const WAITING_DAYS = 7;

/** State of a repository by days since its last commit. */
const STATES = [[14, 'active'], [60, 'slow'], [180, 'quiet'], [Infinity, 'abandoned']];

/**
 * State of a repository.
 * @param {number | null} last - Latest commit, unix seconds.
 * @param {boolean} archived - Whether it is archived on GitHub.
 * @param {number} now - Unix seconds.
 * @returns {'active'|'slow'|'quiet'|'abandoned'|'archived'|'empty'} The state.
 */
export function repoState(last, archived, now) {
  if (archived) return 'archived';
  if (last == null) return 'empty';
  return STATES.find(([days]) => now - last <= days * DAY)[1];
}

/**
 * Writes the report.
 * @param {{commits: object[], pulls: object[], issues: object[], tags: {tag: string, time: number}[], archived: boolean}} work -
 *   Commits (newest first) and API items, with `login`.
 * @param {(login: string) => boolean} hidden - People left out (bots): their commits do not keep a repository alive.
 * @param {number} now - Unix seconds.
 * @returns {object} { state, recent, before (commits of the last 30 days and of the 30 before), isNew (its first commit is in the last 30 days), people: [login], merged, solved,
 *   opened (in the last 30 days), waiting (open pull requests without news), closedIssues, allIssues,
 *   latest: { sha, subject, login, time } | null, tag: { tag, time } | null }.
 */
export function repoReport({ commits, pulls, issues, tags, archived }, hidden, now) {
  const own = commits.filter((c) => !c.merge && !hidden(c.login));
  const since = now - REPORT_DAYS * DAY;
  const recent = own.filter((c) => c.time > since);
  const isRecent = (iso) => iso && unix(iso) > since;
  const solved = issues.filter(isSolved);
  const people = new Map();
  for (const { login } of recent) people.set(login, (people.get(login) || 0) + 1);
  const latest = own[0];
  return {
    state: repoState(latest?.time ?? null, archived, now),
    recent: recent.length, before: own.filter((c) => c.time <= since && c.time > since - REPORT_DAYS * DAY).length, isNew: recent.length > 0 && recent.length === own.length,
    people: [...people].sort((a, b) => b[1] - a[1]).map(([login]) => login).slice(0, 8),
    merged: pulls.filter((p) => isRecent(p.merged_at)).length, solved: solved.filter((i) => isRecent(i.closed_at)).length, opened: issues.filter((i) => isRecent(i.created_at)).length,
    waiting: pulls.filter((p) => p.state === 'open' && now - unix(p.updated_at || p.created_at) > WAITING_DAYS * DAY).length,
    closedIssues: solved.length, allIssues: solved.length + issues.filter((i) => i.state === 'open').length,
    latest: latest ? { sha: latest.sha, subject: latest.subject, login: latest.login, time: latest.time } : null, tag: tags[0] || null,
  };
}
