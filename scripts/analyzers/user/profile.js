/**
 * @file "Profile" section: who the user or organization is, and totals over their repositories.
 *
 * Output:
 *   { login, name, type: "User"|"Organization", avatar, url, bio, company, location, blog, created,
 *     followers, following, publicRepos, totals: { stars, forks, sources, forked, archived } }
 */

/**
 * Sums stars and forks over the owned repositories.
 * @param {object[]} repos - Repositories from the user context.
 * @returns {{stars: number, forks: number, sources: number, forked: number, archived: number}} Totals.
 */
export function repoTotals(repos) {
  return {
    stars: repos.reduce((n, r) => n + r.stars, 0),
    forks: repos.reduce((n, r) => n + r.forks, 0),
    sources: repos.filter((r) => !r.fork).length,
    forked: repos.filter((r) => r.fork).length,
    archived: repos.filter((r) => r.archived).length,
  };
}

/**
 * Builds the profile section.
 * @param {object} ctx - User context (scripts/lib/context.js).
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const u = ctx.user;
  return {
    login: u.login, name: u.name || u.login, type: u.type, avatar: u.avatar_url, url: u.html_url,
    bio: u.bio, company: u.company, location: u.location, blog: u.blog || null, created: u.created_at,
    followers: u.followers, following: u.following, publicRepos: u.public_repos,
    totals: repoTotals(await ctx.repos()),
  };
}
