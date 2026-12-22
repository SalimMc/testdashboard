/**
 * @file Context of a group of repositories: the repository contexts of every member, merged so that the
 * group-wide sections (contributors, activity, pull requests, issues, code, trends) run unchanged on it.
 *
 * Merging rules:
 *   - paths are prefixed with the repository: "owner/name/src/a.kt" (files, commits, histories, readText);
 *   - commits, pull requests and issues of every repository are concatenated, newest first, and carry `repo`;
 *   - people are the union of the identities of every repository (same GitHub login = same person);
 *   - repoInfo sums stars, forks and watchers and keeps the oldest creation date.
 * `parts` keeps each member's own context and detection for the per-repository sections and "Projects".
 */

import { once } from './context.js';
import { fileHistories } from './history.js';
import { createPeriod } from '../../site/js/shared/period.js';
import { unix } from './time.js';

/**
 * Sorts objects newest first by an ISO date field.
 * @param {object[]} list - Items.
 * @param {string} field - Date field.
 * @returns {object[]} The same items, sorted.
 */
const newestFirst = (list, field) => list.sort((a, b) => unix(b[field]) - unix(a[field]));

/**
 * Finds the member owning a prefixed path and the path inside it.
 * @param {{repo: string, ctx: object}[]} parts - Members.
 * @param {string} path - "owner/name/rest".
 * @returns {{part: object, rel: string} | null} The member and the path relative to its clone, or null.
 */
export function splitGroupPath(parts, path) {
  const part = parts.find((p) => path.startsWith(`${p.repo}/`));
  return part ? { part, rel: path.slice(part.repo.length + 1) } : null;
}

/**
 * Sums the repository facts of the members, for the Trends snapshot.
 * @param {object[]} infos - GET /repos responses.
 * @returns {{stargazers_count: number, forks_count: number, subscribers_count: number, created_at: string}} Group facts.
 */
export function groupInfo(infos) {
  const sum = (key) => infos.reduce((n, i) => n + (i[key] || 0), 0);
  const created = infos.map((i) => i.created_at).filter(Boolean).sort()[0] || new Date().toISOString();
  return { stargazers_count: sum('stargazers_count'), forks_count: sum('forks_count'), subscribers_count: sum('subscribers_count'), created_at: created };
}

/**
 * Creates the context of a group.
 * @param {{config: object, gh: object, parts: {repo: string, ctx: object, detection: object}[]}} options - Normalized
 *   config, GitHub client and the prepared members (scripts/lib/repo-target.js).
 * @returns {object} The context: the members of a repository context (docs/analyzers.md) plus `parts`.
 */
export function createGroupContext({ config, gh, parts }) {
  const prefixed = (pick) => once(() => parts.flatMap((p) => pick(p.ctx).map((path) => `${p.repo}/${path}`)));
  const merged = (load, field) => once(async () => newestFirst((await Promise.all(parts.map(async (p) => (await load(p.ctx))
    .map((item) => ({ ...item, repo: p.repo }))))).flat(), field));

  const commits = once(async () => {
    const all = await Promise.all(parts.map(async (p) => (await p.ctx.commits())
      .map((c) => ({ ...c, repo: p.repo, files: c.files.map((f) => ({ ...f, path: `${p.repo}/${f.path}` })) }))));
    return all.flat().sort((a, b) => b.time - a.time);
  });
  const within = (read) => (path) => {
    const hit = splitGroupPath(parts, path);
    return hit ? read(hit.part.ctx, hit.rel) : null;
  };

  return {
    kind: 'group', repo: null, gh, parts, settings: config.settings, limits: config.limits, period: createPeriod(config.settings),
    repoInfo: groupInfo(parts.map((p) => p.ctx.repoInfo)),
    files: prefixed((ctx) => ctx.files()),
    ownFiles: prefixed((ctx) => ctx.ownFiles()),
    commits,
    histories: once(async () => fileHistories(await commits())),
    pulls: merged((ctx) => ctx.pulls(), 'created_at'),
    issues: merged((ctx) => ctx.issues(), 'created_at'),
    commitDetails: once(async () => new Map((await Promise.all(parts.map((p) => p.ctx.commitDetails()))).flatMap((details) => [...details]))),
    itemFacts: once(async () => {
      const all = await Promise.all(parts.map((p) => p.ctx.itemFacts()));
      const tagged = (field) => all.flatMap((f, i) => f[field].map((item) => ({ ...item, repo: parts[i].repo })));
      return all.every(Boolean) ? { pulls: tagged('pulls'), issues: tagged('issues') } : null; // records of a part of the members would be wrong
    }),
    hidden: (login) => parts.some((p) => p.ctx.hidden(login)),
    get people() {
      return Object.assign({}, ...parts.map((p) => p.ctx.people));
    },
    readText: within((ctx, rel) => ctx.readText(rel)),
    fileSize: within((ctx, rel) => ctx.fileSize(rel)),
  };
}
