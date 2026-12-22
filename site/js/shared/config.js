/**
 * @file The dashboard.config.json format: defaults, validation and creation.
 *
 * The config is the only file a dashboard repository holds besides its workflows. The setup page writes it
 * with buildConfig(), the build reads it with normalizeConfig(). Full reference: docs/configuration.md.
 * Shared between the browser and Node: standard JavaScript only.
 */

import { PROJECT_TYPE_IDS } from './project-types.js';
import { fitsTarget, isPerRepo, PROFILE_SECTIONS, sectionInfo, SECTIONS } from './sections.js';
import { DEFAULT_SETTINGS, readSettings } from './settings.js';
import { isRepoFullName, LOGIN_RE, normalizeGroup, parseTarget } from './targets.js';

/** Name of the config file at the root of a dashboard repository. */
export const CONFIG_FILE = 'dashboard.config.json';

/**
 * Folder of saved configs, next to CONFIG_FILE. The setup page saves each new config there as a new dated file,
 * because GitHub can open its editor with content filled in only for a new file; the build uses the newest one.
 */
export const CONFIG_DIR = 'dashboard-configs';

/** Current version of the config format. A breaking change of the format means a new major engine tag. */
export const CONFIG_VERSION = 1;

/** Default limits, chosen so that a large repository still builds in a few minutes. */
export const DEFAULT_LIMITS = Object.freeze({ commits: 20000, pulls: 1000, issues: 1000, repoSizeMb: 1500, repos: 300, groupRepos: 20 });

/**
 * Reads the target of a raw config, accepting both the object form and a plain string.
 * @param {unknown} raw - The `target` value of the file.
 * @param {string[]} errors - Receives a message when the target is invalid.
 * @returns {object | null} The validated target.
 */
function readTarget(raw, errors) {
  const target = typeof raw === 'string' ? parseTarget(raw)
    : raw?.kind === 'repo' && isRepoFullName(raw.repo) ? { kind: 'repo', repo: raw.repo }
      : raw?.kind === 'user' && LOGIN_RE.test(raw.login || '') ? { kind: 'user', login: raw.login } : normalizeGroup(raw);
  if (!target) {
    errors.push('"target" must be {"kind": "repo", "repo": "owner/name"}, {"kind": "user", "login": "name"}, '
      + '{"kind": "group", "repos": ["owner/a", "owner/b"], "top": {"login": "name", "count": 10, "days": 90}} ("top" is optional) or {"kind": "group", "org": "name", "exclude": [...]}.');
  }
  return target;
}

/**
 * Reads the section list, keeping only ids that exist for the target kind.
 * @param {unknown} raw - The `sections` value of the file.
 * @param {string | undefined} kind - Target kind.
 * @param {string[]} errors - Receives a message per invalid entry.
 * @returns {string[] | null} Section ids, or null to use the recommended ones.
 */
function readSections(raw, kind, errors) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) {
    errors.push('"sections" must be a list of section ids.');
    return null;
  }
  const ok = [];
  for (const id of raw) {
    const info = sectionInfo(id);
    if (!info) errors.push(`Unknown section "${id}".`);
    else if (kind && !fitsTarget(info, kind)) errors.push(`Section "${id}" is for ${info.target} targets, not ${kind} targets.`);
    else if (!ok.includes(id)) ok.push(id);
  }
  return ok;
}

/**
 * Reads the sections of each repository of a group: repository -> ids of the sections of its own page.
 * @param {unknown} raw - The `repoSections` value of the file.
 * @param {string | undefined} kind - Target kind (the key is only allowed for groups).
 * @param {string[]} errors - Receives a message per invalid entry.
 * @returns {Record<string, string[]> | null} The validated map, or null when absent (recommended sections are used).
 */
function readRepoSections(raw, kind, errors) {
  if (raw == null) return null;
  if (kind !== 'group' || typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push('"repoSections" must be an object {"owner/name": ["screens", …]} and is only used by group targets.');
    return null;
  }
  const out = {};
  for (const [repo, ids] of Object.entries(raw)) {
    if (!isRepoFullName(repo) || !Array.isArray(ids)) errors.push(`"repoSections" entry "${repo}" must map a repository to a list of section ids.`);
    else if (ids.some((id) => !isPerRepo(sectionInfo(id)))) errors.push(`"repoSections.${repo}" may only list ${perRepoIds().join(', ')}.`);
    else out[repo] = [...new Set(ids)];
  }
  return out;
}

/**
 * Ids of the sections a repository of a group can have, for messages.
 * @returns {string[]} Section ids.
 */
const perRepoIds = () => SECTIONS.filter(isPerRepo).map((x) => x.id);

/**
 * Reads the sections of the Profile page of a group made from an account.
 * @param {unknown} raw - The `profileSections` value of the file.
 * @param {string | undefined} kind - Target kind (the key is only allowed for groups).
 * @param {string[]} errors - Receives a message when it is invalid.
 * @returns {string[] | null} Section ids, or null when absent (all of them are used).
 */
