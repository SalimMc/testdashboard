/**
 * @file Renderer of the "Exercises" section (data: scripts/analyzers/repo/exercises.js): a grid of solved exercises per
 * set, like a board with its boxes ticked.
 */

import { barChart } from '../core/charts.js';
import { fmtDate, perPeriod, periodLabels } from '../core/dates.js';
import { foldRest } from '../core/fold.js';
import { esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { treeUrl } from '../core/links.js';
import { barList, card, chartBox, kpis, nameOf } from '../core/ui.js';

/**
 * Cell of an exercise.
 * @param {object} i - Exercise.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function cell(i, page) {
  const title = [i.name || i.path, i.languages.join(', '), count(i.lines, 'line'), i.created && fmtDate(i.created)].filter(Boolean).join(' · ');
  return `<a class="exercise" href="${esc(treeUrl(page, i.path))}" target="_blank" rel="noopener" title="${esc(title)}">${i.n == null ? '' : `<b>${i.n}</b>`}<span><bdi>${esc(i.name || i.languages[0])}</bdi></span></a>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { totals, sets } = data;
  const bars = (rows, name) => barList(rows.map((r) => ({ name: name(r), value: r.items, text: count(r.items, 'exercise') })));
  el.innerHTML = `
    ${kpis([[t('Exercises'), totals.items], [t('Sets'), totals.sets], [t('Lines'), totals.lines], [t('Languages'), data.languages.length]])}
    ${card(perPeriod('Solved'), chartBox('exercises-solved', true))}
    <div class="grid2">${card(t('Languages'), bars(data.languages, (r) => r.language))}${card(t('Solved by'), bars(data.people, (r) => nameOf(r.login, page.people)))}</div>
    ${sets.map((s) => card(s.name || page.target.repo.split('/')[1], foldRest(s.items, (some) => `<div class="exercises">${some.map((i) => cell(i, page)).join('')}</div>`, 60), count(s.items.length, 'exercise'))).join('')}`;
  barChart('exercises-solved', periodLabels(data.weeks), [{ label: t('Exercises'), data: data.solved }]);
}
