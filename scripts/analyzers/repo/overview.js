/**
 * @file "Overview" section: repository facts, totals and languages.
 *
 * Output (data.json → sections[].data):
 *   { description, homepage, license, topics: [string], stars, forks, watchers, defaultBranch, created, pushed,
 *     archived, totals: { commits, contributors, files, openPulls, openIssues }, firstCommit: unix | null,
 *     languages: [{ language, bytes }] }
 */

/**
 * Builds the overview.
 * @param {object} ctx - Repository context (scripts/lib/context.js).
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const info = ctx.repoInfo;
  const [commits, pulls, issues, languages] = await Promise.all([
    ctx.commits(), ctx.pulls(), ctx.issues(), ctx.gh.rest(`/repos/${ctx.repo}/languages`),
  ]);
  const contributors = new Set(commits.map((c) => c.login).filter((l) => !ctx.hidden(l)));
  return {
    description: info.description,
    homepage: info.homepage || null,
    license: info.license?.spdx_id && info.license.spdx_id !== 'NOASSERTION' ? info.license.spdx_id : null,
    topics: info.topics || [],
    stars: info.stargazers_count,
    forks: info.forks_count,
    watchers: info.subscribers_count ?? info.watchers_count,
    defaultBranch: info.default_branch,
    created: info.created_at,
    pushed: info.pushed_at,
    archived: info.archived,
    totals: {
      commits: commits.length,
      contributors: contributors.size,
      files: ctx.ownFiles().length,
      openPulls: pulls.filter((p) => p.state === 'open').length,
      openIssues: issues.filter((i) => i.state === 'open').length,
    },
    firstCommit: commits.length ? commits[commits.length - 1].time : null,
    languages: Object.entries(languages).map(([language, bytes]) => ({ language, bytes })),
  };
}
