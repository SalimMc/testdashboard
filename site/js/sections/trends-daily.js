/**
 * @file Day by day charts of the "Trends" section and the rhythm of the team (data: scripts/lib/daily.js).
 */

import { heatmap, LEGEND_BELOW, LEGEND_DASHED, lineChart } from '../core/charts.js';
import { periodLabels } from '../core/dates.js';
import { css } from '../core/format.js';
import { t } from '../core/i18n.js';
import { card, chartBox } from '../core/ui.js';
import { STATUSES } from './screen-status.js';

/** Color of each status of a screen. */
const STATUS_COLORS = { planned: '--s-planned', 'in-dev': '--s-in-dev', developed: '--s-developed', finalized: '--s-finalized' };

/**
 * The charts that the data can draw: what the build did not know (drafts, size of the work of one person…) is left out.
 * @param {object} daily - Daily series.
 * @returns {{id: string, title: string, note: string, fill?: boolean, stacked?: boolean, lines: {label: string, data: number[], color: string, dashed?: boolean}[]}[]}
 *   Charts in display order; `color` is a token.
 */
export function chartsOf(daily) {
  const line = (label, data, color, dashed = false) => ({ label, data, color, dashed });
  return [
    { id: 'open', title: t('Open PRs and issues'), note: t('at the end of each day'), lines: [
      line(t('Open PRs'), daily.open, '--accent'), line(t('Draft PRs'), daily.drafts, '--accent', true),
      line(t('Open issues'), daily.openIssues, '--warn'), line(t('Unassigned issues'), daily.unassigned, '--warn', true)] },
    { id: 'screens', title: t('Screens per status'), note: t('at the end of each day'), fill: true, stacked: true, lines: STATUSES.map(([id, name]) => line(t(name), daily.screens?.[id], STATUS_COLORS[id])) },
    { id: 'lines', title: t('Lines added and deleted per day'), note: t('every file of the default branch'), lines: [line(t('Added'), daily.add, '--ok'), line(t('Deleted'), daily.del, '--bad')] },
    { id: 'size', title: t('Size of the code'), note: t('lines of source files, at the end of each day'), fill: true, lines: [line(t('Lines'), daily.size, '--accent')] },
    { id: 'commits', title: t('Commits per day'), note: t('merge commits excluded'), lines: [line(t('Commits'), daily.commits, '--cat-1')] },
    { id: 'pulls', title: t('Pull requests opened and merged per day'), note: '', lines: [line(t('Opened'), daily.opened, '--cat-1'), line(t('Merged'), daily.merged, '--ok')] },
  ].map((c) => ({ ...c, lines: c.lines.filter((l) => l.data) })).filter((c) => c.lines.length);
}

/**
 * Cards of the day by day charts; draw them with drawDailyCharts().
 * @param {object} data - Section data, or one of its views.
 * @param {object} page - Page context.
 * @returns {string} HTML; empty for the sections without daily data (profiles).
 */
export function dailyCards(data, page) {
  if (!data.daily) return '';
  const notes = (note) => [note, data.daily.cut && t('last 12 months')].filter(Boolean).join(' · ');
  return `${chartsOf(data.daily).map((c) => card(c.title, chartBox(`daily-${c.id}`), notes(c.note))).join('')}
    ${card(t('When commits are written'), heatmap(data.heatmap), t('weekday × hour, {zone}', { zone: page.settings.timezone }))}`;
}

/**
 * Draws the day by day charts.
 * @param {object} data - Section data, or one of its views.
 * @returns {void}
 */
export function drawDailyCharts(data) {
  if (!data.daily) return;
  const days = periodLabels(data.daily.days, 'day');
  for (const { id, lines, fill = false, stacked } of chartsOf(data.daily)) lineChart(`daily-${id}`, days, lines.map((l) => ({ ...l, color: css(l.color) })), { fill, stacked, legend: lines.some((l) => l.dashed) ? LEGEND_DASHED : LEGEND_BELOW });
}
