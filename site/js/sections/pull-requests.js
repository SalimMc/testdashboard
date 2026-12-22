/**
 * @file Renderer of the "Pull requests" section (data: scripts/analyzers/repo/pull-requests.js): filters that apply to all of
 * it, numbers and charts that can be folded, then the board (pull-board.js).
 */

import { filterBar, wireFilters } from '../core/filters.js';
import { fold, foldAllButton, wireFolds } from '../core/fold.js';
import { $, ago, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { dailyCard, drawDaily } from '../core/period-chart.js';
import { barList, card, kpis, nameOf, person, pill, repoTag } from '../core/ui.js';
import { unpackItems } from '../shared/item-rows.js';
import { countPerName, pullNumbers } from '../shared/item-stats.js';
import { boardHtml, isStale } from './pull-board.js';

const TOP = 15;

/**
 * "0.01 hours", "3.5 hours" or "2.1 days".
 * @param {number | null} hours - Duration in hours.
 * @returns {string} Formatted duration.
 */
export function fmtHours(hours) {
  if (hours == null) return '—';
  return hours < 48 ? count(hours, 'hour') : count(Math.round((hours / 24) * 10) / 10, 'day');
}

/**
 * What the filters leave of the section.
 * @param {object} data - Section data.
 * @param {object[]} items - Every pull request (unpackItems()).
 * @param {{repo?: string, mine?: boolean, author?: string, reviewer?: string, stale?: boolean}} filters - Filters.
 * @param {string} [owner] - Person the dashboard is about.
 * @returns {{items: object[], open: object[], board: object}} The same lists, shorter. Reviews belong to who wrote them, everything else
 *   to the author of the pull request.
 */
export function filterPulls(data, items, { repo, mine, author, reviewer, stale }, owner) {
  const { board } = data;
  const isOld = (updated) => isStale({ updated }, board.staleDays);
  const keep = (x, { by = x.login, people, old }) => (!repo || x.repo === repo) && (!mine || by === owner) && (!author || (x.author ?? x.login) === author)
    && (!reviewer || people.includes(reviewer)) && (!stale || old);
  const done = (x) => keep(x, { people: x.reviewers, old: false }); // what was just reviewed or merged is not idle
  return {
    items: items.filter((i) => keep(i, { people: i.people, old: !i.closed && isOld(i.updated * 1000) })),
    open: data.open.filter((p) => keep(p, { people: p.people, old: isOld(p.updated) })),
    board: {
      ...board, cards: board.cards.filter((c) => keep(c, { people: c.people, old: isStale(c, board.staleDays) })),
      reviewed: board.reviewed.filter(done), merged: board.merged.filter(done),
    },
  };
}

/**
 * Numbers, chart and lists of the pull requests.
 * @param {{items: object[], open: object[]}} shown - Result of filterPulls().
 * @param {{label: string, times: number[]}[]} lines - Lines of the chart.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function overview({ items, open }, lines, page) {
  const n = pullNumbers(items);
  const rows = open.map((p) => `<li>${itemLink(page, p)}${repoTag(p.repo)}${p.draft ? pill(t('draft')) : ''}${person(p.login, page.people)}<span class="muted small">${esc(ago(p.created))}</span></li>`).join('');
  const mergers = countPerName(items.filter((i) => i.state === 'merged'), (i) => [i.login]).slice(0, TOP);
  return `${kpis([[t('Open'), n.open, count(n.draft, 'draft')], [t('Merged'), n.merged], [t('Closed without merge'), n.closedUnmerged], [t('Median time to merge'), fmtHours(n.medianHoursToMerge)]])}
    ${dailyCard('pulls-opened', t('Opened and merged'), lines)}
    <div class="grid2">
      ${card(t('Open pull requests'), `<ul class="list scroll">${rows || `<li class="empty">${esc(t('No open pull request.'))}</li>`}</ul>`, fmtNum(n.open))}
      ${card(t('Most merged'), barList(mergers.map((m) => ({ name: nameOf(m.name, page.people), value: m.total }))))}
    </div>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people, owner…).
 * @returns {void}
 */
export function render(el, data, page) {
  const items = unpackItems(data.all);
  const { board } = data;
  el.innerHTML = `${filterBar(page, {
    people: [{ key: 'author', all: t('All authors'), logins: items.map((i) => i.login) }, { key: 'reviewer', all: t('All reviewers'), logins: items.flatMap((i) => i.people) }],
    checks: [['stale', t('Stale only ({days} without activity)', { days: `> ${count(board.staleDays, 'day')}` })]], end: foldAllButton(),
  })}<div class="stack" id="pulls-view"></div>`;
  wireFilters(el, page, (filters) => {
    const shown = filterPulls(data, items, filters, page.owner);
    const lines = [{ label: t('Opened'), times: shown.items.map((i) => i.created) }, { label: t('Merged'), times: shown.items.filter((i) => i.state === 'merged').map((i) => i.closed) }];
    $('#pulls-view', el).innerHTML = `${fold('pulls-overview', t('Overview'), overview(shown, lines, page))}${boardHtml(shown.board, page)}`;
    drawDaily('pulls-opened', lines);
  });
  wireFolds(el);
}
