/**
 * @file Renderer of the "Issues" section (data: scripts/analyzers/repo/issues.js): filters that apply to all of it, numbers and
 * charts, then what each person has to do and did during the period.
 */

import { fmtDate, thisPeriod } from '../core/dates.js';
import { filterBar, wireFilters } from '../core/filters.js';
import { foldRest } from '../core/fold.js';
import { $, ago, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { dailyCard, drawDaily } from '../core/period-chart.js';
import { barList, card, kpis, label, person, repoTag } from '../core/ui.js';
import { isTheirIssue, unpackItems } from '../shared/item-rows.js';
import { countPerName, issueNumbers } from '../shared/item-stats.js';

const TOP_LABELS = 20;

/**
 * Titled list of issues, scrolling when it is long.
 * @param {string} title - Title.
 * @param {string} tone - "info" or "ok".
 * @param {object[]} issues - Issues with their number, title, repository and labels.
 * @param {object} page - Page context.
 * @returns {string} HTML; empty without issues.
 */
const issueBox = (title, tone, issues, page) => (issues.length ? `<div class="issue-box ${tone}"><h4>${esc(title)}<span class="pill">${fmtNum(issues.length)}</span></h4>
  <ul class="list">${issues.map((i) => `<li>${itemLink(page, i)}${repoTag(i.repo)}${i.labels.map(label).join('')}</li>`).join('')}</ul></div>` : '');

/**
 * What each person has to do, and did.
 * @param {{open: object[], solved: object[]}} shown - Result of filterIssues().
 * @param {string[]} chosen - People chosen by the filters; empty for everybody.
 * @returns {{login: string, assigned: object[], solved: object[]}[]} People, those with the most issues first.
 */
export function issuesPerPerson({ open, solved }, chosen) {
  const logins = new Set([...open.flatMap((i) => i.assignees), ...solved.flatMap((i) => i.people)]);
  return [...logins].filter((login) => chosen.every((c) => c === login))
    .map((login) => ({ login, assigned: open.filter((i) => i.assignees.includes(login)), solved: solved.filter((i) => i.people.includes(login)) }))
    .sort((a, b) => b.assigned.length + b.solved.length - a.assigned.length - a.solved.length || a.login.localeCompare(b.login));
}

/**
 * Columns of the issues per person.
 * @param {{open: object[], solved: object[]}} shown - Result of filterIssues().
 * @param {string[]} chosen - People chosen by the filters.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function columnsOf(shown, chosen, page) {
  const unassigned = shown.open.filter((i) => !i.assignees.length);
  const columns = issuesPerPerson(shown, chosen).map((p) => `<section class="card person-issues"><h3>${person(p.login, page.people)}</h3>
    ${issueBox(t('Assigned now'), 'info', p.assigned, page)}${issueBox(thisPeriod('Closed'), 'ok', p.solved, page)}</section>`);
  if (unassigned.length) columns.push(`<section class="card person-issues"><h3>${esc(t('Nobody'))}</h3>${issueBox(t('Not assigned'), '', unassigned, page)}</section>`);
  return columns.length ? foldRest(columns, (part) => `<div class="people-board">${part.join('')}</div>`)
    : `<div class="card"><p class="empty">${esc(t('No issue is assigned, and none was closed in this period.'))}</p></div>`;
}

/**
 * What the filters leave of the section.
 * @param {object} data - Section data.
 * @param {object[]} items - Every issue (unpackItems()).
 * @param {string} [repo] - Repository chosen.
 * @param {string[]} chosen - People chosen: their issues are those of isTheirIssue().
 * @returns {{items: object[], open: object[], solved: object[]}} The same lists, shorter.
 */
export function filterIssues(data, items, repo, chosen) {
  const keep = (i, people) => (!repo || i.repo === repo) && chosen.every((login) => isTheirIssue({ login: i.login, people }, login));
  return { items: items.filter((i) => keep(i, i.people)), open: data.open.filter((i) => keep(i, i.assignees)), solved: data.solved.filter((i) => keep(i, i.people)) };
}

/**
 * Draws what is under the filters.
 * @param {HTMLElement} el - Element to fill.
 * @param {{items: object[], open: object[], solved: object[]}} shown - Result of filterIssues().
 * @param {string[]} chosen - People chosen by the filters.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
function draw(el, shown, chosen, data, page) {
  const n = issueNumbers(shown.items);
  const open = shown.open.map((i) => `<li>${itemLink(page, i)}${repoTag(i.repo)}${i.labels.map(label).join('')}${i.assignees.map((a) => person(a, page.people)).join('')}
    <span class="muted small">${esc(ago(i.created))}</span></li>`).join('');
  const labels = countPerName(shown.items, (i) => i.labels).slice(0, TOP_LABELS).map((l) => ({ name: l.name, value: l.total, text: t('{open} open / {total}', { open: fmtNum(l.open), total: fmtNum(l.total) }) }));
  const lines = [{ label: t('Opened'), times: shown.items.map((i) => i.created) }, { label: t('Closed'), times: shown.items.filter((i) => i.closed).map((i) => i.closed) }];
  el.innerHTML = `
    ${kpis([[t('Open'), n.open], [t('Completed'), n.completed], [t('Not planned'), n.notPlanned], [t('Median time to close'), n.medianDaysToClose == null ? '—' : count(n.medianDaysToClose, 'day')]])}
    ${dailyCard('issues-opened', t('Opened and closed'), lines)}
    <div class="grid2">
      ${card(t('Open issues'), `<ul class="list scroll">${open || `<li class="empty">${esc(t('No open issue.'))}</li>`}</ul>`, fmtNum(n.open))}
      ${card(t('Labels'), barList(labels))}
    </div>
    <div class="part"><h2>${esc(t('Issues per person'))}</h2><span class="muted small">${esc(t('assigned now · closed since {date}', { date: fmtDate(data.since) }))}</span></div>
    ${columnsOf(shown, chosen, page)}`;
  drawDaily('issues-opened', lines);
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
  el.innerHTML = `${filterBar(page, { people: [{ key: 'person', all: t('All people'), logins: items.flatMap((i) => [i.login, ...i.people]) }] })}<div class="stack" id="issues-view"></div>`;
  wireFilters(el, page, ({ repo, mine, person: login }) => {
    const chosen = [mine && page.owner, login].filter(Boolean);
    draw($('#issues-view', el), filterIssues(data, items, repo, chosen), chosen, data, page);
  });
}
