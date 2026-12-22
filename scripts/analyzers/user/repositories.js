/**
 * @file "Repositories" section: the user's most starred and most recently pushed repositories.
 *
 * Output:
 *   { starred: [Repo] (12, forks excluded), recent: [Repo] (10), created: { years: [YYYY], counts: [n] },
 *     topics: [{ topic, repos }] (12) }
 *   Repo = { name, full, url, description, language, stars, forks, pushed, fork, archived }
 */

/**
 * Keeps the fields the site shows.
 * @param {object} r - Repository from the user context.
 * @returns {object} The trimmed repository.
 */
const slim = (r) => ({ name: r.name, full: r.full, url: r.url, description: r.description, language: r.language, stars: r.stars, forks: r.forks, pushed: r.pushed, fork: r.fork, archived: r.archived });

/**
 * Counts repositories created per year, without gaps.
 * @param {object[]} repos - Repositories with `created`.
 * @returns {{years: string[], counts: number[]}} Years in order with their counts.
 */
export function createdPerYear(repos) {
  const counts = new Map();
  for (const r of repos) {
    const y = Number(r.created.slice(0, 4));
    counts.set(y, (counts.get(y) || 0) + 1);
  }
  if (!counts.size) return { years: [], counts: [] };
  const years = [];
  for (let y = Math.min(...counts.keys()); y <= Math.max(...counts.keys()); y++) years.push(y);
  return { years: years.map(String), counts: years.map((y) => counts.get(y) || 0) };
}

/**
 * Builds the repositories section.
 * @param {object} ctx - User context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const repos = await ctx.repos();
  const sources = repos.filter((r) => !r.fork);
  const topics = new Map();
  for (const r of sources) for (const t of r.topics) topics.set(t, (topics.get(t) || 0) + 1);
  return {
    starred: [...sources].sort((a, b) => b.stars - a.stars || b.forks - a.forks).slice(0, 12).map(slim),
    recent: [...repos].sort((a, b) => Date.parse(b.pushed) - Date.parse(a.pushed)).slice(0, 10).map(slim),
    created: createdPerYear(sources),
    topics: [...topics].map(([topic, n]) => ({ topic, repos: n })).sort((a, b) => b.repos - a.repos).slice(0, 12),
  };
}
