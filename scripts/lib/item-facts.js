/**
 * @file Details of every pull request and issue for the badges, the filters and the trends: sizes, commits, time as a draft,
 * reviews, requests, first labels, reopenings and time without anybody assigned. One GraphQL call per page; nothing without a token.
 */

import { unix } from './time.js';

/** Items per call: more would go over the limits of GitHub on the number of nodes. */
const PAGE = { pulls: 50, issues: 100 };

const STATES = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes' };

const PULLS = `query($owner: String!, $name: String!, $cursor: String) { repository(owner: $owner, name: $name) {
  items: pullRequests(first: ${PAGE.pulls}, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) { pageInfo { hasNextPage endCursor } nodes {
    number createdAt mergedAt closedAt isDraft additions deletions author { __typename login avatarUrl }
    commits(first: 1) { totalCount nodes { commit { authoredDate } } }
    reviews(first: 50) { nodes { author { __typename login avatarUrl } state submittedAt comments { totalCount } } }
    switches: timelineItems(first: 50, itemTypes: [READY_FOR_REVIEW_EVENT, CONVERT_TO_DRAFT_EVENT]) { nodes {
      __typename
      ... on ReadyForReviewEvent { createdAt }
      ... on ConvertToDraftEvent { createdAt }
    } }
    timelineItems(first: 50, itemTypes: [REVIEW_REQUESTED_EVENT, LABELED_EVENT]) { nodes {
      __typename
      ... on ReviewRequestedEvent { createdAt requestedReviewer { __typename ... on User { login avatarUrl } } }
      ... on LabeledEvent { createdAt actor { __typename login avatarUrl } }
    } }
  } } } }`;

const ISSUES = `query($owner: String!, $name: String!, $cursor: String) { repository(owner: $owner, name: $name) {
  items: issues(first: ${PAGE.issues}, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) { pageInfo { hasNextPage endCursor } nodes {
    number createdAt closedAt
    assigns: timelineItems(first: 50, itemTypes: [ASSIGNED_EVENT, UNASSIGNED_EVENT]) { nodes {
      __typename
      ... on AssignedEvent { createdAt assignee { ... on Actor { login } } }
      ... on UnassignedEvent { createdAt assignee { ... on Actor { login } } }
    } }
    timelineItems(first: 20, itemTypes: [REOPENED_EVENT, LABELED_EVENT]) { nodes {
      __typename
      ... on ReopenedEvent { createdAt actor { __typename login avatarUrl } }
      ... on LabeledEvent { createdAt actor { __typename login avatarUrl } }
    } }
  } } } }`;

/**
 * Times during which an item was in a state, from the events that start and stop it.
 * @param {{createdAt: string, closedAt: string | null}} node - Pull request or issue.
 * @param {boolean} first - Whether it was created in this state.
 * @param {{time: number, on: boolean}[]} changes - What each event did, oldest first.
 * @returns {[number, number | null][]} Start and end of each time, unix seconds; null when it still goes on. Nothing lasts after the end of the item.
 */
function spansOf(node, first, changes) {
  const closed = unix(node.closedAt);
  const spans = [];
  let since = first ? unix(node.createdAt) : null;
  for (const { time, on } of changes.filter((c) => closed == null || c.time <= closed)) {
    if (!on && since != null) spans.push([since, time]);
    since = on ? since ?? time : null;
  }
  return since == null ? spans : [...spans, [since, closed]];
}

/**
 * Times a pull request was a draft.
 * @param {object} node - Pull request.
 * @param {object[]} events - Its "ready for review" and "convert to draft" events, oldest first.
 * @returns {[number, number | null][]} See spansOf().
 */
export function draftSpans(node, events) {
  const draftFirst = events.length ? events[0].__typename === 'ReadyForReviewEvent' : node.isDraft;
  return spansOf(node, draftFirst, events.map((e) => ({ time: unix(e.createdAt), on: e.__typename !== 'ReadyForReviewEvent' })));
}

/**
 * Times an issue had nobody assigned.
 * @param {object} node - Issue with its `assigns`.
 * @returns {[number, number | null][]} See spansOf().
 */
