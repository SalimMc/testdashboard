/**
 * @file Renderer of the "Trends" section (data: scripts/analyzers/trends.js).
 *
 * Shows, under its filters and in order: today's value of each snapshot metric with its change over about a month, the series rebuilt
 * from history (complete from the first build), one chart per snapshot metric that has changed and that no rebuilt
 * series already shows, then the day by day charts (trends-daily.js).
 */

import { lineChart } from '../core/charts.js';
import { fmtDate, periodLabels } from '../core/dates.js';
import { filterBar, wireFilters } from '../core/filters.js';
import { $, esc, fmtSigned } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { card, chartBox, kpis } from '../core/ui.js';
import { viewOf } from '../shared/views.js';
import { dailyCards, drawDailyCharts } from './trends-daily.js';

/** Changes are measured against the latest snapshot at least this many days old (or the first one). */
const CHANGE_DAYS = 30;

/**
 * Snapshot used as the reference for the changes shown under the KPIs.
 * @param {object[]} snapshots - Snapshots sorted by day, the last one being today's.
 * @returns {object | null} Reference snapshot, or null when today's is the only one.
 */
export function referenceSnapshot(snapshots) {
  if (snapshots.length < 2) return null;
  const limit = Date.parse(snapshots[snapshots.length - 1].day) - CHANGE_DAYS * 86400000;
  const older = snapshots.slice(0, -1).filter((s) => Date.parse(s.day) <= limit);
  return older.length ? older[older.length - 1] : snapshots[0];
}

/**
 * Text describing a change, such as "+3 since Nov 12, 2026".
 * @param {number | undefined} now - Today's value.
 * @param {number | undefined} before - Reference value.
 * @param {string} day - Reference day (YYYY-MM-DD).
 * @returns {string} The text, empty when a value is missing.
 */
export function changeText(now, before, day) {
  if (typeof now !== 'number' || typeof before !== 'number') return '';
  return t('{change} since {date}', { change: fmtSigned(now - before), date: fmtDate(Date.parse(day) / 1000) });
}

/**
 * Draws the trends that fit the filters.
 * @param {HTMLElement} el - Element to fill.
 * @param {object | null} data - Section data, or one of its views; null when nothing fits.
 * @param {object} page - Page context.
 * @param {boolean} whole - Whether `data` is about everything: the saved snapshots are then explained.
 * @returns {void}
 */
function draw(el, data, page, whole) {
  if (!data) {
    el.innerHTML = card(t('Trends'), `<p class="empty">${esc(t('Nothing yet.'))}</p>`);
    return;
  }
  const { snapshots, metrics } = data;
  const today = snapshots[snapshots.length - 1] || {};
  const ref = referenceSnapshot(snapshots);
  const rebuilt = new Set([...data.series.map((s) => s.id), data.daily && 'open']); // the backlog has its chart per day
  const changing = metrics.filter((m) => !rebuilt.has(m.series) && new Set(snapshots.map((s) => s[m.key])).size > 1);
  const intro = !whole && snapshots.length < 2 ? '' : snapshots.length < 2
    ? t('History started on {date}. A snapshot of these numbers is saved at every build, on the "data" branch of {repo}; their charts appear from the second day.',
      { date: fmtDate(Date.parse(data.day) / 1000), repo: page.host?.repo || t('the dashboard repository') })
    : [t('{snapshots} since {date}.', { snapshots: count(snapshots.length, 'daily snapshot'), date: fmtDate(Date.parse(snapshots[0].day) / 1000) }), !changing.length && t('None of these numbers has changed yet.')].filter(Boolean).join(' ');
  el.innerHTML = `
    ${kpis(metrics.map((m) => [t(m.label), today[m.key] ?? 0, ref ? changeText(today[m.key], ref[m.key], ref.day) : '']))}
    ${intro && `<p class="muted small">${esc(intro)}</p>`}
    ${data.series.length ? `<div class="grid2">${data.series.map((s) => card(t(s.title), chartBox(`trends-${s.id}`), t(s.note))).join('')}</div>` : ''}
    ${changing.length ? `<div class="grid2">${changing.map((m) => card(t(m.label), chartBox(`trends-snap-${m.key}`, true), t('daily snapshots'))).join('')}</div>` : ''}
    ${dailyCards(data, page)}`;
  const labels = periodLabels(data.weeks);
  for (const s of data.series) lineChart(`trends-${s.id}`, labels, s.lines.map((l) => ({ ...l, label: t(l.label) })), { fill: s.stacked, stacked: s.stacked });
  const days = periodLabels(snapshots.map((s) => s.day), 'day');
  for (const m of changing) lineChart(`trends-snap-${m.key}`, days, [{ label: t(m.label), data: snapshots.map((s) => s[m.key] ?? null) }]);
  drawDailyCharts(data);
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data; `views` in repositories and groups.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  el.innerHTML = `${data.views ? filterBar(page) : ''}<div class="stack" id="trends-view"></div>`;
  wireFilters(el, page, (filters) => draw($('#trends-view', el), viewOf(data, filters), page, !filters.repo && !filters.mine));
}
