/**
 * @file Parsing and validation of dashboard targets.
 *
 * A target is what a dashboard is about:
 *   - a repository:              { kind: 'repo', repo: 'owner/name' }
 *   - a user or organization:    { kind: 'user', login: 'name' }   (its profile)
 *   - a group of repositories:   { kind: 'group', repos: ['owner/a', 'owner/b'] }
 *                             or { kind: 'group', org: 'name', exclude?: ['name/old'] } (every public, non-fork,
 *                                non-archived repository of a user or organization, read again at each build)
 *     with `repos`, top?: { login, count, days } has the list made again at each build: the `count` most active
 *     repositories of an account over `days` days (0: all time); `repos` is then the list to start from
 *
 * This module is shared: it runs in the browser (setup page) and in Node (build), so it must only use
 * standard JavaScript, no DOM and no Node built-ins.
 */

/** GitHub login rules: 1 to 39 letters, digits or single hyphens, not starting with a hyphen. */
export const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/** GitHub repository name rules: 1 to 100 letters, digits, dots, hyphens or underscores, never "." or "..". */
export const REPO_NAME_RE = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;

/**
 * Checks that a string is a valid "owner/name" repository identifier.
 * The check is strict on purpose: the value ends up in git and API URLs.
 * @param {string} full - Candidate "owner/name".
 * @returns {boolean} True when both parts follow GitHub's naming rules.
 */
export function isRepoFullName(full) {
  if (typeof full !== 'string') return false;
  const parts = full.split('/');
  return parts.length === 2 && LOGIN_RE.test(parts[0]) && REPO_NAME_RE.test(parts[1]);
}

/**
 * Turns what a person typed into a target.
 * Accepted forms: a github.com URL (with or without scheme, "www." or trailing path such as /tree/main),
 * "owner/name", "@login" or a bare "login".
 * @param {string} input - Free text typed in the setup page or written in the config.
 * @returns {{kind: 'repo', repo: string} | {kind: 'user', login: string} | null} The target, or null if unusable.
 */
export function parseTarget(input) {
  if (typeof input !== 'string') return null;
  let text = input.trim().replace(/^@/, '');
  text = text.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\/?/i, '');
  text = text.replace(/\.git$/i, '').replace(/[?#].*$/, '');
  const parts = text.split('/').filter(Boolean);
  if (parts.length > 1 && parts[0].toLowerCase() === 'orgs') parts.splice(0, parts.length, parts[1]); // github.com/orgs/name/repositories
  if (parts.length === 0) return null;
  if (parts.length === 1) return LOGIN_RE.test(parts[0]) ? { kind: 'user', login: parts[0] } : null;
  const repo = `${parts[0]}/${parts[1]}`;
  return isRepoFullName(repo) ? { kind: 'repo', repo } : null;
}

/**
 * Turns several links or names (separated by spaces, commas or new lines) into one target: a single
 * repository or profile stays as is, several repositories become a group.
 * @param {string} input - Free text typed in the setup page.
 * @returns {object | null} The target, or null when an entry is unusable or profiles are mixed with others.
 */
export function parseTargets(input) {
  const entries = String(input ?? '').split(/[\s,]+/).filter(Boolean).map(parseTarget);
  if (!entries.length || entries.includes(null)) return null;
  if (entries.length === 1) return entries[0];
  if (entries.some((t) => t.kind !== 'repo')) return null;
  return normalizeGroup({ kind: 'group', repos: entries.map((t) => t.repo) });
}

/**
 * Validates the list made again at each build.
 * @param {unknown} top - `top` of a group target.
 * @returns {boolean} True when it is absent or valid.
 */
const isTop = (top) => top === undefined || (LOGIN_RE.test(top?.login || '') && Number.isInteger(top.count) && top.count > 0 && Number.isInteger(top.days) && top.days >= 0 && top.days <= 36500);

/**
 * Validates a group target, removing duplicates (names compared without case, like GitHub does).
 * @param {unknown} raw - Candidate group target.
 * @returns {object | null} { kind: 'group', repos, top? } or { kind: 'group', org, exclude }, or null when invalid.
 */
export function normalizeGroup(raw) {
  if (raw?.kind !== 'group') return null;
  const unique = (list) => [...new Map(list.map((r) => [r.toLowerCase(), r])).values()];
  if (typeof raw.org === 'string') {
    const exclude = raw.exclude ?? [];
    if (raw.repos !== undefined || raw.top !== undefined || !LOGIN_RE.test(raw.org) || !Array.isArray(exclude) || !exclude.every(isRepoFullName)) return null;
    return exclude.length ? { kind: 'group', org: raw.org, exclude: unique(exclude) } : { kind: 'group', org: raw.org };
  }
  if (!Array.isArray(raw.repos) || !raw.repos.length || !raw.repos.every(isRepoFullName) || raw.exclude !== undefined || !isTop(raw.top)) return null;
  const { login, count, days } = raw.top || {};
  return { kind: 'group', repos: unique(raw.repos), ...(raw.top ? { top: { login, count, days } } : {}) };
}

/**
 * Whether a repository of an organization group joins it: not a fork, not archived and not empty.
 * @param {{fork: boolean, archived: boolean, size: number}} repo - Repository from GET /users/{login}/repos.
 * @returns {boolean} True when it is analyzed.
 */
export const isGroupCandidate = (repo) => !repo.fork && !repo.archived && repo.size > 0;

/**
 * Account a dashboard is about.
 * @param {object} target - Target.
 * @param {{account?: string | null}} [settings] - Settings (`account`: the profile a list of repositories was picked from).
 * @returns {string | null} Login, or null when the dashboard is not about an account.
 */
export const accountOf = (target, settings) => target.login || target.org || (target.kind === 'group' && settings?.account) || null;

/**
 * Short human label of a target, used in titles.
 * @param {{kind: string, repo?: string, login?: string, org?: string, repos?: string[]}} target - A valid target.
 * @returns {string} "owner/name" (also for a group of one), "@login", "@org repositories" or "N repositories".
 */
export function targetLabel(target) {
  if (target.kind === 'repo') return target.repo;
  if (target.kind === 'user') return `@${target.login}`;
  if (target.org) return `@${target.org} repositories`;
  return target.repos.length === 1 ? target.repos[0] : `${target.repos.length} repositories`;
}

/**
 * URL of a target on github.com.
 * @param {{kind: string, repo?: string, login?: string, org?: string, repos?: string[]}} target - A valid target.
 * @returns {string} The https URL of the repository, the profile, or the owner of a group.
 */
export function targetUrl(target) {
  if (target.kind === 'repo') return `https://github.com/${target.repo}`;
  if (target.kind === 'user') return `https://github.com/${target.login}`;
  return `https://github.com/${target.org || target.repos[0].split('/')[0]}`;
}
