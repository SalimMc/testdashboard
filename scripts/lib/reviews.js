/**
 * @file Reads what the list of pull requests does not say: size, files, checks and reviews of the open ones and of
 * the latest merged ones. One GraphQL call per repository; without a token, only the sizes of a few open ones (REST).
 */

import { unix } from './time.js';

/** Without a token, pull requests whose size is read (one call each). */
const MAX_REST = 10;

const STATES = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes', COMMENTED: 'commented' };

/**
 * The GraphQL query. The state of the checks is optional: the token of a workflow may not be allowed to read it on
 * another repository, which makes the whole answer an error.
 * @param {boolean} withChecks - Whether to ask for the state of the checks.
 * @returns {string} GraphQL document with $owner and $name.
 */
export const reviewsQuery = (withChecks) => `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    open: pullRequests(states: OPEN, first: 50, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes {
      ...facts
      files(first: 100) { nodes { path additions deletions } }
      reviewRequests(first: 20) { nodes { requestedReviewer { __typename ... on User { login avatarUrl } } } }
      ${withChecks ? 'commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }' : ''}
    } }
    merged: pullRequests(states: MERGED, first: 50, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes { ...facts } }
  }
}
fragment facts on PullRequest {
  number additions deletions changedFiles
  reviews(last: 50) { nodes { author { __typename login avatarUrl } state submittedAt } }
}`;

/**
 * State of the checks in three words.
 * @param {string | undefined} state - StatusState of GitHub.
 * @returns {'ok'|'bad'|'pending'|null} Null without checks.
 */
const checksOf = (state) => (!state ? null : state === 'SUCCESS' ? 'ok' : ['FAILURE', 'ERROR'].includes(state) ? 'bad' : 'pending');

/**
 * Reads one pull request of the GraphQL answer.
 * @param {object} node - Pull request.
 * @param {(user: object) => string | null} seen - Records a person (ctx.seen) and returns the login.
 * @returns {object} { add, del, files, paths, checks, reviews: [{login, state, time}], requested: [login] }.
 */
export function readPullNode(node, seen) {
  const isPerson = (u) => u && u.__typename === 'User';
  const user = (u) => seen({ login: u.login, avatar_url: u.avatarUrl });
  return {
    add: node.additions, del: node.deletions, files: node.changedFiles,
    paths: (node.files?.nodes || []).map((f) => ({ path: f.path, add: f.additions, del: f.deletions })),
    checks: checksOf(node.commits?.nodes[0]?.commit.statusCheckRollup?.state),
    reviews: node.reviews.nodes.filter((r) => isPerson(r.author) && STATES[r.state] && r.submittedAt)
      .map((r) => ({ login: user(r.author), state: STATES[r.state], time: unix(r.submittedAt) })),
    requested: (node.reviewRequests?.nodes || []).map((r) => r.requestedReviewer).filter(isPerson).map(user),
  };
}

/**
 * Sizes of the open pull requests without a token.
 * @param {object} ctx - Repository context.
 * @returns {Promise<Map<number, object>>} Number -> details without reviews.
 */
async function sizesOnly(ctx) {
  const open = (await ctx.pulls()).filter((p) => p.state === 'open').slice(0, MAX_REST);
  const full = await Promise.all(open.map((p) => ctx.gh.rest(`/repos/${ctx.repo}/pulls/${p.number}`).catch(() => null)));
  return new Map(full.filter((p) => p?.number).map((p) => [p.number, {
    add: p.additions, del: p.deletions, files: p.changed_files, paths: [], checks: null, reviews: [],
    requested: (p.requested_reviewers || []).map(ctx.seen),
  }]));
}

/**
 * Reads the details of the open and latest merged pull requests of a repository.
 * @param {object} ctx - Repository context.
 * @returns {Promise<{known: boolean, details: Map<number, object>}>} Details per number (readPullNode()); `known`: the
 *   reviews could be read.
 */
export async function readReviews(ctx) {
  if (!ctx.gh.hasToken) return { known: false, details: await sizesOnly(ctx) };
  const [owner, name] = ctx.repo.split('/');
  const ask = (withChecks) => ctx.gh.graphql(reviewsQuery(withChecks), { owner, name });
  const answer = await ask(true).catch(() => ask(false)).catch(() => null);
  if (!answer) return { known: false, details: await sizesOnly(ctx) };
  const nodes = [...answer.repository.open.nodes, ...answer.repository.merged.nodes];
  return { known: true, details: new Map(nodes.map((n) => [n.number, readPullNode(n, ctx.seen)])) };
}
