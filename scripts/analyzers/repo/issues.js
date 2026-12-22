/**
 * @file "Issues" section. The page counts everything itself, because the visitor can filter it.
 *
 * Output:
 *   { since: unix (start of the current period),
 *     all: every issue, packed (site/js/shared/item-rows.js; `people` are the assignees),
 *     open: [{ n, title, login, assignees: [login], labels: [{ name, color }], created, repo? }] (newest first, 500 max),
 *     solved: [compactIssue] (since `since`, see scripts/lib/items.js) }
 * Bots are left out of the assignees.
 */

import { assigneesOf, compactIssue, isSolved } from '../../lib/items.js';
import { unix } from '../../lib/time.js';
import { packItems } from '../../../site/js/shared/item-rows.js';

const LISTED = 500;

/**
 * Builds the issues section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const issues = await ctx.issues();
  const since = ctx.period.start(Math.floor(Date.now() / 1000));
  const assignees = (i) => assigneesOf(i, ctx.hidden);
  const stateOf = (i) => (i.state === 'open' ? 'open' : i.state_reason === 'not_planned' ? 'not_planned' : 'completed');
  return {
    since,
    all: packItems(issues.map((i) => ({
      login: i.login, repo: i.repo, state: stateOf(i), created: unix(i.created_at), closed: unix(i.closed_at), people: assignees(i), labels: (i.labels || []).map((l) => l.name),
    }))),
    open: issues.filter((i) => i.state === 'open').slice(0, LISTED).map((i) => ({
      n: i.number, title: i.title, login: i.login, created: i.created_at, repo: i.repo, assignees: assignees(i), labels: (i.labels || []).map((l) => ({ name: l.name, color: l.color })),
    })),
    solved: issues.filter((i) => isSolved(i) && unix(i.closed_at) >= since).map((i) => ({ ...compactIssue(i), people: assignees(i) })),
  };
}
