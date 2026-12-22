/**
 * @file Renderer of the "Code" section (data: scripts/analyzers/repo/code.js). In a group, a filter shows one repository.
 */

import { doughnut } from '../core/charts.js';
import { repoFilter } from '../core/filters.js';
import { $, baseName, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fileLink } from '../core/links.js';
import { barList, card, chartBox, kpis, table } from '../core/ui.js';
import { hotspotCard, wireHotspots } from './code-hotspots.js';

/**
 * Where the lines are: per repository in a group, per folder in a repository.
 * @param {object} data - Section data.
 * @returns {string} HTML.
 */
function placesCard(data) {
  const bars = (list, name) => barList(list.map((x) => ({ name: name(x), value: x.lines, text: count(x.lines, 'line') })));
  if (data.repos) return card(t('Lines per repository'), bars(data.repos, (r) => baseName(r.repo)), t('tests excluded'));
  return card(t('Lines per folder'), bars(data.folders, (f) => f.folder), data.folderBase ? t('in {folder}, tests excluded', { folder: data.folderBase }) : t('tests excluded'));
}

/**
 * Draws the numbers, charts and files of the group or of one repository.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} data - Section data, or its entry of `perRepo`.
 * @param {object} page - Page context of the same target.
 * @param {() => void} wire - Fills the hotspots.
 * @returns {void}
 */
function draw(el, data, page, wire) {
  const testShare = data.lines ? Math.round((data.testLines / data.lines) * 100) : 0;
  const big = data.biggest.map((b) => [fileLink(page, b.path), fmtNum(b.lines)]);
  el.innerHTML = `
    ${kpis([[t('Source files'), data.files], [t('Lines'), data.lines], [t('Test files'), data.testFiles], [t('Share of test lines'), `${testShare}%`]])}
    <div class="grid2">${card(t('Lines per language'), chartBox('code-langs', true))}${placesCard(data)}</div>
    ${hotspotCard()}
    ${card(t('Biggest files'), table([{ label: t('File') }, { label: t('Lines'), num: true }], big))}`;
  const langs = data.languages.slice(0, 8);
  doughnut('code-langs', langs.map((l) => l.language), langs.map((l) => l.lines));
  wire();
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const filter = data.perRepo ? repoFilter('code-repo', { repos: Object.keys(data.perRepo).sort() }) : '';
  el.innerHTML = `${filter ? `<div class="toolbar">${filter}</div>` : ''}<div class="stack" id="code-view"></div>`;
  const view = $('#code-view', el);
  const drawAll = () => draw(view, data, page, () => wireHotspots(view, data.hotspots, page));
  $('#code-repo', el)?.addEventListener('change', ({ target: { value: repo } }) => {
    if (!repo) return drawAll();
    const hotspots = data.hotspots.filter((h) => h.path.startsWith(`${repo}/`)); // scored among the files of the group
    return draw(view, data.perRepo[repo], { ...page, target: { kind: 'repo', repo } }, () => wireHotspots(view, hotspots, page));
  });
  drawAll();
}
