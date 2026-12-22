/**
 * @file Lists of repositories made again at each build (`target.top` of the config): those where a person has the most commits over a
 * period, whoever hosts them, or the last ones pushed by an organization.
 *
 * GitHub gives the first 1000 results of a search at most, newest first: an active person would only be measured on their last
 * days. So the period is cut in slices, each one read apart, which finds the repositories; the commits of the first
 * ones are then counted exactly. Around 30 searches, the most GitHub allows per minute.
 */

import { groupFacts, reposPath } from '../../site/js/shared/github-facts.js';
import { commitsBy, rankRepos, topRepos } from '../../site/js/shared/repo-ranking.js';

const DAY = 86400000;
const SLICES = 10;
/** Repositories counted exactly: those asked for and MARGIN more, MAX_COUNTED at most. */
const [MARGIN, MAX_COUNTED] = [5, 18];

/**
 * Cuts a period in slices, as conditions of the commit search.
 * @param {number} days - Length of the period, up to now; 0 for all time.
 * @param {number} now - Time (ms).
 * @returns {string[]} Conditions, newest first: years for all time, with everything older in the last one.
 */
export function slicesOf(days, now) {
  const at = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
  const size = (days ? days / SLICES : 365) * DAY;
  return Array.from({ length: SLICES }, (_, i) => {
    const [from, to] = [at(now - (i + 1) * size), at(now - i * size - 1000)];
    return !days && i === SLICES - 1 ? `author-date:<=${to}` : `author-date:${from}..${to}`;
  });
}

/**
 * Ranks the repositories where a person commits.
 * @param {{login: string, count: number, days: number}} top - `target.top` of the config.
 * @param {object[]} own - Their repositories, last pushed first (repoFacts()).
 * @param {object} gh - GitHub client.
 * @param {number} now - Time (ms).
 * @returns {Promise<object[]>} Repositories, most commits first.
 */
async function rankByCommits({ login, count, days }, own, gh, now) {
  const search = (condition, size) => gh.rest(`/search/commits?q=${encodeURIComponent(`author:${login} ${condition}`)}&sort=author-date&order=desc&per_page=${size}`);
  const commits = [];
  for (const slice of slicesOf(days, now)) { // one at a time, as GitHub asks for searches
    const { total_count: total, items } = await search(slice, 100);
    commits.push(...commitsBy(login, items).map((c) => ({ ...c, weight: Math.max(1, total / items.length) })));
  }
  const ranked = rankRepos(own, commits);
  const worked = ranked.filter((r) => r.commits).slice(0, Math.min(MAX_COUNTED, count + MARGIN));
  const since = days ? ` author-date:>=${new Date(now - days * DAY).toISOString().slice(0, 10)}` : '';
  for (const r of worked) r.commits = await search(`repo:${r.repo}${since}`, 1).then((found) => found.total_count, () => r.commits); // the estimate otherwise
  return [...worked.sort((a, b) => b.commits - a.commits), ...ranked.filter((r) => !worked.includes(r))];
}

/**
 * Makes the list of repositories again when the config asks for it.
 * @param {object} config - Normalized config.
 * @param {object} gh - GitHub client.
 * @param {{last?: string[], log?: (m: string) => void, now?: number}} [options] - List of the previous build, logger and time.
 * @returns {Promise<object>} The config with the repositories of now. When GitHub does not answer: those of the previous build, or
 *   the ones of the config file.
 */
export async function followTop(config, gh, { last, log = () => {}, now = Date.now() } = {}) {
  const { target } = config;
  if (!target.top) return config;
  const { login, count } = target.top;
  let repos = last || target.repos;
  try {
    const { type } = await gh.rest(`/users/${login}`);
    const own = groupFacts(await gh.rest(reposPath(login)));
    const found = topRepos(type === 'User' ? await rankByCommits(target.top, own, gh, now) : own, count);
    if (found.length) repos = found;
    log(`Most active repositories of ${login}: ${repos.join(', ')}`);
  } catch (err) {
    log(`The most active repositories could not be read, the previous ones are kept: ${err.message}`);
  }
  return { ...config, target: { ...target, repos } };
}
