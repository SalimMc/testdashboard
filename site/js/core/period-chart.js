/**
 * @file Card with one line chart per day, for what is dated: pull requests and issues.
 */

import { lineChart } from './charts.js';
import { periodLabels } from './dates.js';
import { t } from './i18n.js';
import { card, chartBox } from './ui.js';
import { countPerDay, isCut } from '../shared/item-stats.js';

/** Unix seconds. */
const now = () => Math.floor(Date.now() / 1000);

/**
 * The card; draw its chart with drawDaily().
 * @param {string} name - Name of the chart, unique in the section.
 * @param {string} title - Title (plain text).
 * @param {{times: number[]}[]} lines - Same lines as drawDaily().
 * @returns {string} HTML.
 */
export const dailyCard = (name, title, lines) => card(title, chartBox(name), [t('Per day'), isCut(lines.flatMap((l) => l.times), now()) && t('last 12 months')].filter(Boolean).join(' · '));

/**
 * Draws the chart of a dailyCard().
 * @param {string} name - Name of the chart.
 * @param {{label: string, times: number[]}[]} lines - Lines, with the date of each event (unix seconds).
 * @returns {void}
 */
export function drawDaily(name, lines) {
  const { days, ...counts } = countPerDay(Object.fromEntries(lines.map((l, i) => [i, l.times])), now());
  lineChart(name, periodLabels(days, 'day'), lines.map((l, i) => ({ label: l.label, data: counts[i] })));
}
