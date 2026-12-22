/**
 * @file Names of the filtered versions of a section: those of one repository of a group, of the person the dashboard is about,
 * or of both. The build writes them (scripts/lib/scopes.js), the page reads the one its filters ask for.
 */

/**
 * Name of a version.
 * @param {{repo?: string, mine?: boolean}} filters - Repository, and whether only the work of the person counts.
 * @returns {string} Key of `views` in the data of a section; empty without any filter.
 */
export const viewKey = ({ repo = '', mine = false }) => [repo, mine && 'mine'].filter(Boolean).join('|');

/**
 * Version of a section that fits the filters.
 * @param {object} data - Section data, with its `views`.
 * @param {{repo?: string, mine?: boolean}} filters - Filters.
 * @returns {object | null} The data itself without any filter; null when nothing fits them.
 */
export function viewOf(data, filters) {
  const key = viewKey(filters);
  return key ? data.views?.[key] || null : data;
}
