/**
 * @file Analysis context: everything an analyzer may need, loaded lazily and at most once.
 *
 * Analyzers never call git or the API for shared data themselves: they ask the context (ctx.commits(),
 * ctx.pulls()…), which loads the data the first time and caches it. A section that is not selected
 * therefore costs nothing, and two sections needing the pull requests share one download.
 */

import { listFiles, listTags, readText, fileSize } from './git.js';
import { readCommitDetails } from './commit-details.js';
import { readCommits } from './gitlog.js';
import { createIdentities, isBot } from './identities.js';
import { fileHistories } from './history.js';
import { readItemFacts } from './item-facts.js';
import { createPeriod } from '../../site/js/shared/period.js';
import { isIgnoredPath } from '../../site/js/shared/languages.js';

/**
 * Wraps an async or sync loader so that it runs once and then returns the cached result.
 * @template T
 * @param {() => T} load - Loader.
 * @returns {() => T} Memoized loader.
 */
export function once(load) {
  let done = false;
  let value;
  return () => {
    if (!done) {
      value = load();
      done = true;
    }
    return value;
  };
}

/** API commits read to link git authors to GitHub accounts (100 per call): for one repository, and per group member. */
export const IDENTITY_SAMPLE = { repo: 3000, member: 500 };

/** Authors still unknown after that whose account is asked to the API, one call each, most commits first. */
const MAX_LOOKUPS = 10;

/**
 * Asks GitHub who wrote a commit of each author that is still unknown: their commits are older than the sample.
 * @param {object} gh - GitHub client.
 * @param {string} repo - "owner/name".
 * @param {object} ids - Identities, completed in place.
 * @param {object[]} commits - Parsed commits.
 * @returns {Promise<void>} Resolves once learned.
 */
async function lookUpAuthors(gh, repo, ids, commits) {
  const unknown = new Map();
  for (const c of commits) {
    if (ids.loginOf(c.name, c.email)) continue;
    const entry = unknown.get(c.email) || unknown.set(c.email, { sha: c.sha, commits: 0 }).get(c.email);
    entry.commits++;
  }
  const top = [...unknown.values()].sort((a, b) => b.commits - a.commits).slice(0, MAX_LOOKUPS);
  const found = await Promise.all(top.map(({ sha }) => gh.rest(`/repos/${repo}/commits/${sha}`).catch(() => null)));
  ids.learn(found.filter(Boolean));
  ids.learnGit(commits);
}

/**
 * Creates the context of a repository target.
 * @param {{config: object, dir: string, gh: object, repoInfo: object, repo?: string, ids?: object}} options - Normalized config,
 *   clone folder, GitHub client, the already fetched GET /repos/{repo} response, and the repository ("owner/name";
 *   defaults to the config target, set for each repository of a group, which also reads fewer API commits), and the
 *   identities shared by a group.
 * @returns {object} The context (see docs/analyzers.md for the full list of members).
 */
export function createRepoContext({ config, dir, gh, repoInfo, repo = config.target.repo, ids = createIdentities() }) {
  const { limits, settings } = config;

  const sample = config.target.kind === 'group' ? IDENTITY_SAMPLE.member : IDENTITY_SAMPLE.repo;
  const apiCommits = once(() => gh.rest(`/repos/${repo}/commits?per_page=100`, { all: true, maxItems: Math.min(limits.commits, sample) }));
  const files = once(() => listFiles(dir));
  const ownFiles = once(() => files().filter((p) => !isIgnoredPath(p)));

  const history = once(() => readCommits(dir, limits.commits));
  const teach = once(async () => {
    ids.learn(await apiCommits());
    ids.learnGit(history());
    await lookUpAuthors(gh, repo, ids, history());
  });
  ids.teachers.push(teach);

  const inOrder = once(async () => { // as git walks them, which the renames of files need
    await Promise.allSettled(ids.teachers.map((t) => t())); // a repository that cannot be read must not stop the others
    await teach();
    return history().map((c) => ({ ...c, login: ids.resolve(c.name, c.email) }));
  });

  const commits = once(async () => [...await inOrder()].sort((a, b) => b.time - a.time)); // a rebase or an import mixes the dates of writing

  const histories = once(async () => fileHistories(await inOrder()));

  const pulls = once(async () => (await gh.rest(`/repos/${repo}/pulls?state=all&per_page=100`, { all: true, maxItems: limits.pulls }))
    .map((p) => ({ ...p, login: ids.fromApiUser(p.user) })));

  const issues = once(async () => (await gh.rest(`/repos/${repo}/issues?state=all&per_page=100`, { all: true, maxItems: limits.issues }))
    .filter((i) => !i.pull_request) // this endpoint also returns pull requests
    .map((i) => ({ ...i, login: ids.fromApiUser(i.user) })));

  /**
   * Whether a person should be left out of rankings (bots, when settings.hideBots).
   * @param {string} login - Person identifier.
   * @returns {boolean} True to hide.
   */
  const hidden = (login) => settings.hideBots && Boolean(ids.people[login]?.bot ?? isBot(login));

  return {
    kind: 'repo', repo, dir, gh, settings, limits, repoInfo, period: createPeriod(settings),
    files, ownFiles, commits, histories, pulls, issues, hidden, tags: once(() => listTags(dir)),
    commitDetails: once(() => readCommitDetails(dir, limits.commits)), itemFacts: once(() => readItemFacts({ gh, repo, limits, seen: ids.fromApiUser })),
    people: ids.people, seen: ids.fromApiUser,
    readText: (rel) => readText(dir, rel),
    fileSize: (rel) => fileSize(dir, rel),
  };
}

/**
 * Creates the context of a user (profile) target, or of the account a group was made from.
 * @param {{config: object, gh: object, user: object}} options - Normalized config, GitHub client and the
 *   already fetched GET /users/{login} response.
 * @returns {object} The context.
 */
export function createUserContext({ config, gh, user }) {
  const { login } = user;
  const repos = once(async () => {
    const all = await gh.rest(`/users/${login}/repos?type=owner&sort=pushed&per_page=100`, { all: true, maxItems: config.limits.repos });
    return all.map((r) => ({
      name: r.name, full: r.full_name, url: r.html_url, description: r.description, fork: r.fork, archived: r.archived,
      language: r.language, stars: r.stargazers_count, forks: r.forks_count, pushed: r.pushed_at, created: r.created_at, topics: r.topics || [],
    }));
  });
  return { kind: 'user', login, gh, user, settings: config.settings, limits: config.limits, period: createPeriod(config.settings), repos };
}
