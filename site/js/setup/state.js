/**
 * @file State of the setup page and what it means: the target, the repositories whose sections can be chosen and
 * the config to write. No DOM: the pages draw this state and change it.
 */

import { buildConfig, DEFAULT_LIMITS } from '../shared/config.js';
import { LINK_LISTS } from '../shared/link-lists.js';
import { profileSectionsFor, repoSectionsFor, SECTION_IDS, sectionInfo, sectionsFor, TEAM_SECTIONS } from '../shared/sections.js';
import { DEFAULT_SETTINGS } from '../shared/settings.js';
import { mergeRepoSections, savedFor } from './current.js';
import { MAX_PROBED } from './probe.js';
import { DEFAULT_PICKS, DEFAULT_SPAN } from './ranking.js';

/**
 * State of a page that has read nothing yet.
 * @param {object} data - data.json written by the build, or {} in a local preview.
 * @param {string} timezone - Time zone of the browser.
 * @returns {object} `host`, `errors`, `saved` (current config) and `settings` last for the whole visit; the rest is
 *   about the analyzed links, see resetTarget().
 */
export function createState(data, timezone) {
  const saved = data.config || null;
  const state = {
    host: data.host || { repo: null, branch: 'main' }, errors: data.errors || [], saved,
    settings: saved ? { ...DEFAULT_SETTINGS, ...saved.settings } : { ...DEFAULT_SETTINGS, timezone },
  };
  return resetTarget(state);
}

/**
 * Forgets what was read and chosen about the previous links.
 * @param {object} state - Page state, changed in place.
 * @returns {object} The same state, with:
 *   `target` (parsed links), `account` (accountFacts(), for a profile), `own` (its repositories, once read), `scope` ('pick', 'top', 'group' or 'profile' for an
 *   account, 'list' for repository links, 'repo' for one), `repos` (rows to tick), `ticked` (Set of names),
 *   `top` (most active repositories to take), `estimated`, `notice`, `detections` (Map: repository -> {detection},
 *   {error} or {loading}), `chosen` (Map: repository -> section ids), `sections` (general ones, null: recommended),
 *   `profile` (those of the Profile page, null: all) and `detection` (single repository).
 */
export function resetTarget(state) {
  return Object.assign(state, {
    target: null, account: null, own: null, scope: null, repos: [], ticked: new Set(), top: { count: DEFAULT_PICKS, days: DEFAULT_SPAN },
    estimated: false, notice: '', detections: new Map(), chosen: new Map(), sections: null, profile: null, detection: null,
  });
}

/**
 * Most repositories that can be ticked: what this page can read one by one for picks, limits.groupRepos otherwise.
 * @param {object} state - Page state.
 * @returns {number} Limit.
 */
export function maxRepos(state) {
  const limit = (state.saved?.limits || DEFAULT_LIMITS).groupRepos;
  return state.scope === 'group' ? limit : Math.min(MAX_PROBED, limit);
}

/**
 * What to show of an account when its links are analyzed: what the current config shows, otherwise the
 * repositories of an organization, or the ones a person works on.
 * @param {object | null} saved - Current config.
 * @param {{login: string, type: string}} account - Facts about the account.
 * @returns {'pick'|'top'|'group'|'profile'} Scope.
 */
export function initialScope(saved, account) {
  const same = (login) => login?.toLowerCase() === account.login.toLowerCase();
  if (same(saved?.target.org)) return 'group';
  if (same(saved?.target.login)) return 'profile';
  if (saved?.target.repos && same(saved.settings.account)) return saved.target.top ? 'top' : 'pick';
  return account.type === 'Organization' ? 'group' : 'pick';
}

/**
 * Target to write in the config, from the scope and the ticked repositories.
 * @param {object} state - Page state.
 * @returns {object | null} Target, or null when no repository is ticked.
 */
export function chosenTarget(state) {
  if (state.scope === 'repo') return state.target;
  if (state.scope === 'profile') return { kind: 'user', login: state.account.login };
  const names = state.repos.map((r) => r.repo);
  if (!state.ticked.size) return null;
  const picked = { kind: 'group', repos: names.filter((n) => state.ticked.has(n)) };
  if (state.scope === 'top') return { ...picked, top: { login: state.account.login, ...state.top } };
  if (state.scope !== 'group') return picked;
  const exclude = names.filter((n) => !state.ticked.has(n));
  return { kind: 'group', org: state.account.login, ...(exclude.length ? { exclude } : {}) };
}

/**
 * Whether the dashboard is about a person.
 * @param {object} state - Page state.
 * @returns {boolean} True for a person, false for an organization or repositories.
 */
