/**
 * @file What happens on GitHub while the second screen or a page of the dashboard (js/dashboard/since.js) is open, read from the
 * visitor's browser with the public API, without an account. Its limits are those of the internet connection: 10 searches per
 * minute, and 60 other requests per hour. One search covers every repository, so commits, pull requests and issues are searched;
 * only the checks need the others.
 */

const API = 'https://api.github.com';
/** Minutes between two reads of the checks: 30 requests per hour, which leaves some for the setup page. */
const CHECKS_EVERY = 2;

/**
 * Repository of an item of a search.
 * @param {{repository_url: string}} item - Item.
 * @returns {string} "owner/name".
 */
const repoOf = (item) => item.repository_url.split('/').slice(-2).join('/');

/**
 * One search.
 * @param {string} kind - What is done with its answer.
 * @param {string} where - What is searched, and the order.
 * @param {string} query - Query.
 * @param {number} [max=20] - Most results.
 * @returns {{kind: string, limit: 'search', path: string}} What to read, and the limit it counts for.
 */
export const search = (kind, where, query, max = 20) => ({ kind, limit: 'search', path: `/search/${where}&per_page=${max}&q=${encodeURIComponent(query)}` });

/**
 * Searches of what happened in repositories.
 * @param {string[]} repos - Repositories.
 * @param {{commits: string, items?: string, max?: number}} options - ISO date or day the commits are read from (GitHub refuses a
 *   search of commits without any criterion), the same for pull requests and issues (any date by default), most results of each.
 * @returns {{kind: 'items'|'commits', limit: 'search', path: string}[]} What to read; nothing without repositories.
 */
export function searches(repos, { commits, items, max = 20 }) {
  if (!repos.length) return [];
  const all = repos.map((r) => `repo:${r}`).join(' ');
  return [search('items', 'issues?sort=updated', items ? `${all} updated:>=${items}` : all, max), search('commits', 'commits?sort=committer-date', `${all} committer-date:>=${commits}`, max)];
}

/**
 * Requests of one minute.
 * @param {number} minute - Minutes since the screen opened.
 * @param {string[]} repos - Repositories, the most active first.
 * @param {string} since - Day (YYYY-MM-DD) the commits are read from.
 * @param {string} [login] - Person the dashboard is about: the reviews asked from them and their issues are read too, in turn.
 * @returns {{kind: 'items'|'commits'|'reviews'|'issues'|'runs', limit: 'search'|'core', path: string}[]} What to read, and the limit it counts for.
 */
export function nextReads(minute, repos, since, login) {
  if (!repos.length) return [];
  const reads = searches(repos, { commits: since });
  const open = (kind, query) => search(kind, 'issues?sort=updated&order=asc', `${repos.map((r) => `repo:${r}`).join(' ')} is:open ${query}`);
  if (login && minute % 2 === 0) reads.push(open('reviews', `is:pr draft:false review-requested:${login}`));
  if (login && (minute % 2 || !minute)) reads.push(open('issues', `is:issue assignee:${login}`));
  if (minute % CHECKS_EVERY === 0) reads.push({ kind: 'runs', limit: 'core', path: `/repos/${repos[0]}/actions/runs?event=push&per_page=1` });
  return reads;
}

/**
 * Open pull requests or issues, as in the sections of data.json.
 * @param {object[]} items - Items of the search.
 * @returns {{n: number, title: string, repo: string, login: string, created: string, updated: string}[]} In the same order.
 */
export const openItems = (items) => items.map((i) => ({
  n: i.number, title: i.title, repo: repoOf(i), login: i.user?.login, avatar: i.user?.avatar_url, created: i.created_at, updated: i.updated_at,
}));

/**
 * Key of a pull request or an issue.
 * @param {{repo: string, n: number}} item - Item.
 * @returns {string} "owner/name#n".
 */
export const itemKey = ({ repo, n }) => `${repo}#${n}`;

/**
 * Replaces the items of the repositories that are read live, and keeps those of the others.
 * @param {object[] | null} known - Items shown.
 * @param {object[]} found - Items just read.
 * @param {string[]} repos - Repositories read.
 * @returns {{items: object[], changed: boolean}} The items to show, and whether they are not the same ones as before.
 */
