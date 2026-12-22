/**
 * @file The current config when reconfiguring: which of its choices still apply to what is being configured,
 * and the links that refill the first page. Pure functions; state.js and main.js use them.
 */

import { targetUrl } from '../shared/targets.js';

/**
 * Case-insensitive equality of GitHub names.
 * @param {string} a - Name.
 * @param {string} b - Name.
 * @returns {boolean} True when they name the same account or repository.
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/**
 * The current config when it is about the same target, so that its choices are shown again. A group of listed
 * repositories matches any other list, so repositories can be added or removed while keeping the choices.
 * @param {object | null} saved - Normalized current config (data.json `config`), or null.
 * @param {object} target - Target being configured.
 * @returns {object | null} `saved`, or null to start from the recommendations.
 */
export function savedFor(saved, target) {
  const s = saved?.target;
  if (!s || s.kind !== target.kind) return null;
  if (target.kind === 'repo') return same(s.repo, target.repo) ? saved : null;
  if (target.kind === 'user') return same(s.login, target.login) ? saved : null;
  return Boolean(s.org) === Boolean(target.org) && (!s.org || same(s.org, target.org)) ? saved : null;
}

/**
 * Per-repository sections to write in the config. Repositories whose sections are shown on the page are written
 * only when the choice differs from the recommended one (the others follow their detection at each build);
 * repositories not shown keep the choice of the current config; repositories out of the group are dropped, unless the list is made
 * again at each build: they can come back.
 * @param {Record<string, string[]> | null | undefined} saved - repoSections of the current config.
 * @param {{repo: string, picked: string[], recommended: string[]}[]} shown - Repositories whose sections are shown.
 * @param {object} target - Group target being written.
 * @returns {Record<string, string[]>} repoSections of the new config.
 */
export function mergeRepoSections(saved, shown, target) {
  const has = (list, repo) => (list || []).some((r) => same(r, repo));
  const inGroup = (repo) => target.top || (target.repos ? has(target.repos, repo) : !has(target.exclude, repo));
  const kept = Object.entries(saved || {}).filter(([repo]) => !shown.some((m) => same(m.repo, repo)));
  const changed = shown.filter((m) => m.picked.join() !== m.recommended.join()).map((m) => [m.repo, m.picked]);
  return Object.fromEntries([...kept, ...changed].filter(([repo]) => inGroup(repo)));
}

/**
 * Links to fill the first page with when reconfiguring.
 * @param {object | null} saved - Current config, or null.
 * @returns {string[]} One link per field: the profile that repositories were picked from, or each repository.
 */
export function linksOf(saved) {
  if (!saved) return [''];
  const { target, settings } = saved;
  if (settings?.account) return [`https://github.com/${settings.account}`];
  return target.repos ? target.repos.map((r) => `https://github.com/${r}`) : [targetUrl(target)];
}
