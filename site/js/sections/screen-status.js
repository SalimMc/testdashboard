/**
 * @file Statuses of the screens on the page: names, rules, badge and progress bar. They are computed by
 * scripts/lib/screen-status.js; each one is the CSS class `status-<id>`, which gives its color.
 */

import { esc, fmtNum } from '../core/format.js';
import { later, t } from '../core/i18n.js';

/** Statuses, in progress order: [id, name, rule]. */
export const STATUSES = [
  ['planned', later('Planned'), later('not in the code yet, only named in an open issue')],
  ['in-dev', later('In development'), later('a file is missing or not merged yet, or an issue about it is open')],
  ['developed', later('Developed'), later('every file is merged and no issue about it is open')],
  ['finalized', later('Finalized'), later('developed, tested, and unchanged for two weeks')],
];

/**
 * Name of a status.
 * @param {string} id - Status.
 * @returns {string} Plain text.
 */
export const statusName = (id) => t(STATUSES.find(([s]) => s === id)[1]);

/**
 * Badge of a status, with the reason of a development in progress.
 * @param {{status: string, missing: string[]}} u - Unit.
 * @returns {string} HTML.
 */
export function statusBadge({ status, missing }) {
  const reasons = { screen: t('the screen is not merged'), viewModel: t('the ViewModel is not merged'), issues: t('an issue is open') };
  const why = status === 'in-dev' ? missing.map((m) => reasons[m]).join(', ') : t(STATUSES.find(([s]) => s === status)[2]);
  return `<span class="status status-${status}" title="${esc(why)}">${esc(statusName(status))} <small>· ${esc(t('auto'))}</small></span>`;
}

/**
 * Bar with one segment per status.
 * @param {{status: string}[]} units - Units.
 * @returns {string} HTML.
 */
export const statusBar = (units) => `<div class="status-bar">${STATUSES.map(([id]) => {
  const n = units.filter((u) => u.status === id).length;
  return n ? `<i class="status-${id}" style="flex-grow:${n}" title="${esc(`${statusName(id)} · ${fmtNum(n)}`)}"></i>` : '';
}).join('')}</div>`;
