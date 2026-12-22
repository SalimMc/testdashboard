/**
 * @file Renderer of the "Contributors" section (data: scripts/analyzers/repo/contributors.js): a card per person,
 * comparisons between people, their activity per period, then the table of everyone.
 */

import { barChart, seriesColor } from '../core/charts.js';
import { fmtDate } from '../core/dates.js';
import { foldRest, LISTED } from '../core/fold.js';
import { css, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { drawMetrics, metricCard } from '../core/metric-chart.js';
import { avatar, card, chartBox, controlCard, lineChange, nameOf, onSwitch, person, switcher, table } from '../core/ui.js';

/** People in the comparisons: everyone has a card and is in the table. */
const COMPARED = 10;

/**
 * Card of a person.
 * @param {object} p - Entry of data.people.
 * @param {number} i - Rank, from 0: it also gives the color, the same in every chart.
 * @param {Record<string, object>} people - Person records.
 * @returns {string} HTML.
 */
function personCard(p, i, people) {
  const numbers = [[p.commits, t('Commits'), p.merges ? `+${count(p.merges, 'merge commit')}` : ''], [p.prsMerged, t('Merged')], [p.prsOpen, t('Open PRs')], [p.issuesSolved, t('Issues solved')]];
  const url = people[p.login]?.url;
  return `<article class="card person-card" style="--tone:${seriesColor(i)}">
    <div class="person-head">${avatar(p.login, people)}<h3><bdi>${esc(nameOf(p.login, people))}</bdi></h3><b class="muted">#${i + 1}</b></div>
    <div class="numbers">${numbers.map(([n, label, sub]) => `<div><b>${fmtNum(n)}</b><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`).join('')}</div>
    <div class="person-foot">${lineChange(p.add, p.del)}${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(t('Profile'))} <span class="arrow">→</span></a>` : ''}</div></article>`;
}

/**
 * Draws the two comparisons.
 * @param {HTMLElement} el - Section element.
 * @param {object[]} ranked - data.people.
 * @param {Record<string, object>} people - Person records.
 * @returns {void}
 */
function drawComparisons(el, ranked, people) {
  const colored = ranked.map((p, i) => ({ ...p, name: nameOf(p.login, people), color: seriesColor(i) }));
  const top = (value) => [...colored].sort((a, b) => value(b) - value(a)).slice(0, COMPARED);
  const compare = (metric) => {
    const rows = top((p) => p[metric]);
    barChart('contributors-compare', rows.map((p) => p.name), [{ data: rows.map((p) => p[metric]), color: rows.map((p) => p.color) }],
      { horizontal: true, plugins: { tooltip: { callbacks: { label: (item) => fmtNum(item.parsed.x) } } } });
  };
  onSwitch(el, 'compare', compare);
  compare('commits');
  const lines = top((p) => p.add + p.del);
  barChart('contributors-lines', lines.map((p) => p.name), [{ label: t('Added'), data: lines.map((p) => p.add), color: css('--ok') },
    { label: t('Deleted'), data: lines.map((p) => -p.del), color: css('--bad') }], { horizontal: true, stacked: true, unsigned: true });
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people…).
 * @returns {void}
 */
export function render(el, data, page) {
  const rows = data.people.map((p, i) => [
    `<span class="muted">${i + 1}</span>`, person(p.login, page.people), fmtNum(p.commits), lineChange(p.add, p.del),
    fmtNum(p.prsMerged), fmtNum(p.prsOpened), fmtNum(p.issuesOpened), fmtNum(p.issuesSolved), fmtDate(p.first), fmtDate(p.last),
  ]);
  const metrics = [['commits', t('Commits')], ['prsMerged', t('PRs merged')], ['prsOpen', t('PRs open')], ['issuesSolved', t('Issues solved')]];
  el.innerHTML = `
    <div>${foldRest(data.people, (part, from) => `<div class="person-cards">${part.map((p, i) => personCard(p, from + i, page.people)).join('')}</div>`)}</div>
    <div class="grid2">
      ${controlCard(t('Per contributor'), switcher('compare', metrics, 'commits'), chartBox('contributors-compare'))}
      ${card(t('Lines added / deleted'), chartBox('contributors-lines'), t('merge commits excluded'))}
    </div>
    ${metricCard('contributors-metrics')}
    <details class="fold card"${rows.length > LISTED ? '' : ' open'}><summary><h3>${esc(t('Everyone'))}</h3><span class="muted small">${esc(count(rows.length, 'person', 'people'))}</span></summary><div class="stack">${table([{ label: '#' }, { label: t('Person') }, { label: t('Commits'), num: true }, { label: t('Lines'), num: true },
    { label: t('PRs merged'), num: true }, { label: t('PRs opened'), num: true }, { label: t('Issues opened'), num: true }, { label: t('Issues solved'), num: true },
    { label: t('First commit'), num: true }, { label: t('Last commit'), num: true }], rows)}</div></details>`;
  drawComparisons(el, data.people, page.people);
  drawMetrics(el, 'contributors-metrics', data.weekly.weeks, data.weekly.series.map((s) => ({ ...s, label: nameOf(s.login, page.people) })), { lines: true });
}
