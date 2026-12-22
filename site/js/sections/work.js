/**
 * @file Renderer of the "Work" section of a profile (data: scripts/analyzers/user/work.js): how a person works in the
 * repositories of the dashboard, what they write and where.
 */

import { fmtDate, weekdayOrder } from '../core/dates.js';
import { dayClock, shareBar, sparkline } from '../core/figures.js';
import { ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { commitUrl, itemLink } from '../core/links.js';
import { drawMetrics, metricCard } from '../core/metric-chart.js';
import { barList, card, lineChange, link, pill, repoTag } from '../core/ui.js';
import { share, workFigures } from './profile-figures.js';

/** Languages with their own color; the others are added up. */
const LANGUAGES = 6;

/**
 * State of a pull request.
 * @param {{merged?: string, state: string}} p - Pull request.
 * @returns {string} HTML.
 */
const stateTag = (p) => (p.merged ? pill(t('merged'), 'ok') : p.state === 'open' ? pill(t('open'), 'info') : pill(t('closed'), 'bad'));

/**
 * When the person works: clock of the hours, days of the week, best day.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {string} HTML of two cards.
 */
function rhythm(data, page) {
  const hours = Array.from({ length: 24 }, (_, h) => data.heatmap.reduce((sum, row) => sum + row[h], 0));
  const week = weekdayOrder().map(({ index, name }) => ({ name, value: data.heatmap[index].reduce((a, b) => a + b, 0) }));
  const best = data.days.reduce((top, d) => (d[1] > top[1] ? d : top), ['', 0]);
  return card(t('When they work'), `<div class="rhythm">${dayClock(hours, t('busiest hour'))}<div>${barList(week)}</div></div>`, page.settings.timezone)
    + `<div class="stack">${best[1] ? `<div class="record"><span>${esc(t('Best day'))}</span><b>${esc(fmtDate(best[0]))}</b><p>${esc(count(best[1], 'commit'))} · ${esc(t('{n} per active day on average', { n: fmtNum(Math.round(data.commits / data.activeDays)) }))}</p></div>` : ''}
      ${card(t('Languages written'), languages(data.languages), t('lines added'))}</div>`;
}

/**
 * Share of each language in the lines added.
 * @param {{language: string, lines: number}[]} list - Languages, most lines first.
 * @returns {string} HTML.
 */
function languages(list) {
  const rest = list.slice(LANGUAGES).reduce((sum, l) => sum + l.lines, 0);
  const parts = list.slice(0, LANGUAGES).map((l) => ({ name: l.language, value: l.lines }));
  return parts.length ? shareBar(rest ? [...parts, { name: t('Other'), value: rest }] : parts, (n) => count(n, 'line')) : `<p class="empty">${esc(t('Nothing yet.'))}</p>`;
}

/**
 * Card of a repository: what the person did there, and its curve. The whole card opens the page of the repository.
 * @param {object} r - Row of `data.repos`.
 * @param {number[]} commits - Their commits per period.
 * @param {string | null} hash - Page of the repository in the dashboard; GitHub without it.
 * @returns {string} HTML.
 */
const project = (r, commits, hash) => `<article class="card project"><header><h3>${hash ? `<a href="${esc(hash)}">${esc(baseName(r.repo))}</a>` : link(`https://github.com/${r.repo}`, baseName(r.repo))}</h3><span class="muted small">${r.last ? esc(ago(r.last)) : ''}</span></header>
  ${r.description ? `<p class="muted small" dir="auto">${esc(r.description)}</p>` : ''}${sparkline(commits)}
  <div class="project-share" title="${esc(t('share: commits of this person among those of the repository'))}"><i style="width:${share(r.commits, r.allCommits)}"></i></div>
  <p class="small"><b>${share(r.commits, r.allCommits)}</b> <span class="muted">${esc(t('of the commits'))}</span></p>
  <footer>${pill(count(r.commits, 'commit'), 'info')}${pill(t('{n} PRs merged', { n: fmtNum(r.prsMerged) }))}${r.issuesSolved ? pill(t('{n} issues solved', { n: fmtNum(r.issuesSolved) })) : ''}${lineChange(r.add, r.del)}</footer></article>`;

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const list = (items, empty) => `<ul class="list scroll">${items.map((i) => `<li>${i}</li>`).join('') || `<li class="empty">${esc(empty)}</li>`}</ul>`;
  const commits = data.recent.map((c) => `<a class="grow item" href="${esc(commitUrl(page, c))}" target="_blank" rel="noopener"><bdi>${esc(c.subject)}</bdi></a>${repoTag(c.repo)}<span class="muted small">${esc(ago(c.time))}</span>`);
  const pulls = data.pulls.map((p) => `${itemLink(page, p)}${repoTag(p.repo)}${stateTag(p)}<span class="muted small">${esc(ago(p.merged || p.created))}</span>`);
  el.innerHTML = `
    ${page.together?.profile ? '' : `<div class="hero">${workFigures(data)}</div>`}
    <div class="projects">${data.repos.map((r, i) => project(r, data.perRepo[i].commits, page.repoHash?.(r.repo))).join('')}</div>
    <div class="grid2">${rhythm(data, page)}</div>
    ${metricCard('work-metrics')}
    <div class="grid2">
      ${card(t('Latest commits'), list(commits, t('No commits.')))}
      ${card(t('Latest pull requests'), list(pulls, t('No pull request.')))}
    </div>`;
  drawMetrics(el, 'work-metrics', data.weeks, data.perRepo.map((p) => ({ ...p, label: baseName(p.repo) })));
}
