/**
 * @file Navigation of the dashboard: which tabs exist and which one a URL hash opens. Pure functions.
 *
 * Group-wide sections are tabs. The sections about the account of a group (entries with `tab: 'profile'`) are one page,
 * "Profile". The sections of one repository (entries with a `repo`) are gathered in the last
 * tab, "By repository": pick a repository, then one of its sub-pages. A hash names a section (#code,
 * #code--owner--name) or the whole tab (#by-repository).
 */

import { baseName, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { sectionInfo } from '../shared/sections.js';

/** Hash and id of the "By repository" tab. */
export const BY_REPO = 'by-repository';

/**
 * Sections shown together on the page of a section.
 * @param {object[]} sections - data.sections.
 * @param {object} section - Open section.
 * @returns {object[]} Those of the same `tab`, or the section alone.
 */
export const onPage = (sections, section) => (section.tab ? sections.filter((s) => s.tab === section.tab) : [section]);

/**
 * Unique key of a section entry, used for its element and the URL hash.
 * @param {object} section - Entry of data.sections.
 * @returns {string} The key.
 */
export const keyOf = (section) => section.key || section.id;

/**
 * What to show for a URL hash.
 * @param {object[]} sections - data.sections.
 * @param {string} hash - Hash without "#".
 * @returns {{tab: string, section: object | undefined}} Open tab and its section; the first tab by default.
 */
export function resolveHash(sections, hash) {
  const section = hash === BY_REPO ? sections.find((s) => s.repo) : sections.find((s) => keyOf(s) === hash || s.tab === hash);
  const current = section || sections.find((s) => !s.repo) || sections[0];
  return { tab: current?.repo ? BY_REPO : current && (current.tab || keyOf(current)), section: current };
}

/**
 * Section shown after switching to another repository: the same sub-page when that repository has it.
 * @param {object[]} sections - data.sections.
 * @param {string} repo - Repository to switch to.
 * @param {string} id - Section id shown now.
 * @returns {object} Section entry.
 */
export const sameSection = (sections, repo, id) => sections.find((s) => s.repo === repo && s.id === id) || sections.find((s) => s.repo === repo);

/**
 * Hash of the page of a repository, for links from other sections.
 * @param {object[]} sections - data.sections.
 * @param {string} repo - "owner/name".
 * @returns {string | null} For example "#overview--owner--name", or null when the dashboard has no page for it.
 */
export function repoHash(sections, repo) {
  const first = sections.find((s) => s.repo === repo);
  return first ? `#${keyOf(first)}` : null;
}

/**
 * Links of the top bar.
 * @param {object[]} sections - data.sections.
 * @param {string} [tab] - Open tab; none on the Settings page.
 * @returns {string} HTML.
 */
export function tabLinks(sections, tab) {
  const tabs = sections.filter((s) => !s.repo && onPage(sections, s)[0] === s).map((s) => (s.tab ? [s.tab, t('Profile')] : [keyOf(s), t(s.title)]));
  if (sections.some((s) => s.repo)) tabs.push([BY_REPO, t('By repository')]);
  return tabs.map(([key, title]) => `<a href="#${esc(key)}"${key === tab ? ' class="on"' : ''}>${esc(title)}</a>`).join('');
}

/**
 * Keeps the tabs on one line: gets them closer, in two steps, when the window is too narrow. When that is not enough they
 * scroll, with the open one in the middle.
 * @param {HTMLElement} nav - Element holding the tabs.
 * @returns {void}
 */
export function fitTabs(nav) {
  delete nav.dataset.tight;
  for (const step of [1, 2]) if (nav.scrollWidth > nav.clientWidth + 1) nav.dataset.tight = step;
  const [tab, all] = [nav.querySelector('.on'), nav].map((el) => el?.getBoundingClientRect());
  if (tab) nav.scrollLeft += tab.left + tab.width / 2 - all.left - all.width / 2;
}

/**
 * Head of the "By repository" tab: the repositories, then the sub-pages of the open one.
 * @param {object[]} sections - data.sections.
 * @param {object} current - Open section (with a `repo`).
 * @returns {string} HTML.
 */
export function repoNav(sections, current) {
  const repos = [...new Set(sections.filter((s) => s.repo).map((s) => s.repo))];
  const sameOwner = new Set(repos.map((r) => r.split('/')[0])).size === 1;
  const pills = repos.map((r) => `<a class="pick-pill${r === current.repo ? ' on' : ''}" href="#${esc(keyOf(sameSection(sections, r, current.id)))}">${esc(sameOwner ? baseName(r) : r)}</a>`);
  const pages = sections.filter((s) => s.repo === current.repo)
    .map((s) => `<a href="#${esc(keyOf(s))}"${s === current ? ' class="on"' : ''}>${esc(t(sectionInfo(s.id)?.title || s.title))}</a>`);
  return `<nav class="pick-pills" aria-label="${esc(t('Repository'))}">${pills.join('')}</nav><nav class="tabs" aria-label="${esc(current.repo)}">${pages.join('')}</nav>`;
}
