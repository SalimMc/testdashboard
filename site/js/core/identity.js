/**
 * @file Name and picture of a dashboard: the GitHub picture of the profile or organization it is about, or the
 * generic logo for a repository and for a list of repositories. Used in the top bar and as the browser tab icon.
 * Also the name of a project type.
 */

import { PROJECT_TYPES } from '../shared/project-types.js';
import { accountOf, targetLabel } from '../shared/targets.js';
import { $ } from './format.js';
import { count, t } from './i18n.js';

/** Generic logo, next to the pages. */
export const LOGO = 'logo.svg';

/**
 * Picture of a dashboard.
 * @param {object} target - Target.
 * @param {object} [settings] - Settings.
 * @returns {string} Image URL.
 */
export function pictureOf(target, settings) {
  const login = accountOf(target, settings);
  return login ? `https://github.com/${login}.png?size=96` : LOGO;
}

/**
 * Large picture of the account behind a dashboard: the profile or organization it is about, or the owner of its repositories.
 * @param {object} target - Target.
 * @param {object} [settings] - Settings.
 * @returns {string | null} Image URL; null when the repositories belong to several accounts.
 */
export function largePictureOf(target, settings) {
  const owners = new Set((target.repos || [target.repo || '']).map((repo) => repo.split('/')[0].toLowerCase()));
  const login = accountOf(target, settings) || (owners.size === 1 && [...owners][0]);
  return login ? `https://github.com/${login}.png?size=400` : null;
}

/**
 * What a dashboard is about, in the language of the page.
 * @param {object} target - Target.
 * @returns {string} "owner/name", "@login", "@Org repositories" or "3 repositories".
 */
export function labelOf(target) {
  if (target.kind !== 'group') return targetLabel(target);
  return target.org ? t('@{name} repositories', { name: target.org }) : count(target.repos.length, 'repository', 'repositories');
}

/**
 * Title of a dashboard that has none in its settings.
 * @param {object} target - Target.
 * @param {object} [settings] - Settings.
 * @returns {string} The account, or the repositories.
 */
export const defaultTitle = (target, settings) => accountOf(target, settings) || labelOf(target);

/**
 * Shows a picture in the top bar and in the browser tab; the logo comes back if it cannot be loaded.
 * @param {string} src - Image URL.
 * @returns {void}
 */
export function showPicture(src) {
  const image = $('.brand .logo');
  const icon = $('link[rel=icon]');
  const apply = (url) => {
    image.src = url;
    icon.href = url;
  };
  image.onerror = () => {
    image.onerror = null;
    apply(LOGO);
  };
  apply(src);
}

/**
 * Name of a detected project type, in the language of the page.
 * @param {string} label - Label of the detection: a name of the catalog, or "Rust project" when only its main language is known.
 * @returns {string} Text.
 */
export function typeName(label) {
  const language = /^(.+) project$/.exec(label)?.[1];
  return language && !PROJECT_TYPES.some((p) => p.label === label) ? t('{language} project', { language }) : t(label);
}
