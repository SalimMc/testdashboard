/**
 * @file Renderer of the "Languages" section (data: scripts/analyzers/user/languages.js).
 */

import { doughnut } from '../core/charts.js';
import { fmtBytes, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { barList, card, chartBox } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  el.innerHTML = `<div class="grid2">
    ${card(t('Code by language'), chartBox('langs-bytes'), t('bytes in the {n} most recently pushed repositories', { n: data.detailedRepos }))}
    ${card(t('Main language of each repository'), barList(data.byRepos.slice(0, 12).map((l) => ({ name: l.language, value: l.repos, text: `${count(l.repos, 'repository', 'repositories')} · ★ ${fmtNum(l.stars)}` }))))}
  </div>`;
  const top = data.byBytes.slice(0, 8);
  doughnut('langs-bytes', top.map((l) => `${l.language} (${fmtBytes(l.bytes)})`), top.map((l) => l.bytes));
}
