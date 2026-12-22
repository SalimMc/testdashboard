/**
 * @file Renderer of the "Game content" section (data: scripts/analyzers/repo/game.js).
 */

import { doughnut } from '../core/charts.js';
import { fmtDate } from '../core/dates.js';
import { esc, fmtBytes, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { barList, card, chartBox, kpis, person, table } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const scenes = data.scenes.map((s) => [esc(s.name), fileLink(page, s.file), person(s.creator, page.people), fmtDate(s.created), fmtNum(s.commits)]);
  const assetFiles = data.assets.reduce((n, a) => n + a.files, 0);
  el.innerHTML = `
    ${kpis([[t('Engine'), data.engine || t('unknown')], [t('Scenes'), data.scenes.length], [t('Asset files'), assetFiles], [t('Asset size'), fmtBytes(data.totalAssetBytes)]])}
    <div class="grid2">
      ${card(t('Assets'), chartBox('game-assets', true), t('files per category'))}
      ${card(t('Scripts'), barList(data.scripts.map((s) => ({ name: s.language, value: s.files, text: count(s.files, 'file') }))))}
    </div>
    ${card(t('Scenes'), table([{ label: t('Scene') }, { label: t('File') }, { label: t('Created by') }, { label: t('Created'), num: true }, { label: t('Commits'), num: true }], scenes, t('No scene found.')))}`;
  doughnut('game-assets', data.assets.map((a) => `${t(a.category)} (${fmtBytes(a.bytes)})`), data.assets.map((a) => a.files));
}
