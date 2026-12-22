/**
 * @file Renderer of the "Activity" section (data: scripts/analyzers/repo/activity.js): filters, one period at a time
 * (activity-period.js), then the whole history.
 */

import { barChart, heatmap, lineChart } from '../core/charts.js';
import { fmtDate, periodLabels, perPeriod } from '../core/dates.js';
import { filterBar, wireFilters } from '../core/filters.js';
import { $, ago, baseName, css, esc, fmtNum, fmtSigned } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { commitUrl } from '../core/links.js';
import { card, chartBox, kpis, nameOf, person, repoTag } from '../core/ui.js';
import { viewOf } from '../shared/views.js';
import { renderPeriods } from './activity-period.js';

/** Full periods compared with as many before them, to tell whether the work speeds up. */
const PACE = 4;

const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

/**
 * Numbers that say how steady the work is.
 * @param {{commits: number[], activeDays: number, since: number | null}} view - Section data, or one of its views.
 * @param {number} now - Unix seconds.
 * @returns {{total: number, perDay: number, share: number, latest: number | null, change: number | null}} Commits, commits per active day, percentage of
 *   the days with a commit, commits of the last full periods (the current one is not over) and their difference with those before; null
 *   when the history is too short.
 */
export function paceOf({ commits, activeDays, since }, now) {
  const total = sum(commits);
  const days = since == null ? 1 : Math.max(activeDays, Math.ceil((now - since) / 86400), 1);
  const full = commits.slice(0, -1);
  const latest = full.length < PACE ? null : sum(full.slice(-PACE));
  return {
    total, perDay: activeDays ? Math.round((total / activeDays) * 10) / 10 : 0, share: Math.round((activeDays / days) * 100), latest,
    change: full.length < 2 * PACE ? null : latest - sum(full.slice(-2 * PACE, -PACE)),
  };
}

/**
 * What the whole history is about, in a sentence.
 * @param {object} view - Section data, or one of its views.
 * @param {object} page - Page context.
 * @param {{repo?: string, mine?: boolean}} filters - Filters.
 * @returns {string} Plain text.
 */
function introOf(view, page, { repo, mine }) {
  const one = repo || page.target.repo;
  const about = { where: one ? baseName(one) : t('all repositories'), date: fmtDate(view.since) };
  return mine ? t('Every commit of {person} in {where} since {date}: how much, how regularly and at what time.', { ...about, person: nameOf(page.owner, page.people) })
    : t('Every commit of {where} since {date}: whether the work speeds up, who does it and at what time.', about);
}

/**
 * Commits per period: on the dashboard of a person, their own ones apart from those of the others.
 * @param {object} view - Section data, or one of its views.
 * @param {object | null} own - The same for the person only; null to show a single series.
 * @param {object} page - Page context.
 * @returns {{label: string, data: number[]}[]} Series.
 */
function commitSeries(view, own, page) {
  if (!own) return [{ label: t('Commits'), data: view.commits }];
  const theirs = new Map(own.weeks.map((start, i) => [start, own.commits[i]]));
  const mine = view.weeks.map((start) => theirs.get(start) || 0);
  return [{ label: nameOf(page.owner, page.people), data: mine }, { label: t('Everybody else'), data: view.commits.map((n, i) => n - mine[i]) }];
}

/**
 * Draws the whole history.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @param {{repo?: string, mine?: boolean}} filters - Filters.
 * @returns {void}
 */
function renderHistory(el, data, page, filters) {
  const view = viewOf(data, filters);
  if (!view?.commits.length) {
    el.innerHTML = card(t('Since the beginning'), `<p class="empty">${esc(t('No commits.'))}</p>`);
    return;
  }
  const pace = paceOf(view, Date.now() / 1000);
  const busiest = view.busiestDay;
  const recent = view.recent.map((c) => `<li>${person(c.login, page.people)}<a class="grow" href="${esc(commitUrl(page, c))}" target="_blank" rel="noopener"><bdi>${esc(c.subject)}</bdi></a>${repoTag(c.repo)}
    <span class="muted small">${esc(ago(c.time))}</span></li>`).join('');
  const before = pace.change == null ? '' : t('{change} compared with the {n} before', { change: fmtSigned(pace.change), n: fmtNum(PACE) });
  el.innerHTML = `
    <div class="part"><h2>${esc(t('Since the beginning'))}</h2><span class="muted small">${esc(introOf(view, page, filters))}</span></div>
    ${kpis([[t('Commits'), pace.total, t('{n} per active day', { n: fmtNum(pace.perDay) })],
    ...(pace.latest == null ? [] : [[page.settings.period === 'month' ? t('Commits, last {n} full months', { n: PACE }) : t('Commits, last {n} full weeks', { n: PACE }), pace.latest, before]]),
    [t('Days with a commit'), view.activeDays, t('{n}% of all days', { n: fmtNum(pace.share) })],
    [t('Busiest day'), busiest ? count(busiest.commits, 'commit') : '—', busiest ? fmtDate(Date.parse(busiest.day) / 1000) : '']])}
    ${card(perPeriod('Commits'), chartBox('activity-commits'), t('dated when written'))}
    ${card(perPeriod('Lines added and deleted'), chartBox('activity-lines'))}
    <div class="grid2">
      ${card(t('When commits are written'), heatmap(view.heatmap), t('weekday × hour, {zone}', { zone: page.settings.timezone }))}
      ${card(t('Latest commits'), `<ul class="list scroll">${recent}</ul>`)}
    </div>`;
  const labels = periodLabels(view.weeks);
  barChart('activity-commits', labels, commitSeries(view, page.owner && !filters.mine ? viewOf(data, { ...filters, mine: true }) : null, page), { stacked: true });
  lineChart('activity-lines', labels, [{ label: t('Added'), data: view.added, color: css('--ok') }, { label: t('Deleted'), data: view.deleted.map((v) => -v), color: css('--bad') }], { fill: true });
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people, target, owner, settings…).
 * @returns {void}
 */
export function render(el, data, page) {
  el.innerHTML = `${filterBar(page)}<div id="activity-period" class="stack"></div><div id="activity-history" class="stack"></div>`;
  wireFilters(el, page, (filters) => {
    renderPeriods($('#activity-period', el), data, page, filters);
    renderHistory($('#activity-history', el), data, page, filters);
  });
}
