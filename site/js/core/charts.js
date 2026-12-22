/**
 * @file Chart helpers on top of Chart.js (loaded from cdnjs as the global `Chart`), plus two HTML
 * visualizations that need no library: the weekday × hour heatmap and the contribution calendar.
 * Charts take their colors from the CSS tokens so they follow the theme. Time always goes from left to right, also in
 * right-to-left languages; horizontal bars start from the side where reading starts.
 */

import { fmtDate, fmtHour, weekdayOrder } from './dates.js';
import { $, css, esc, fmtNum } from './format.js';
import { count, isRtl, t } from './i18n.js';

const charts = new Map();
let root = null;
let moving = false;

/**
 * Sets the element whose charts are drawn from now on, and frees the charts drawn before.
 * @param {HTMLElement} el - Section element; chartBox() canvases are looked up inside it.
 * @param {boolean} [animated=false] - Whether they grow when they are drawn.
 * @returns {void}
 */
export function drawIn(el, animated = false) {
  for (const chart of charts.values()) chart.destroy();
  charts.clear();
  root = el;
  moving = animated;
  if (window.Chart) window.Chart.defaults.font.family = css('--font');
}

/**
 * Color of the n-th series (cycles through --cat-1 … --cat-8).
 * @param {number} i - Series index.
 * @returns {string} CSS color.
 */
export const seriesColor = (i) => css(`--cat-${(i % 8) + 1}`);

/**
 * Draws (or redraws) a chart in the canvas made by chartBox().
 * @param {string} id - Chart name.
 * @param {object} config - Chart.js configuration (type, data), with `stacked`, `horizontal`, `plugins` (legend and tooltip
 *   options), and `unsigned`: values under zero are written without their sign (bars going both ways).
 * @returns {object | null} The Chart instance, or null when the canvas or Chart.js is missing.
 */
export function drawChart(id, config) {
  const canvas = root && $(`[data-chart="${id}"]`, root);
  if (!canvas || !window.Chart) return null;
  for (const [name, chart] of charts) {
    if (name !== id && chart.canvas?.isConnected) continue;
    chart.destroy(); // drawn again, or its part of the page is gone
    charts.delete(name);
  }
  const grid = css('--border');
  const text = css('--muted');
  const write = (v) => fmtNum(config.unsigned ? Math.abs(v) : v);
  const [names, values] = config.horizontal ? ['y', 'x'] : ['x', 'y'];
  const mirrored = config.horizontal && isRtl();
  const scales = config.type === 'doughnut' ? {} : {
    [names]: { stacked: config.stacked, grid: { color: grid, display: !config.horizontal }, ticks: { color: text, maxRotation: 0, autoSkip: !config.horizontal }, position: mirrored ? 'right' : undefined },
    [values]: { stacked: config.stacked, grid: { color: grid }, ticks: { color: text, precision: 0, callback: write }, beginAtZero: true, reverse: mirrored }, // values are counts
  };
  const chart = new window.Chart(canvas, {
    type: config.type,
    data: config.data,
    options: {
      responsive: true, maintainAspectRatio: false, animation: moving && { duration: 900, easing: 'easeOutQuart' }, indexAxis: config.horizontal ? 'y' : 'x',
      interaction: { mode: 'index', axis: names, intersect: false },
      scales,
      plugins: {
        legend: { display: config.type === 'doughnut' || config.data.datasets.length > 1, ...config.plugins?.legend, rtl: isRtl(), labels: { color: text, boxWidth: 12, ...config.plugins?.legend?.labels } },
        tooltip: { rtl: isRtl(), callbacks: { label: (item) => `${item.dataset.label || item.label}: ${write(item.parsed[values] ?? item.parsed)}` }, ...config.plugins?.tooltip },
      },
    },
  });
  charts.set(id, chart);
  return chart;
}

