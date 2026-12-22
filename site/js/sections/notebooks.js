/**
 * @file Renderer of the "Notebooks" section (data: scripts/analyzers/repo/notebooks.js).
 */

import { ago, esc, fmtBytes, fmtNum } from '../core/format.js';
import { t } from '../core/i18n.js';
import { card, kpis, person, table } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { totals } = data;
  const rows = data.notebooks.map((n) => [fileLink(page, n.path), fmtNum(n.cells), fmtNum(n.code), fmtNum(n.markdown), esc(n.kernel || '—'), person(n.creator, page.people), ago(n.lastModified)]);
  const files = data.data.map((d) => [esc(d.format), fmtNum(d.files), fmtBytes(d.bytes)]);
  el.innerHTML = `
    ${kpis([[t('Notebooks'), totals.notebooks], [t('Cells'), totals.cells], [t('Code cells'), totals.code], [t('Markdown cells'), totals.markdown]])}
    ${card(t('Notebooks'), table([{ label: t('Notebook') }, { label: t('Cells'), num: true }, { label: t('Code'), num: true }, { label: 'Markdown', num: true },
    { label: t('Kernel') }, { label: t('Created by') }, { label: t('Last change'), num: true }], rows, t('No notebook.')), t('most recently changed first'))}
    ${card(t('Data files'), table([{ label: t('Format') }, { label: t('Files'), num: true }, { label: t('Size'), num: true }], files, t('No data file in the repository.')))}`;
}
