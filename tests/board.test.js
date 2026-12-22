/**
 * @file Board of the pull requests: reviews read from GitHub, column of each pull request, and what happened since
 * the start of the week. The last test asks the real GitHub API, when GITHUB_TOKEN is set.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGitHub } from '../scripts/lib/github.js';
import { columnOf, readBoard, reviewersOf } from '../scripts/lib/pull-board.js';
import { readPullNode, readReviews } from '../scripts/lib/reviews.js';
import { linesPerPerson } from '../site/js/shared/item-stats.js';
import { createPeriod } from '../site/js/shared/period.js';

const NOW = Date.UTC(2026, 11, 11, 12) / 1000; // Friday
const review = (login, state, submittedAt, type = 'User') => ({ author: { __typename: type, login, avatarUrl: 'x' }, state, submittedAt });
const node = (number, over = {}) => ({
  number, additions: 10, deletions: 2, changedFiles: 1, reviews: { nodes: [] }, reviewRequests: { nodes: [] },
  files: { nodes: [{ path: 'src/a.js', additions: 10, deletions: 2 }] }, commits: { nodes: [{ commit: { statusCheckRollup: { state: 'SUCCESS' } } }] }, ...over,
});
const pull = (number, over = {}) => ({ number, title: `PR ${number}`, login: 'ann', state: 'open', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-10T00:00:00Z', labels: [], ...over });

/**
 * Repository context with invented pull requests.
 * @param {object[]} pulls - Pull requests.
 * @param {object} gh - Fake GitHub client.
 * @returns {object} Context.
 */
const context = (pulls, gh) => ({
  repo: 'o/r', gh, pulls: async () => pulls, hidden: (login) => login === 'bot', seen: (u) => u.login, period: createPeriod({ timezone: 'UTC' }),
});

test('a pull request of the GraphQL answer: people only, and checks in three words', () => {
  const read = readPullNode(node(1, {
    reviews: { nodes: [review('bob', 'APPROVED', '2026-12-10T00:00:00Z'), review('ci', 'COMMENTED', '2026-12-10T00:00:00Z', 'Bot'), review('cat', 'PENDING', null)] },
    reviewRequests: { nodes: [{ requestedReviewer: { __typename: 'User', login: 'dan', avatarUrl: 'x' } }, { requestedReviewer: { __typename: 'Team' } }, { requestedReviewer: null }] },
  }), (u) => u.login);
  assert.deepEqual(read.reviews.map((r) => [r.login, r.state]), [['bob', 'approved']]);
  assert.deepEqual(read.requested, ['dan']);
  assert.equal(read.checks, 'ok');
  assert.equal(readPullNode(node(1, { commits: undefined }), String).checks, null);
});

test('reviewers: the latest decision wins, a comment hides none, asking again counts', () => {
  const at = (login, state, time) => ({ login, state, time });
  const reviews = [at('bob', 'commented', 3), at('bob', 'changes', 1), at('bob', 'approved', 2), at('ann', 'commented', 1), at('cat', 'approved', 1)];
  assert.deepEqual(reviewersOf({ reviews, requested: ['cat'] }, 'ann'), [{ login: 'bob', state: 'approved' }, { login: 'cat', state: 'requested' }]);
});

test('columns', () => {
  const of = (...states) => columnOf(false, states.map((state) => ({ state })));
  assert.deepEqual([of(), of('commented'), of('approved'), of('approved', 'requested'), of('approved', 'changes')], ['review', 'review', 'approved', 'review', 'changes']);
  assert.equal(columnOf(true, [{ state: 'approved' }]), 'draft');
});

test('the board: open ones, those approved and merged this week, and who did what', async () => {
  const pulls = [pull(1), pull(2, { draft: true, updated_at: '2026-12-02T00:00:00Z' }), pull(3, { state: 'closed', merged_at: '2026-12-09T00:00:00Z' }),
    pull(4, { state: 'closed', merged_at: '2026-11-20T00:00:00Z' }), pull(5, { login: 'bot' })];
  const approved = { reviews: { nodes: [review('bob', 'APPROVED', '2026-12-08T00:00:00Z')] } };
  const gh = { hasToken: true, graphql: async (query) => {
    if (query.includes('statusCheckRollup')) throw new Error('Resource not accessible by integration');
    return { repository: { open: { nodes: [node(1, { commits: undefined }), node(2)] }, merged: { nodes: [node(3, approved), node(4, approved)] } } };
  } };
  const { board, reviewers } = await readBoard(context(pulls, gh), NOW);
  assert.equal(board.reviewsKnown, true);
  assert.deepEqual(board.cards.map((c) => [c.n, c.column]).sort(), [[1, 'review'], [2, 'draft'], [3, 'approved']]);
  assert.equal(board.cards[0].n, 2, 'longest without activity first');
  const done = { repo: undefined, author: 'ann', add: 10, del: 2, reviewers: ['bob'] };
  assert.deepEqual(board.reviewed, [{ login: 'bob', ...done }, { login: 'bob', ...done }]);
  assert.deepEqual(board.merged, [{ n: 3, login: 'ann', ...done }]);
  assert.deepEqual([...reviewers], [['#1', []], ['#2', []], ['#3', ['bob']], ['#4', ['bob']]]);
  const group = { parts: [{ ctx: context(pulls, gh) }], period: createPeriod({ timezone: 'UTC' }) };
  assert.equal((await readBoard(group, NOW)).board.cards[0].repo, 'o/r');
});

test('without a token, or when GraphQL fails, sizes only', async () => {
  const rest = async () => ({ number: 1, additions: 7, deletions: 1, changed_files: 2, requested_reviewers: [{ login: 'bob' }] });
  for (const gh of [{ hasToken: false, rest }, { hasToken: true, rest, graphql: async () => { throw new Error('502'); } }]) {
    const { known, details } = await readReviews(context([pull(1)], gh));
    assert.equal(known, false);
    assert.deepEqual([details.get(1).add, details.get(1).requested], [7, ['bob']]);
  }
});

test('lines per person are added up', () => {
  assert.deepEqual(linesPerPerson([{ login: 'a', add: 1, del: 1 }, { login: 'b', add: 9, del: 0 }, { login: 'a', add: 2, del: 0 }]).map((p) => [p.login, p.pulls, p.add]), [['b', 1, 9], ['a', 2, 3]]);
});

test('GitHub accepts the query', { skip: !process.env.GITHUB_TOKEN && 'needs GITHUB_TOKEN' }, async () => {
  const gh = createGitHub({ token: process.env.GITHUB_TOKEN });
  const { known, details } = await readReviews({ ...context([], gh), repo: 'cli/cli' });
  assert.equal(known, true);
  assert.ok(details.size > 0);
});