/** Legend under the chart, with round marks, for the full-width charts of Trends. */
export const LEGEND_BELOW = { display: true, position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle' } };

/** The same with pieces of line, for charts where a dashed line and a full one share a color. Chart.js forgets the dashes with this mark. */
export const LEGEND_DASHED = { ...LEGEND_BELOW, labels: {
  usePointStyle: true, pointStyle: 'line', pointStyleWidth: 30,
  generateLabels: (chart) => window.Chart.defaults.plugins.legend.labels.generateLabels(chart).map((item) => ({ ...item, lineDash: chart.data.datasets[item.datasetIndex].borderDash })),
} };

/**
 * Line (or area) chart of several series sharing the same labels.
 * @param {string} id - Chart name.
 * @param {string[]} labels - X labels.
 * @param {{label: string, data: number[], color?: string, dashed?: boolean}[]} series - Series; `color` replaces the one of the palette.
 * @param {{fill?: boolean, stacked?: boolean, legend?: object}} [opts] - Area, stacking and legend options.
 * @returns {object | null} The chart.
 */
export function lineChart(id, labels, series, { fill = false, stacked = false, legend } = {}) {
  const dataset = ({ label, data, color, dashed }, i) => ({
    label, data, borderColor: color || seriesColor(i), backgroundColor: `${color || seriesColor(i)}55`, fill, tension: 0.25, cubicInterpolationMode: 'monotone',
    pointRadius: labels.length === 1 ? 4 : 0, borderWidth: 2, borderDash: dashed ? [5, 4] : [],
  });
  return drawChart(id, { type: 'line', stacked, data: { labels, datasets: series.map(dataset) }, plugins: { legend } });
}

/**
 * Bar chart.
 * @param {string} id - Chart name.
 * @param {string[]} labels - Category labels.
 * @param {{label: string, data: number[], color?: string | string[]}[]} series - Series; `color` replaces the one of the palette, for
 *   the whole series or bar by bar.
 * @param {{horizontal?: boolean, stacked?: boolean, unsigned?: boolean, plugins?: object}} [opts] - See drawChart().
 * @returns {object | null} The chart.
 */
export function barChart(id, labels, series, opts = {}) {
  const datasets = series.map(({ color, ...s }, i) => ({ ...s, backgroundColor: color || seriesColor(i), borderRadius: 4, maxBarThickness: 46 }));
  return drawChart(id, { type: 'bar', ...opts, data: { labels, datasets } });
}

/**
 * Doughnut chart.
 * @param {string} id - Chart name.
 * @param {string[]} labels - Slice labels.
 * @param {number[]} values - Slice values.
 * @returns {object | null} The chart.
 */
export function doughnut(id, labels, values) {
  return drawChart(id, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: labels.map((_, i) => seriesColor(i)), borderWidth: 0 }] },
    plugins: { legend: { position: isRtl() ? 'left' : 'right' } },
  });
}

/**
 * Weekday × hour heatmap as an HTML table (stronger = more), first day of the week first.
 * @param {number[][]} grid - 7 rows (Monday first) of 24 values.
 * @returns {string} HTML.
 */
export function heatmap(grid) {
  const max = Math.max(1, ...grid.flat());
  const head = `<tr><th></th>${[0, 3, 6, 9, 12, 15, 18, 21].map((h) => `<th colspan="3">${fmtHour(h).replace(':00', '')}</th>`).join('')}</tr>`;
  const rows = weekdayOrder().map(({ index, name }) => `<tr><th>${name}</th>${grid[index].map((v, h) => `<td title="${name} ${fmtHour(h)} · ${esc(count(v, 'commit'))}"
    style="background:color-mix(in srgb, var(--accent) ${Math.round((v / max) * 100)}%, var(--surface2))"></td>`).join('')}</tr>`).join('');
  return `<div class="table-box"><table class="heatmap">${head}${rows}</table></div>`;
}

/**
 * GitHub-style contribution calendar: one column per week, one cell per day.
 * @param {[string, number][]} days - [YYYY-MM-DD, count] in chronological order.
 * @returns {string} HTML.
 */
export function calendar(days) {
  if (!days.length) return `<div class="empty">${esc(t('No contributions.'))}</div>`;
  const max = Math.max(1, ...days.map((d) => d[1]));
  const level = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  const weekday = (new Date(`${days[0][0]}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const firstWeekday = weekdayOrder().findIndex((d) => d.index === weekday);
  const cells = [...Array(firstWeekday).fill(null), ...days];
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return `<div class="calendar">${weeks.map((w) => `<div>${w.map((d) => (d ? `<i class="l${level(d[1])}" title="${esc(fmtDate(d[0]))}: ${fmtNum(d[1])}"></i>` : '<i style="visibility:hidden"></i>')).join('')}</div>`).join('')}</div>`;
}
