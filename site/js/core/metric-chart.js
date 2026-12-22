/**
 * @file Card with one chart per period and a switch: commits, pull requests merged or lines changed, for each
 * repository (Projects) or person (Contributors).
 */

import { barChart, lineChart, seriesColor } from './charts.js';
import { periodLabels, perPeriod } from './dates.js';
import { fmtNum } from './format.js';
import { t } from './i18n.js';
import { chartBox, controlCard, onSwitch, switcher } from './ui.js';

/**
 * The card; draw its chart with drawMetrics().
 * @param {string} name - Name of the chart, unique in the section.
 * @returns {string} HTML.
 */
export const metricCard = (name) => controlCard(perPeriod('Activity'),
  switcher(name, [['commits', t('Commits')], ['merged', t('PRs merged')], ['lines', t('Lines changed')]], 'commits'), chartBox(name));

/**
 * Draws lines changed: additions above zero and deletions under it, one color per series.
 * @param {string} name - Name of the chart.
 * @param {string[]} labels - Periods.
 * @param {object[]} series - See drawMetrics().
 * @returns {void}
 */
function drawLines(name, labels, series) {
  const added = series.map((s, i) => ({ label: s.label, data: s.added, deletions: s.deleted, color: seriesColor(i) }));
  const deleted = series.map((s, i) => ({ label: s.label, data: s.deleted.map((n) => -n), color: `${seriesColor(i)}88`, isDeletion: true }));
  barChart(name, labels, [...added, ...deleted], {
    stacked: true, unsigned: true,
    plugins: {
      legend: {
        display: series.length > 1, labels: { filter: (item, { datasets }) => !datasets[item.datasetIndex].isDeletion },
        onClick: (_, item, { chart }) => { // both directions of a series are one entry
          const show = !chart.isDatasetVisible(item.datasetIndex);
          for (const i of [item.datasetIndex, item.datasetIndex + series.length]) chart.setDatasetVisibility(i, show);
          chart.update();
        },
      },
      tooltip: {
        filter: ({ dataset, dataIndex }) => !dataset.isDeletion && dataset.data[dataIndex] + dataset.deletions[dataIndex] > 0,
        callbacks: { label: ({ dataset, dataIndex }) => `${dataset.label}: \u200E+${fmtNum(dataset.data[dataIndex])} −${fmtNum(dataset.deletions[dataIndex])}` },
      },
    },
  });
}

/**
 * Draws the chart of a metricCard() and wires its switch.
 * @param {HTMLElement} el - Section element.
 * @param {string} name - Name of the chart.
 * @param {string[]} starts - First day of each period.
 * @param {{label: string, commits: number[], merged: number[], added: number[], deleted: number[]}[]} series - One number per period.
 * @param {{lines?: boolean}} [options] - Draw commits and pull requests as lines rather than stacked bars.
 * @returns {void}
 */
export function drawMetrics(el, name, starts, series, { lines = false } = {}) {
  const labels = periodLabels(starts);
  const draw = (metric) => {
    if (metric === 'lines') return drawLines(name, labels, series);
    const data = series.map((s) => ({ label: s.label, data: s[metric] }));
    return lines ? lineChart(name, labels, data) : barChart(name, labels, data, { stacked: true });
  };
  onSwitch(el, name, draw);
  draw('commits');
}
