/**
 * @file Filters of a section: selectors by repository or by person, and the bar at the top of the page that filters everything
 * under it.
 */

import { $$, baseName, esc } from './format.js';
import { t } from './i18n.js';
import { nameOf } from './ui.js';

/** Filters chosen in each section, kept when the page is drawn again (theme, language, new data). */
const chosen = new Map();

/**
 * A filter.
 * @param {string} id - Id of the selector.
 * @param {string} all - Text of the first option, which filters nothing.
 * @param {[string, string][]} options - [value, text].
 * @param {string} [value] - Value chosen.
 * @returns {string} HTML.
 */
export const filterSelect = (id, all, options, value = '') => `<select id="${id}" aria-label="${esc(all)}"><option value="">${esc(all)}</option>${options
  .map(([key, text]) => `<option value="${esc(key)}"${key === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;

/**
 * Filter by repository.
 * @param {string} id - Id of the selector.
 * @param {object} page - Page context (`repos`: those of the group).
 * @param {string} [value] - Repository chosen.
 * @returns {string} HTML; empty when there is nothing to choose.
 */
export const repoFilter = (id, page, value) => (page.repos?.length > 1 ? filterSelect(id, t('All repositories'), page.repos.map((r) => [r, baseName(r)]), value) : '');

/**
 * Bar of the filters of a section: the repository, "only mine" on the dashboard of a person, then those of the section. Wire
 * it with wireFilters().
 * @param {object} page - Page context (`section`, `repos`, `owner`, `people`).
 * @param {{people?: {key: string, all: string, logins: string[]}[], checks?: [string, string][], end?: string}} [own] - Filters by person, check
 *   boxes [key, text], and what is at the end of the bar (HTML).
 * @returns {string} HTML; empty when there is nothing to filter.
 */
export function filterBar(page, { people = [], checks = [], end = '' } = {}) {
  const now = chosen.get(page.section) || {};
  const selects = people.map(({ key, all, logins }) => {
    const names = [...new Set(logins)].filter(Boolean).map((login) => [login, nameOf(login, page.people)]).sort((a, b) => a[1].localeCompare(b[1]));
    return names.length > 1 ? filterSelect(`filter-${key}`, all, names, now[key]) : '';
  });
  const boxes = [...(page.owner ? [['mine', t('Only mine')]] : []), ...checks]
    .map(([key, text]) => `<label class="check"><input type="checkbox" id="filter-${key}"${now[key] ? ' checked' : ''}> ${esc(text)}</label>`);
  const body = [repoFilter('filter-repo', page, now.repo), ...selects, ...boxes, end].join('');
  return body && `<div class="toolbar filters" data-filters>${body}</div>`;
}

/**
 * Draws what is under the bar, now and each time a filter changes.
 * @param {HTMLElement} el - Section element, holding the bar.
 * @param {object} page - Page context.
 * @param {(filters: {repo?: string, mine?: boolean}) => void} draw - Draws the section; each filter is under its key.
 * @returns {void}
 */
export function wireFilters(el, page, draw) {
  const inputs = $$('[data-filters] :is(select, input)', el);
  const read = () => Object.fromEntries(inputs.map((i) => [i.id.replace('filter-', ''), i.type === 'checkbox' ? i.checked : i.value]));
  for (const input of inputs) {
    input.addEventListener('change', () => {
      chosen.set(page.section, read());
      draw(read());
    });
  }
  draw(read()); // not what was chosen: new data may not have it any more
}

/**
 * What the filters leave, in words.
 * @param {{repo?: string, mine?: boolean}} filters - Filters.
 * @param {object} page - Page context.
 * @returns {string} For example "app · Ann"; empty without any.
 */
export const filtersText = ({ repo, mine }, page) => [repo && baseName(repo), mine && nameOf(page.owner, page.people)].filter(Boolean).join(' · ');