function readProfileSections(raw, kind, errors) {
  if (raw == null) return null;
  if (kind !== 'group' || !Array.isArray(raw) || raw.some((id) => !PROFILE_SECTIONS.includes(id))) {
    errors.push(`"profileSections" must be a list with any of ${PROFILE_SECTIONS.join(', ')}, and is only used by group targets.`);
    return null;
  }
  return [...new Set(raw)];
}

/**
 * Merges numeric overrides into defaults, rejecting anything that is not a positive integer.
 * @param {Record<string, number>} defaults - Default values.
 * @param {unknown} raw - Overrides from the file.
 * @param {string} name - Key of the object in the file, for messages.
 * @param {string[]} errors - Receives a message per invalid value.
 * @returns {Record<string, number>} The merged values.
 */
function readLimits(defaults, raw, name, errors) {
  const out = { ...defaults };
  for (const [key, value] of Object.entries(raw || {})) {
    if (!(key in defaults)) errors.push(`Unknown key "${name}.${key}".`);
    else if (!Number.isInteger(value) || value <= 0) errors.push(`"${name}.${key}" must be a positive integer.`);
    else out[key] = value;
  }
  return out;
}

/**
 * Validates a parsed config file and fills in every default.
 * @param {unknown} raw - The parsed JSON of dashboard.config.json.
 * @returns {{ok: boolean, errors: string[], config: object | null}} The normalized config when ok.
 */
export function normalizeConfig(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['The config must be a JSON object.'], config: null };
  }
  if (raw.version !== undefined && raw.version !== CONFIG_VERSION) errors.push(`Unsupported "version" ${raw.version}, expected ${CONFIG_VERSION}.`);
  const target = readTarget(raw.target, errors);
  if (raw.projectType != null && !PROJECT_TYPE_IDS.includes(raw.projectType)) errors.push(`Unknown "projectType" "${raw.projectType}".`);
  const sections = readSections(raw.sections, target?.kind, errors);
  const repoSections = readRepoSections(raw.repoSections, target?.kind, errors);
  const profileSections = readProfileSections(raw.profileSections, target?.kind, errors);
  const settings = readSettings(raw.settings, errors);
  const limits = readLimits(DEFAULT_LIMITS, raw.limits, 'limits', errors);
  if (errors.length) return { ok: false, errors, config: null };
  return { ok: true, errors, config: { version: CONFIG_VERSION, target, projectType: raw.projectType ?? null, sections, repoSections, profileSections, settings, limits } };
}

/**
 * Creates the config object written by the setup page, with a stable key order and no default noise.
 * @param {{target: object, projectType?: string | null, sections?: string[], repoSections?: Record<string, string[]>,
 *   profileSections?: string[], settings?: object, limits?: object}} choices - What the person picked (`repoSections` and `profileSections` for groups only, when they
 *   are not the recommended ones); `limits`
 *   of the current config are kept when reconfiguring (the setup page has no field for them).
 * @returns {object} A config object that normalizeConfig() accepts.
 */
export function buildConfig({ target, projectType = null, sections, repoSections, profileSections, settings = {}, limits = {} }) {
  const config = { version: CONFIG_VERSION, target };
  if (projectType) config.projectType = projectType;
  if (sections) config.sections = [...sections];
  if (repoSections && Object.keys(repoSections).length) config.repoSections = repoSections;
  if (profileSections) config.profileSections = [...profileSections];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); // some are lists
  const kept = Object.fromEntries(Object.entries(settings).filter(([k, v]) => v != null && v !== '' && !same(v, DEFAULT_SETTINGS[k])));
  if (Object.keys(kept).length) config.settings = kept;
  const changed = Object.fromEntries(Object.entries(limits).filter(([k, v]) => v !== DEFAULT_LIMITS[k]));
  if (Object.keys(changed).length) config.limits = changed;
  return config;
}

/**
 * Name of a saved config file in CONFIG_DIR: the UTC time, so that names sort in time order.
 * @param {Date} date - When it is saved.
 * @returns {string} E.g. "2026-12-12T10-30-05Z.json".
 */
export const savedConfigName = (date) => `${date.toISOString().slice(0, 19).replace(/:/g, '-')}Z.json`;

/**
 * Link that opens GitHub's "new file" editor with the config already filled in, as a new file of CONFIG_DIR:
 * the person only has to click "Commit changes", even when a config already exists.
 * @param {string} repo - "owner/name" of the dashboard repository.
 * @param {string} branch - Branch to commit to.
 * @param {string} content - File content.
 * @param {Date} [date] - Save time, which names the file.
 * @returns {string} The github.com URL.
 */
export function newFileUrl(repo, branch, content, date = new Date()) {
  const params = new URLSearchParams({ filename: savedConfigName(date), value: content });
  return `https://github.com/${repo}/new/${encodeURIComponent(branch)}/${CONFIG_DIR}?${params}`;
}
