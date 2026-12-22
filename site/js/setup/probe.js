/**
 * @file Reads a target from the browser with the public GitHub API (no token, 60 requests per hour per
 * visitor) and runs the shared detection on it. A repository costs 2 API calls (repository + file tree);
 * manifest files are downloaded from raw.githubusercontent.com, which does not count in that limit.
 * A list of repositories costs 2 calls per repository (MAX_PROBED at most); the repositories of an account cost 1,
 * plus 1 per repository whose sections are shown. Commits are counted with the search API, which has its own limit.
 * What was read recently, by this browser or by the build, costs nothing (memory.js).
 */

import { language, t } from '../core/i18n.js';
import { detectProject } from '../shared/detect.js';
import { manifestPaths } from '../shared/frameworks.js';
import { isIgnoredPath } from '../shared/languages.js';
import { accountFacts, factKey, groupFacts, repoFacts, reposPath } from '../shared/github-facts.js';
import { commitsBy } from '../shared/repo-ranking.js';
import { FRESH, recall } from './memory.js';
import { samplePages } from './ranking.js';

const API = 'https://api.github.com';

/** Most repositories read one by one in the browser (2 calls each, of the 60 allowed per hour), so most that can be picked. */
export const MAX_PROBED = 10;

/** Most pages of 100 commits read to find where a person works most (the search API allows 10 anonymous calls a minute). */
const COMMIT_PAGES = 4;

/**
 * Error of GitHub not answering, as opposed to a target that does not exist: an older fact can replace the answer.
 * @param {string} message - Text for the person.
 * @returns {Error} Error marked `unavailable`.
 */
const unavailable = (message) => Object.assign(new Error(message), { unavailable: true });

/**
 * Message for a reached request limit.
 * @param {string | null} reset - X-RateLimit-Reset header (unix seconds).
 * @returns {string} Text, with the local time at which requests work again when it is known.
 */
export function limitMessage(reset) {
  const at = Number(reset) ? new Date(Number(reset) * 1000).toLocaleTimeString(language().locale, { hour: '2-digit', minute: '2-digit' }) : null;
  return `${t('GitHub answers 60 requests per hour to a connection, and yours has used them.')} ${at ? t('Try again at {time}.', { time: at }) : t('Try again in a few minutes.')}`;
}

/**
 * GET a GitHub API path and parse the JSON, with readable errors.
 * @param {string} path - API path such as "/repos/o/r".
 * @returns {Promise<any>} The JSON body.
 */
async function api(path) {
  const res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } }).catch(() => {
    throw unavailable(t('GitHub cannot be reached. Check your connection.'));
  });
  if (res.status === 404) throw new Error(t('Not found on GitHub. Is it public and spelled right?'));
  if (res.status === 403 || res.status === 429) throw unavailable(limitMessage(res.headers.get('x-ratelimit-reset')));
  if (!res.ok) throw unavailable(t('GitHub answered {status}.', { status: res.status }));
  return res.json();
}

/**
 * Downloads a text file of a repository, from its default branch.
 * @param {string} repo - "owner/name".
 * @param {string} path - File path.
 * @returns {Promise<string>} The content, or "" when it cannot be read.
 */
async function raw(repo, path) {
  const url = `https://raw.githubusercontent.com/${repo}/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`;
  try {
    const res = await fetch(url);
    return res.ok ? res.text() : '';
  } catch {
    return '';
  }
}

/**
 * Detects the type of a repository from the files of its default branch (1 API call).
 * @param {string} repo - "owner/name".
 * @returns {Promise<object>} Detection.
 */
export const detectRepo = (repo) => recall(factKey('detection', repo), FRESH.long, async () => {
  const { tree } = await api(`/repos/${repo}/git/trees/HEAD?recursive=1`);
  const paths = tree.filter((e) => e.type === 'blob').map((e) => e.path);
  const wanted = manifestPaths(paths, isIgnoredPath);
  const contents = await Promise.all(wanted.map((p) => raw(repo, p)));
  return detectProject({ repo, paths, manifests: Object.fromEntries(wanted.map((p, i) => [p, contents[i]])) });
});

/**
 * Reads a repository and detects its type.
 * @param {string} repo - "owner/name".
 * @returns {Promise<{row: object, detection: object}>} Facts (repoFacts()) and detection.
 */
export async function probeRepo(repo) {
  const row = await recall(factKey('repo', repo), FRESH.long, async () => repoFacts(await api(`/repos/${repo}`)));
  return { row, detection: await detectRepo(repo) };
}

/**
 * Reads a user or organization.
 * @param {string} login - GitHub login.
 * @returns {Promise<{login: string, type: string}>} Facts (accountFacts()).
 */
export const probeUser = (login) => recall(factKey('account', login), FRESH.long, async () => accountFacts(await api(`/users/${login}`)));

/**
 * Reads several repositories and detects the type of each.
 * @param {string[]} repos - "owner/name" list.
 * @returns {Promise<{row: object, detection: object}[]>} One entry per repository, in order.
 */
export async function probeRepos(repos) {
  if (repos.length > MAX_PROBED) {
    throw new Error(t('Up to {max} repositories fit here. Remove {extra}, or follow a whole organization with its link.', { max: MAX_PROBED, extra: repos.length - MAX_PROBED }));
  }
  return Promise.all(repos.map(probeRepo));
}

/**
 * Lists the repositories a group made from a user or organization would contain at the next build:
 * public, not forks, not archived, not empty, most recently pushed first (the first 100).
 * @param {string} login - GitHub login.
 * @returns {Promise<object[]>} Facts of each repository (repoFacts()).
 */
export const probeOrgRepos = (login) => recall(factKey('repos', login), FRESH.short, async () => groupFacts(await api(reposPath(login))));

const counted = new Map(); // answers of probeCommits(): the search limit is low

/**
 * Finds where a person commits, in any account: their public commits over a period, or a sample spread over the
 * period when there are many.
 * @param {string} login - GitHub login of a person.
 * @param {number} days - Length of the period, up to now; 0 for all time.
 * @returns {Promise<{commits: object[], scale: number} | null>} The commits read, and how many each one stands
 *   for; null when the search did not answer.
 */
export async function probeCommits(login, days) {
  const since = days ? `+author-date:>=${new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)}` : '';
  const search = (page) => api(`/search/commits?q=author:${login}${since}&sort=author-date&order=desc&per_page=100&page=${page}`);
  const key = `${login}${since}`;
  if (counted.has(key)) return counted.get(key);
  try {
    const first = await search(1);
    const others = await Promise.all(samplePages(first.total_count, COMMIT_PAGES).slice(1).map(search));
    const commits = commitsBy(login, [first, ...others].flatMap((r) => r.items));
    counted.set(key, { commits, scale: commits.length ? Math.max(1, first.total_count / commits.length) : 1 });
    return counted.get(key);
  } catch {
    return null; // optional information: some accounts are not searchable either
  }
}
