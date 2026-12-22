/**
 * @file "Pull requests" section. The page counts everything itself, because the visitor can filter it.
 *
 * Output:
 *   { medianHoursToMerge: number | null,
 *     all: every pull request, packed (site/js/shared/item-rows.js; `people` are the reviewers),
 *     open: [{ n, title, login, created, draft, updated, people: [reviewer], repo? }] (newest first, 300 max),
 *     board: { since: unix (start of the current period), staleDays, reviewsKnown,
 *       cards: [{ n, title, login, created, merged?, repo?, column: 'draft'|'review'|'changes'|'approved', updated, checks: 'ok'|'bad'|'pending'|null,
 *         reviewers: [{ login, state }], people: [reviewer] (with those whose review was dismissed), labels: [{ name, color }], add?, del?, files?, effort?: { level, lines, folders, sensitive } }],
 *       reviewed, merged: [{ login, author, reviewers: [login], add, del, repo? }] (since `since`, one per person and pull request) }
 *       (scripts/lib/pull-board.js) }
 */

import { compactPull } from '../../lib/items.js';
import { pullKey, readBoard } from '../../lib/pull-board.js';
import { unix } from '../../lib/time.js';
import { packItems } from '../../../site/js/shared/item-rows.js';
import { medianHours } from '../../../site/js/shared/item-stats.js';

const LISTED = 300;

/**
 * Median time to merge.
 * @param {object[]} pulls - API pull requests.
 * @returns {number | null} Hours, see medianHours().
 */
export const medianHoursToMerge = (pulls) => medianHours(pulls.filter((p) => p.merged_at).map((p) => ({ created: unix(p.created_at), closed: unix(p.merged_at) })));

/**
 * State of a pull request in one word.
 * @param {object} p - API pull request.
 * @returns {'merged'|'closed'|'draft'|'open'} State.
 */
const stateOf = (p) => (p.merged_at ? 'merged' : p.state === 'closed' ? 'closed' : p.draft ? 'draft' : 'open');

/**
 * Builds the pull requests section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const pulls = (await ctx.pulls()).filter((p) => !ctx.hidden(p.login));
  const now = Math.floor(Date.now() / 1000);
  const [{ board, reviewers }, facts] = await Promise.all([readBoard(ctx, now), ctx.itemFacts?.() ?? null]);
  const reviews = new Map((facts?.pulls || []).map((f) => [pullKey(f), f.reviews.map((r) => r.login)])); // of every pull request, when they are known
  const people = (p) => [...new Set([...reviewers.get(pullKey(p)) || [], ...reviews.get(pullKey(p)) || []])].filter((login) => login !== p.login && !ctx.hidden(login));
  return {
    medianHoursToMerge: medianHoursToMerge(pulls),
    all: packItems(pulls.map((p) => ({
      login: p.login, repo: p.repo, state: stateOf(p), created: unix(p.created_at), closed: unix(p.merged_at || p.closed_at), updated: p.state === 'open' ? unix(p.updated_at) : null, people: people(p), labels: [],
    }))),
    open: pulls.filter((p) => p.state === 'open').slice(0, LISTED).map((p) => ({ ...compactPull(p), draft: Boolean(p.draft), updated: p.updated_at, people: people(p) })),
    board: {
      ...board, cards: board.cards.map((c) => ({ ...c, people: people({ repo: c.repo, number: c.n, login: c.login }) })),
      merged: board.merged.map(({ n, ...m }) => ({ ...m, reviewers: people({ repo: m.repo, number: n, login: m.author }) })),
    },
  };
}