export function unassignedSpans(node) {
  const people = new Set();
  return spansOf(node, true, node.assigns.nodes.map((e) => {
    people[e.__typename === 'AssignedEvent' ? 'add' : 'delete'](e.assignee?.login);
    return { time: unix(e.createdAt), on: !people.size };
  }));
}

/**
 * Who put the first label on an item.
 * @param {object[]} events - Timeline, oldest first.
 * @param {(user: object | null) => string | null} person - See readPullFacts().
 * @returns {{login: string | null, t: number} | null} Null without any label.
 */
function firstLabel(events, person) {
  const e = events.find((x) => x.__typename === 'LabeledEvent');
  return e ? { login: person(e.actor), t: unix(e.createdAt) } : null;
}

/**
 * Facts of one pull request.
 * @param {object} node - GraphQL node.
 * @param {(user: object | null) => string | null} person - Login of a person; null for a bot or a deleted account.
 * @param {number} now - Unix seconds.
 * @returns {object} { number, login, created, merged, add, del, commits, started (first commit), draft (seconds), drafts (draftSpans()),
 *   reviews: [{ login, state, time, comments }], requests: [{ login, time }], label: { login, t } | null }.
 */
export function readPullFacts(node, person, now) {
  const events = node.timelineItems.nodes;
  const drafts = draftSpans(node, node.switches.nodes);
  return {
    number: node.number, login: person(node.author), drafts, created: unix(node.createdAt), merged: unix(node.mergedAt), add: node.additions, del: node.deletions,
    commits: node.commits.totalCount, started: unix(node.commits.nodes[0]?.commit.authoredDate), draft: drafts.reduce((n, [from, to]) => n + (to ?? now) - from, 0),
    reviews: node.reviews.nodes.filter((r) => r.submittedAt && person(r.author)).map((r) => ({ login: person(r.author), state: STATES[r.state] || 'commented', time: unix(r.submittedAt), comments: r.comments.totalCount })),
    requests: events.filter((e) => e.__typename === 'ReviewRequestedEvent' && person(e.requestedReviewer)).map((e) => ({ login: person(e.requestedReviewer), time: unix(e.createdAt) })),
    label: firstLabel(events, person),
  };
}

/**
 * Reads the facts of a repository.
 * @param {{gh: object, repo: string, limits: {pulls: number, issues: number}, seen: (user: object) => string}} source - GitHub
 *   client, "owner/name", limits of the config and recorder of people (ctx.seen).
 * @returns {Promise<{pulls: object[], issues: {number: number, unassigned: Array[], reopened: string[], label: object | null}[]} | null>} Null
 *   without a token, or when GitHub refuses.
 */
export async function readItemFacts({ gh, repo, limits, seen }) {
  if (!gh.hasToken) return null;
  const [owner, name] = repo.split('/');
  const person = (u) => (u?.__typename === 'User' ? seen({ login: u.login, avatar_url: u.avatarUrl }) : null);
  const all = async (query, limit) => {
    const nodes = [];
    for (let cursor = null, more = true; more && nodes.length < limit;) {
      const { items } = (await gh.graphql(query, { owner, name, cursor })).repository;
      nodes.push(...items.nodes);
      [cursor, more] = [items.pageInfo.endCursor, items.pageInfo.hasNextPage];
    }
    return nodes.slice(0, limit);
  };
  try {
    const [pulls, issues] = [await all(PULLS, limits.pulls), await all(ISSUES, limits.issues)];
    const now = Math.floor(Date.now() / 1000);
    return {
      pulls: pulls.map((node) => readPullFacts(node, person, now)),
      issues: issues.map((node) => {
        const { nodes } = node.timelineItems;
        return { number: node.number, unassigned: unassignedSpans(node), reopened: nodes.filter((e) => e.__typename === 'ReopenedEvent').map((e) => person(e.actor)).filter(Boolean), label: firstLabel(nodes, person) };
      }),
    };
  } catch (err) {
    console.warn(`  ! details of the pull requests of ${repo} not read, their badges are left out: ${err.message}`);
    return null;
  }
}