export const isPerson = (state) => state.account?.type === 'User';

/**
 * Lists of links the dashboard can have: the music, and for a person what their second screen follows.
 * @param {object} state - Page state.
 * @returns {string[]} Keys of LINK_LISTS.
 */
export const offeredLists = (state) => Object.keys(LINK_LISTS).filter((key) => !LINK_LISTS[key].personal || isPerson(state));

/**
 * Settings to write: a group picked from a profile keeps its name and picture, and only a person follows buddies, accounts and channels.
 * @param {object} state - Page state.
 * @returns {object} Settings.
 */
export const chosenSettings = (state) => ({
  ...state.settings, account: ['pick', 'top'].includes(state.scope) ? state.account.login : null,
  ...Object.fromEntries(Object.keys(LINK_LISTS).filter((key) => !offeredLists(state).includes(key)).map((key) => [key, []])),
});

/**
 * Current config when it is about what is being configured.
 * @param {object} state - Page state.
 * @returns {object | null} The config, or null.
 */
export function currentConfig(state) {
  const target = state.scope === 'group' ? { kind: 'group', org: state.account.login } : chosenTarget(state);
  return target && savedFor(state.saved, target);
}

/**
 * General sections with their state.
 * @param {object} state - Page state.
 * @returns {object[]} Sections of the catalog with `isRecommended` and `on`.
 */
export function generalSections(state) {
  const kind = { repo: 'repo', profile: 'user' }[state.scope] || 'group';
  const ids = state.sections ?? currentConfig(state)?.sections;
  const person = isPerson(state);
  return sectionsFor(kind, state.detection).filter((s) => !person || !TEAM_SECTIONS.includes(s.id)).map((s) => ({ ...s, on: ids ? ids.includes(s.id) : s.isRecommended }));
}

/**
 * Sections of the Profile page, with their state.
 * @param {object} state - Page state.
 * @returns {object[]} Sections of the catalog with `on`; none when the dashboard is not a group made from an account.
 */
export function profileSections(state) {
  if (!state.account || state.scope === 'profile') return [];
  const offered = profileSectionsFor(state.account.type);
  const ids = state.profile ?? currentConfig(state)?.profileSections ?? offered;
  return offered.map((id) => ({ ...sectionInfo(id), on: ids.includes(id) }));
}

const recommendedFor = (detection) => repoSectionsFor(detection).filter((s) => s.isRecommended).map((s) => s.id);

/**
 * Repositories of the section table (see sectionTable() in repos-view.js), within the analyzed ones.
 * @param {object} state - Page state.
 * @returns {object[]} Rows.
 */
export function sectionRows(state) {
  const saved = Object.entries(currentConfig(state)?.repoSections || {});
  return state.repos.filter((r) => state.ticked.has(r.repo)).slice(0, maxRepos(state)).map(({ repo }) => {
    const read = state.detections.get(repo);
    if (!read?.detection) return { repo, status: read?.loading ? 'loading' : read?.error ? 'error' : 'auto', error: read?.error };
    const recommended = recommendedFor(read.detection);
    const chosen = state.chosen.get(repo) || saved.find(([name]) => name.toLowerCase() === repo.toLowerCase())?.[1] || recommended;
    return { repo, status: 'ready', label: read.detection.label, recommended, chosen };
  });
}

/**
 * Config of the current choices. Sections are only listed when they are not the recommended ones: otherwise the dashboard
 * follows the recommendations, and gets the sections added later.
 * @param {object} state - Page state.
 * @returns {object | null} Config, or null when no repository is ticked.
 */
export function chosenConfig(state) {
  const target = chosenTarget(state);
  if (!target) return null;
  const inOrder = (ids) => SECTION_IDS.filter((id) => ids.includes(id));
  const shown = sectionRows(state).filter((r) => r.status === 'ready').map((r) => ({ repo: r.repo, picked: inOrder(r.chosen), recommended: r.recommended }));
  const { type, detectedType } = state.detection || {};
  const [general, profile] = [generalSections(state), profileSections(state)];
  return buildConfig({
    target, projectType: type !== detectedType ? type : null, sections: general.every((s) => s.on === s.isRecommended) ? undefined : general.filter((s) => s.on).map((s) => s.id),
    repoSections: target.kind === 'group' ? mergeRepoSections(currentConfig(state)?.repoSections, shown, target) : {},
    profileSections: profile.every((s) => s.on) ? undefined : profile.filter((s) => s.on).map((s) => s.id),
    settings: chosenSettings(state), limits: state.saved?.limits,
  });
}
