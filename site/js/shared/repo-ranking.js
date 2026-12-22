/**
 * @file Order of the repositories of an account, most worked on first: the setup page ticks them with it, and the build follows
 * them with it when the list is made again each time (scripts/lib/top-repos.js). Shared between the browser and Node:
 * standard JavaScript only.
 */

/**
 * Commits of a person in an answer of the commit search. GitHub ignores a login it cannot search, such as that of an account without
 * any activity, and then answers with anybody's commits.
 * @param {string} login - Person searched.
 * @param {{author: {login: string} | null}[]} items - Items of the answer.
 * @returns {object[]} Theirs.
 */
export const commitsBy = (login, items) => items.filter((c) => c.author?.login?.toLowerCase() === login.toLowerCase());

/**
 * Orders the repositories a person can pick, most worked on first: those with the most commits by that person,
 * wherever they are hosted (an organization's repository counts too), then their other repositories in their
 * original order. A commit that is also in a repository of the profile counts only there: the other one is a copy.
 * @param {{repo: string}[]} own - Repositories of the profile, most recently pushed first.
 * @param {{sha: string, repository: {full_name: string, description: string | null, fork: boolean, private: boolean}, weight?: number}[]} commits -
 *   Commits read; empty when unknown, as for organizations. `weight`: how many commits one stands for.
 * @param {number} [scale] - The same for all of them.
 * @returns {object[]} Repositories with their number of `commits`.
 */
export function rankRepos(own, commits, scale = 1) {
  const all = new Map(own.map((r) => [r.repo.toLowerCase(), { ...r, commits: 0 }]));
  const keyOf = (c) => c.repository.full_name.toLowerCase();
  const hosted = new Set(commits.filter((c) => all.has(keyOf(c))).map((c) => c.sha));
  for (const c of commits) {
    const r = c.repository;
    const key = keyOf(c);
    if (r.fork || r.private || (!all.has(key) && hosted.has(c.sha))) continue;
    if (!all.has(key)) all.set(key, { repo: r.full_name, description: r.description, commits: 0 });
    all.get(key).commits += c.weight ?? 1;
  }
  return [...all.values()].map((r) => ({ ...r, commits: Math.round(r.commits * scale) })).sort((a, b) => b.commits - a.commits); // stable: ties keep their order
}

/**
 * The most active repositories: with commits first, then the most recently pushed ones.
 * @param {{repo: string}[]} ranked - Result of rankRepos().
 * @param {number} count - How many to take.
 * @returns {string[]} Repository names.
 */
export const topRepos = (ranked, count) => ranked.slice(0, count).map((r) => r.repo);
