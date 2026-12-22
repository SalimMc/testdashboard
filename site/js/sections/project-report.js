/**
 * @file Cards of the "Projects" section: one short report per repository (data: scripts/lib/repo-report.js), with its
 * state, its curve, the last 30 days, what is waiting and the latest commit.
 */

import { sparkline } from '../core/figures.js';
import { ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, later, t } from '../core/i18n.js';
import { commitUrl } from '../core/links.js';
import { faces, link, nameOf, pill } from '../core/ui.js';

/** States, the liveliest first: [id, name, tone, rule]. */
const STATES = [
  ['active', later('Active'), 'ok', later('a commit in the last two weeks')],
  ['slow', later('Slowing down'), 'info', later('no commit for two weeks')],
  ['quiet', later('Quiet'), 'warn', later('no commit for two months')],
  ['abandoned', later('Abandoned'), 'bad', later('no commit for six months')],
  ['archived', later('Archived'), '', later('read-only on GitHub')],
  ['empty', later('No commit yet'), '', later('nothing was written yet')],
];

const stateOf = (id) => STATES.find(([state]) => state === id);

/** Periods drawn on the curve. */
const DRAWN = 26;

/**
 * Pace of the last 30 days, compared with the 30 days before.
 * @param {object} r - Report.
 * @returns {string} Plain text.
 */
export function pace({ recent, before, isNew, latest }) {
  if (!latest) return t('Nothing was written yet.');
  if (!recent) return t('Nothing in the last 30 days: the latest commit was written {when}.', { when: ago(latest.time) });
  if (isNew) return t('Started in the last 30 days.');
  const change = before ? Math.round((100 * (recent - before)) / before) : null;
  if (change == null) return t('Moving again: nothing in the 30 days before.');
  if (Math.abs(change) < 10) return t('As busy as the 30 days before.');
  return change > 0 ? t('{n}% more commits than in the 30 days before.', { n: fmtNum(change) }) : t('{n}% fewer commits than in the 30 days before.', { n: fmtNum(-change) });
}

/**
 * Figure of the last 30 days.
 * @param {number} value - Value.
 * @param {string} name - What it counts (plain text).
 * @returns {string} HTML.
 */
const figure = (value, name) => `<div class="${value ? '' : 'none'}"><b>${fmtNum(value)}</b><span>${esc(name)}</span></div>`;

/**
 * What somebody should look at.
 * @param {object} row - Repository.
 * @returns {string} HTML of pills; empty when nothing is waiting.
 */
const waiting = ({ report, openPulls, openIssues }) => [
  report.waiting ? pill(t('{n} PRs without news for a week', { n: fmtNum(report.waiting) }), 'warn') : openPulls ? pill(count(openPulls, 'open pull request'), 'info') : '',
  openIssues ? pill(count(openIssues, 'open issue')) : '',
].join('');

/**
 * Card of one repository; the whole card opens its page.
 * @param {object} row - Entry of data.repos.
 * @param {number[]} commits - Commits per period.
 * @param {boolean} short - Show the name without the owner.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function reportCard(row, commits, short, page) {
  const { report: r } = row;
  const [, state, tone, rule] = stateOf(r.state);
  const hash = page.repoHash?.(row.repo);
  const name = short ? baseName(row.repo) : row.repo;
  const solved = r.allIssues ? Math.round((100 * r.closedIssues) / r.allIssues) : 0;
  return `<article class="card project report state-${r.state}"><header><h3>${hash ? `<a href="${esc(hash)}">${esc(name)}</a>` : link(row.url, name)}</h3><span title="${esc(t(rule))}">${pill(t(state), tone)}</span></header>
    ${row.description ? `<p class="muted small" dir="auto">${esc(row.description)}</p>` : ''}${sparkline(commits.slice(-DRAWN))}
    <p class="small">${esc(pace(r))}</p>
    <div class="month" title="${esc(t('in the last 30 days'))}">${figure(r.recent, t('commits'))}${figure(r.merged, t('PRs merged'))}${figure(r.solved, t('issues solved'))}${figure(r.opened, t('issues opened'))}</div>
    ${r.allIssues ? `<div class="small report-issues"><div class="project-share"><i style="width:${solved}%"></i></div><span class="muted">${esc(t('{n}% of the issues are solved', { n: fmtNum(solved) }))}</span></div>` : ''}
    <div class="chips">${waiting(row)}${r.tag ? pill(r.tag.tag, 'ok') : ''}</div>
    ${r.latest ? `<footer>${r.people.length ? faces(r.people, page.people) : ''}<a class="item" dir="auto" href="${esc(commitUrl(page, { ...r.latest, repo: row.repo }))}" target="_blank" rel="noopener" title="${esc(nameOf(r.latest.login, page.people))}"><bdi>${esc(r.latest.subject)}</bdi></a>
      <span class="muted small">${esc(ago(r.latest.time))}</span></footer>` : ''}</article>`;
}

/**
 * The cards, under the number of repositories in each state.
 * @param {object} data - Section data.
 * @param {boolean} short - Show the names without the owner.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
export function reportCards({ repos, perRepo }, short, page) {
  const order = (r) => STATES.indexOf(stateOf(r.report.state));
  const states = STATES.map(([id, name, tone, rule]) => ({ name, tone, rule, n: repos.filter((r) => r.report.state === id).length })).filter((s) => s.n);
  const commits = new Map(perRepo.map((p) => [p.repo, p.commits]));
  const sorted = [...repos].sort((a, b) => order(a) - order(b) || b.report.recent - a.report.recent);
  return `<div class="chips report-states">${states.map((s) => `<span title="${esc(t(s.rule))}">${pill(`${t(s.name)} · ${fmtNum(s.n)}`, s.tone)}</span>`).join('')}</div>
    <div class="projects">${sorted.map((r) => reportCard(r, commits.get(r.repo) || [], short, page)).join('')}</div>`;
}
