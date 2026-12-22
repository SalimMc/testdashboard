/**
 * @file Renderer of the "Screens" section (data: scripts/analyzers/repo/screens.js): how far the app is, then every screen
 * by feature, as cards (screen-card.js) or on a timeline (screen-timeline.js), with filters.
 */

import { filterSelect } from '../core/filters.js';
import { $, $$, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { faces, nameOf, onSwitch, pill, switcher } from '../core/ui.js';
import { screenCard } from './screen-card.js';
import { STATUSES, statusBar } from './screen-status.js';
import { timeline } from './screen-timeline.js';

const filesOf = (u) => [u.screen, u.viewModel].filter(Boolean);

/**
 * People of a screen: those who started its files, or the assignees of its issues while it is only planned.
 * @param {object} u - Unit.
 * @returns {string[]} Logins.
 */
const authorsOf = (u) => (filesOf(u).length ? filesOf(u).map((f) => f.creator).filter(Boolean) : u.issues.flatMap((i) => i.people));

/**
 * Screens kept by the filters.
 * @param {object[]} units - Units.
 * @param {{feature?: string, query?: string, author?: string, status?: string, issues?: boolean}} by - Filters, empty ones keep everything.
 * @returns {object[]} Units.
 */
export function filterUnits(units, { feature, query = '', author, status, issues }) {
  const needle = query.trim().toLowerCase();
  return units.filter((u) => (!feature || u.feature === feature) && (!status || u.status === status) && (!issues || u.issues.length)
    && (!author || authorsOf(u).includes(author)) && (!needle || [u.key, u.feature, ...filesOf(u).map((f) => f.path)].join(' ').toLowerCase().includes(needle)));
}

/**
 * A feature: how far it is, who works on it, and its cards.
 * @param {string} name - Feature.
 * @param {object[]} all - Its units.
 * @param {object[]} shown - Those kept by the filters.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function featureBlock(name, all, shown, page) {
  const people = [...new Set(all.flatMap((u) => filesOf(u).flatMap((f) => f.people)))];
  return `<div class="feature"><header><h3>${esc(name)}</h3>${pill(count(all.length, 'screen'))}${statusBar(all)}
    ${people.length ? `<span class="muted small">${esc(t('Contributors'))}</span>${faces(people, page.people)}` : ''}${people.length === 1 ? pill(t('only one person knows it'), 'warn') : ''}</header>
    <div class="units">${shown.map((u) => screenCard(u, page)).join('')}</div></div>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { units, counts } = data;
  const features = [...new Set(units.map((u) => u.feature))];
  const authors = [...new Set(units.flatMap(authorsOf))].map((login) => [login, nameOf(login, page.people)]).sort((a, b) => a[1].localeCompare(b[1]));
  const done = units.length ? Math.round((100 * (counts.developed + counts.finalized)) / units.length) : 0;
  el.innerHTML = `<div class="card"><div class="card-head"><h3>${esc(count(units.length, 'screen'))} · ${esc(t('{n}% developed', { n: fmtNum(done) }))}</h3>
      <span class="muted small">${esc(t('deduced from the code, the tests, the pull requests and the issues'))}</span></div>${statusBar(units)}
      <p class="status-legend">${STATUSES.map(([id, name, rule]) => `<span title="${esc(t(rule))}"><i class="status-${id}"></i>${esc(t(name))} <b>${fmtNum(counts[id])}</b></span>`).join('')}</p></div>
    <div class="toolbar">${switcher('screens-view', [['cards', t('Cards')], ['timeline', t('Timeline')]], 'cards')}
      <input type="search" id="screens-query" placeholder="${esc(t('Find a screen'))}" aria-label="${esc(t('Find a screen'))}">
      ${filterSelect('screens-author', t('All authors'), authors)}${filterSelect('screens-status', t('All statuses'), STATUSES.map(([id, name]) => [id, t(name)]))}
      <label class="check"><input type="checkbox" id="screens-issues"> ${esc(t('With open issues'))}</label></div>
    ${features.length > 1 ? switcher('screens-feature', [['', t('All features')], ...features.map((f) => [f, f])], '') : ''}
    <div id="screens-list" class="stack"></div>`;
  const choice = { view: 'cards', feature: '' };
  const draw = () => {
    const shown = filterUnits(units, { feature: choice.feature, query: $('#screens-query', el).value, author: $('#screens-author', el).value, status: $('#screens-status', el).value, issues: $('#screens-issues', el).checked });
    const of = (list, f) => list.filter((u) => u.feature === f);
    const cards = () => features.filter((f) => of(shown, f).length).map((f) => featureBlock(f, of(units, f), of(shown, f), page)).join('');
    $('#screens-list', el).innerHTML = !shown.length ? `<div class="empty">${esc(t('No screen matches.'))}</div>` : choice.view === 'timeline' ? timeline(shown) : cards();
  };
  onSwitch(el, 'screens-view', (view) => { choice.view = view; draw(); });
  onSwitch(el, 'screens-feature', (feature) => { choice.feature = feature; draw(); });
  for (const input of $$('.toolbar input, .toolbar select', el)) input.addEventListener('input', draw);
  draw();
}
