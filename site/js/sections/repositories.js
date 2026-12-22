/**
 * @file Renderer of the "Repositories" section (data: scripts/analyzers/user/repositories.js).
 */

import { barChart } from '../core/charts.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { barList, card, chartBox, link, pill } from '../core/ui.js';

/**
 * Grid of repository cards.
 * @param {object[]} repos - Repositories.
 * @returns {string} HTML.
 */
function repoGrid(repos) {
  if (!repos.length) return `<div class="empty">${esc(t('No repository.'))}</div>`;
  return `<div class="repo-grid">${repos.map((r) => `<div class="card"><h3>${link(r.url, r.name)}</h3><p dir="auto">${esc(r.description || t('No description.'))}</p>
    <div class="chips">${r.language ? pill(r.language, 'info') : ''}${pill(`★ ${fmtNum(r.stars)}`)}${pill(count(r.forks, 'fork'))}${r.fork ? pill(t('fork')) : ''}
    ${r.archived ? pill(t('archived'), 'warn') : ''}<span class="muted small">${esc(t('last push {when}', { when: ago(r.pushed) }))}</span></div></div>`).join('')}</div>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  el.innerHTML = `
    ${card(t('Most starred'), repoGrid(data.starred), t('forks excluded'))}
    ${card(t('Recently pushed'), repoGrid(data.recent))}
    <div class="grid2">
      ${card(t('Repositories created per year'), chartBox('repos-years', true))}
      ${card(t('Topics'), barList(data.topics.map((x) => ({ name: x.topic, value: x.repos }))))}
    </div>`;
  barChart('repos-years', data.created.years, [{ label: t('Repositories'), data: data.created.counts }]);
}