export function mergeOpen(known, found, repos) {
  const items = [...found, ...(known || []).filter((i) => i.repo && !repos.includes(i.repo))];
  return { items, changed: !known || items.map(itemKey).sort().join() !== known.map(itemKey).sort().join() };
}

/**
 * Last thing that happened to each pull request and issue.
 * @param {object[]} items - Items of the search.
 * @returns {object[]} Events: id, kind ("merged", "closed", "opened" or "updated"), pull (or issue), repo, n, title, login, avatar, time (ISO).
 */
export const itemEvents = (items) => items.map((item) => {
  const merged = item.pull_request?.merged_at;
  const isNew = Math.abs(Date.parse(item.updated_at) - Date.parse(item.created_at)) < 120000;
  const kind = merged ? 'merged' : item.state === 'closed' ? 'closed' : isNew ? 'opened' : 'updated';
  const repo = repoOf(item);
  const time = { merged, closed: item.closed_at, opened: item.created_at, updated: item.updated_at }[kind];
  return { id: `${repo}#${item.number}:${kind}`, kind, pull: Boolean(item.pull_request), repo, n: item.number, title: item.title, login: item.user?.login, avatar: item.user?.avatar_url, time };
});

/**
 * Commits of the default branches. Merge commits are left out, as in data.json.
 * @param {object[]} commits - Commits of the search.
 * @returns {object[]} Events of kind "commit", with their `sha`.
 */
export const commitEvents = (commits) => commits.filter((c) => !(c.parents?.length > 1)).map(({ sha, commit, author, repository }) => ({
  id: sha, kind: 'commit', repo: repository.full_name, sha, title: commit.message.split('\n')[0], login: author?.login || commit.author?.name, avatar: author?.avatar_url,
  time: new Date(commit.committer.date).toISOString(), // the search answers in the time zone of the author
}));

/**
 * State of the latest run of the checks on a push. Other runs say little: the loop that refreshes a dashboard never ends.
 * @param {{workflow_runs?: object[]}} answer - Answer of the API.
 * @returns {{state: 'ok'|'bad'|'pending', name: string, branch: string, url: string} | null} Null without checks, or when the run
 *   was cancelled or skipped.
 */
export function runState({ workflow_runs: runs = [] }) {
  const run = runs[0];
  if (!run) return null;
  const state = run.status !== 'completed' ? 'pending' : { success: 'ok', failure: 'bad', timed_out: 'bad', startup_failure: 'bad' }[run.conclusion];
  return state ? { state, name: run.name, branch: run.head_branch, url: run.html_url } : null;
}

/**
 * Adds events to the feed. An item with new activity moves up instead of taking another row.
 * @param {object[]} feed - Events shown, newest first.
 * @param {object[]} found - Events just read.
 * @param {Set<string>} seen - Ids of every event met until now, also those too old for the feed; the new ones are added.
 * @param {number} [max=30] - Longest feed.
 * @returns {{feed: object[], fresh: object[]}} The new feed, and the events never met before, both newest first.
 */
export function mergeFeed(feed, found, seen, max = 30) {
  const newest = (a, b) => Date.parse(b.time) - Date.parse(a.time);
  const fresh = found.filter((e) => !seen.has(e.id)).sort(newest);
  for (const { id } of fresh) seen.add(id);
  const rows = new Map([...feed, ...found].map((e) => [e.id, e]));
  return { feed: [...rows.values()].sort(newest).slice(0, max), fresh };
}

/**
 * Reads the API.
 * @param {string} path - Path.
 * @returns {Promise<{data?: object, until?: number}>} The answer, or the time (ms) until which GitHub refuses; nothing when it
 *   cannot be reached.
 */
export async function readGitHub(path) {
  try {
    const res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
    if (res.ok) return { data: await res.json() };
    return [403, 429].includes(res.status) ? { until: Number(res.headers.get('x-ratelimit-reset')) * 1000 || Date.now() + 600000 } : {};
  } catch {
    return {}; // offline: the next minute tries again
  }
}
