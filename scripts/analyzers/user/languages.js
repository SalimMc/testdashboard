/**
 * @file "Languages" section: languages used across the user's own repositories.
 *
 * Two views: the main language of every repository (cheap, one value per repository), and the bytes per
 * language of the DETAILED most recently pushed repositories (one API call each).
 *
 * Output:
 *   { byRepos: [{ language, repos, stars }], byBytes: [{ language, bytes }], detailedRepos: number }
 */

const DETAILED = 15;

/**
 * Counts repositories and stars per main language.
 * @param {object[]} repos - Own repositories (forks excluded).
 * @returns {{language: string, repos: number, stars: number}[]} Languages, most repositories first.
 */
export function languagesByRepos(repos) {
  const out = new Map();
  for (const r of repos) {
    if (!r.language) continue;
    const e = out.get(r.language) || out.set(r.language, { language: r.language, repos: 0, stars: 0 }).get(r.language);
    e.repos++;
    e.stars += r.stars;
  }
  return [...out.values()].sort((a, b) => b.repos - a.repos || b.stars - a.stars);
}

/**
 * Builds the languages section.
 * @param {object} ctx - User context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const sources = (await ctx.repos()).filter((r) => !r.fork);
  const detailed = sources.slice(0, DETAILED); // already sorted by last push
  const bytes = new Map();
  for (const r of detailed) {
    const langs = await ctx.gh.rest(`/repos/${r.full}/languages`);
    for (const [language, n] of Object.entries(langs)) bytes.set(language, (bytes.get(language) || 0) + n);
  }
  return {
    byRepos: languagesByRepos(sources),
    byBytes: [...bytes].map(([language, n]) => ({ language, bytes: n })).sort((a, b) => b.bytes - a.bytes),
    detailedRepos: detailed.length,
  };
}
