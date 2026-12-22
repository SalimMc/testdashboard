/**
 * @file Renderer of the "Badges" section (data: scripts/analyzers/repo/badges.js): podium of the people with the most
 * badges, moments nobody can take away, and records that can still be taken (a click opens their ranking: ranking.js).
 */

import { fmtDate } from '../core/dates.js';
import { foldRest } from '../core/fold.js';
import { $$, ago, esc, fmtNum } from '../core/format.js';
import { count, language, t } from '../core/i18n.js';
import { counter } from '../core/motion.js';
import { avatar, card, faces, nameOf, person, pill } from '../core/ui.js';
import { FIXED } from './awards-catalog.js';
import { FAMILIES, LIVE } from './awards-live.js';
import { holdersOf, openRanking, valueOf, who } from './ranking.js';

const CROWN = `<svg class="crown" viewBox="0 0 64 46" aria-hidden="true"><path d="M6 16 L19 28 L32 8 L45 28 L58 16 L53 38 H11 Z"/><rect x="10" y="35" width="44" height="8" rx="2"/>
  <circle cx="6" cy="14" r="4"/><circle cx="32" cy="6" r="4.5"/><circle cx="58" cy="14" r="4"/></svg>`;

/** A badge is new for a day. */
const NEW = 86400;

/**
 * Whether something happened less than a day ago.
 * @param {number | undefined} time - Unix seconds.
 * @returns {boolean} True when it is new.
 */
const isNew = (time) => time != null && Date.now() / 1000 - time < NEW;

/** Corner of the badges that are new. */
const newTag = (time) => (isNew(time) ? `<span class="new">${esc(t('New'))}</span>` : '');

/**
 * Who has just taken a record, and from whom.
 * @param {object} badge - Live badge.
 * @param {object} page - Page context.
 * @returns {string} HTML; empty when it did not change during the last day.
 */
function change({ taken }, page) {
  if (!isNew(taken?.at)) return '';
  const names = (logins) => new Intl.ListFormat(language().locale).format(logins.map((login) => nameOf(login, page.people)));
  const params = { by: names(taken.by), from: names(taken.from), when: ago(taken.at) };
  const text = taken.from.length ? t('{by} took it from {from}, {when}', params) : t('{by} got it, {when}', params);
  return `<p class="taken small">${taken.from.length ? `${faces(taken.from, page.people)}<span class="arrow">→</span>` : ''}${faces(taken.by, page.people)}<span>${esc(text)}</span></p>`;
}

/**
 * How many badges of each kind.
 * @param {{live: number, fixed: number}} row - Row of the tally.
 * @returns {string} Plain text.
 */
const split = (row) => `${t('{n} records', { n: fmtNum(row.live) })} · ${t('{n} moments', { n: fmtNum(row.fixed) })}`;

/**
 * The three people with the most badges on a podium, the others as cards.
 * @param {object[]} tally - Rows, most badges first.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function podium(tally, page) {
  const metals = [3, 2, 1]; // gold, silver, bronze: the metals of the achievements
  const spot = (r, i) => `<div class="spot spot-${i + 1} metal-${metals[i]}">${CROWN}<span class="spot-face">${avatar(r.login, page.people)}</span><b><bdi>${esc(nameOf(r.login, page.people))}</bdi></b>
    <strong>${counter(r.live + r.fixed)}</strong><span class="muted small">${esc(split(r))}</span><div class="step">${i + 1}</div></div>`;
  const others = (rows) => `<div class="tallies">${rows.map((r) => `<div class="tally">${person(r.login, page.people)}<strong>${counter(r.live + r.fixed)}</strong><span class="muted small">${esc(split(r))}</span></div>`).join('')}</div>`;
  return `<div class="podium">${tally.slice(0, 3).map(spot).join('')}</div>${tally.length > 3 ? foldRest(tally.slice(3), others) : ''}`;
}

/**
 * Card of a record: its holders. The whole card is a button that opens the ranking.
 * @param {object} badge - Live badge.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function record(badge, page) {
  const [icon, name, rule] = LIVE[badge.id];
  const holders = holdersOf(badge);
  return `<article class="card badge badge-record" data-record="${esc(badge.id)}"><button type="button" aria-haspopup="dialog" aria-label="${esc(`${t(name)}: ${t('Ranking')}`)}"></button>${newTag(badge.taken?.at)}
    <span class="badge-icon" aria-hidden="true">${icon}</span><div><h3>${esc(t(name))}</h3><p class="muted small">${esc(t(rule))}</p>
    ${holders.slice(0, 3).map((row) => who(row, page)).join('')}${holders.length > 3 ? pill(`+${holders.length - 3}`) : ''}${pill(valueOf(badge.id, holders[0]), 'info')}${holders.length > 1 ? pill(t('tie'), 'warn') : ''}${change(badge, page)}</div></article>`;
}

/**
 * Card of a moment.
 * @param {object} badge - Fixed badge.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function moment({ id, n, login, t: time }, page) {
  const [icon, name, rule] = FIXED[id];
  const params = { n: fmtNum(n) };
  return `<article class="card badge">${newTag(time)}<span class="badge-icon" aria-hidden="true">${icon}</span><div><h3>${esc(t(name, params))}</h3><p class="muted small">${esc(t(rule, params))}</p>${person(login, page.people)}${pill(fmtDate(time), 'info')}</div></article>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  if (!data.tally.length) {
    el.innerHTML = card(t('Badges'), `<p class="empty">${esc(t('Nothing yet.'))}</p>`);
    return;
  }
  const part = (title, note, items, body) => (items.length ? `<div class="part"><h2>${esc(title)}</h2><span class="muted small">${esc(note)}</span></div>${body}` : '');
  const grid = (items, draw) => `<div class="badges">${items.map((b) => draw(b, page)).join('')}</div>`;
  const known = data.live.filter((b) => LIVE[b.id]);
  const fresh = [...known.filter((b) => isNew(b.taken?.at)).sort((a, b) => b.taken.at - a.taken.at).map((b) => record(b, page)), ...data.fixed.filter((b) => isNew(b.t)).map((b) => moment(b, page))];
  const families = FAMILIES.map(([name, records]) => ({ name, items: Object.keys(records).map((id) => known.find((b) => b.id === id)).filter(Boolean) })).filter((f) => f.items.length)
    .map((f) => `<h3 class="family">${esc(t(f.name))} <span class="muted small">${fmtNum(f.items.length)}</span></h3>${grid(f.items, record)}`).join('');
  el.innerHTML = `${card(t('Badges per person'), podium(data.tally, page), count(data.live.length + data.fixed.length, 'badge'))}
    ${part(t('Last 24 hours'), t('badges that have just changed hands'), fresh, `<div class="badges">${fresh.join('')}</div>`)}
    ${part(t('Moments'), t('nobody can take them away'), data.fixed, grid(data.fixed, moment))}
    ${part(t('Records'), t('anybody can still take them: click on one to see the ranking'), known, families)}`;
  for (const item of $$('.badge-record', el)) {
    item.addEventListener('click', ({ target }) => {
      if (!target.closest('a')) openRanking(known.find((b) => b.id === item.dataset.record), page, item);
    });
  }
}
