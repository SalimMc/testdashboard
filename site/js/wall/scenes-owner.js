/**
 * @file Scenes of the second screen about what has to be done and what can be won. On the dashboard of a person they only show
 * what is theirs (owner-facts.js); on the others, the reviews and the records are those of everybody.
 */

import { fmtDate } from '../core/dates.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { count, later, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { counter } from '../core/motion.js';
import { avatar, pill, repoTag } from '../core/ui.js';
import { medal } from '../sections/achievements.js';
import { ACHIEVEMENTS } from '../sections/awards-catalog.js';
import { LIVE } from '../sections/awards-live.js';
import { places, valueOf, who } from '../sections/ranking.js';
import { pageOf, restScene, scene } from './scene.js';

const MAX_ROWS = 5;
/** Achievements close enough to be shown. */
const MAX_GOALS = 9;
/** Days of the year scene: 53 weeks, so that its last column is this one. */
const YEAR_DAYS = 371;
/** Per column of the board (scripts/lib/pull-board.js): text and tone. */
const STATES = { draft: [later('Draft'), ''], review: [later('Waiting for a review'), 'warn'], changes: [later('Changes requested'), 'bad'], approved: [later('Ready to merge'), 'ok'] };

/**
 * A number and the list it counts.
 * @param {object[]} items - Pull requests or issues.
 * @param {object} page - Page context.
 * @param {{before?: (item: object) => string, after: (item: object) => string}} parts - HTML around the link of each one.
 * @returns {string} HTML.
 */
const listOf = (items, page, { before = () => '', after }) => `<div class="wall-reviews"><b class="wall-big">${counter(items.length)}</b><ul class="list">${items.slice(0, MAX_ROWS).map((item, i) => `<li style="--i:${i}">${before(item)}${itemLink(page, item)}${repoTag(item.repo)}${after(item)}</li>`).join('')}</ul></div>`;

/** Pull requests to review, the one that has waited the longest first. */
export function reviews({ waiting, me }, page) {
  if (!waiting) return '';
  const title = me ? t('Waiting for your review') : t('To review');
  if (!waiting.length) return restScene(title, '🎉', me ? t('Nobody is waiting for your review. Enjoy it.') : t('No pull request is waiting. Enjoy it.'));
  return scene(title, listOf(waiting, page, { before: (c) => avatar(c.login, page.people), after: (c) => `<span class="muted">${esc(ago(c.updated))}</span>` }));
}

/** Open issues assigned to the person. */
export function issues({ me }, page) {
  if (!me?.issues.length) return '';
  return scene(t('On your plate'), listOf(me.issues, page, { after: (i) => `<span class="muted">${esc(ago(i.created))}</span>` }));
}

/** Open pull requests of the person, and what each one waits for. */
export function pulls({ me }, page) {
  if (!me?.pulls.length) return '';
  return scene(t('Your pull requests'), listOf(me.pulls, page, { after: (c) => pill(t(STATES[c.column][0]), STATES[c.column][1]) }));
}

/** A record: somebody's to take, or the person's to take and to keep in turn. Another one each time the scene comes back. */
export function record({ records, me }, page, turn) {
  const known = records.filter((r) => LIVE[r.id]);
  const kept = known.filter((r) => r.place === 1);
  const near = known.filter((r) => r.place !== 1);
  const list = !me ? known : (turn % 2 ? kept : near).length ? (turn % 2 ? kept : near) : known;
  if (!list.length) return '';
  const { id, ranking, repo, place } = list[(turn * 37) % list.length]; // 37: neighbours are about the same thing
  const [icon, name, rule] = LIVE[id];
  const title = !me ? t('Who will take it?') : place === 1 ? t('This record is yours') : t('Within your reach');
  const order = places(ranking);
  const isMe = ([login, , , partner]) => me && [login, partner].includes(me.login);
  return scene(title, `<div class="wall-record"><span class="wall-icon">${icon}</span><div><h3>${esc(t(name))}</h3><p class="muted">${esc(t(rule))}</p>${repoTag(repo)}
    <ol>${ranking.slice(0, 3).map((row, i) => `<li class="metal-${4 - order[i]}${isMe(row) ? ' mine' : ''}"><b class="place">${order[i]}</b>${who(row, page)}<b>${esc(valueOf(id, row))}</b></li>`).join('')}</ol></div></div>`);
}

/** The achievements whose next level is the closest, the next ones at each round. */
export function goals({ me }, page, turn) {
  if (!me?.goals.length) return '';
  return scene(t('Almost there'), `<ul class="wall-goals">${pageOf(me.goals.slice(0, MAX_GOALS), 3, turn).map(({ id, value, next, level }, i) => {
    const [icon, name, rule] = ACHIEVEMENTS[id];
    return `<li class="metal-${level}" style="--i:${i}">${medal(icon, level)}<div><h3>${esc(t(name))}</h3><p class="muted">${esc(t(rule))}</p><div class="progress"><i style="width:${((value / next) * 100).toFixed(1)}%"></i></div></div>
      <b>${counter(value)}<span class="muted"> / ${fmtNum(next)}</span></b></li>`;
  }).join('')}</ul>`);
}

/** A year of work, one light per day. */
export function year({ me }) {
  const shown = (me?.year || []).slice(-YEAR_DAYS);
  const busy = shown.filter(([, n]) => n);
  if (busy.length < 2) return '';
  const sorted = busy.map(([, n]) => n).sort((a, b) => a - b);
  const level = (n) => (n ? 1 + Math.min(3, Math.floor((sorted.findIndex((v) => v >= n) / sorted.length) * 4)) : 0);
  const [bestDay, best] = busy.reduce((a, b) => (b[1] > a[1] ? b : a));
  const first = (new Date(shown[0][0]).getUTCDay() + 6) % 7;
  return scene(t('Your year'), `<div class="wall-year" role="img" aria-label="${esc(count(busy.length, 'day'))}">${shown.map(([day, n], i) => `<i class="l${level(n)}${day === bestDay ? ' best' : ''}"${i ? '' : ` style="grid-row:${first + 1}"`}></i>`).join('')}</div>
    <dl class="wall-facts"><div><dt>${esc(t('Days with work'))}</dt><dd>${counter(busy.length)}</dd></div><div><dt>${esc(t('Biggest day'))}</dt><dd>${counter(best)} <span class="muted">${esc(fmtDate(bestDay))}</span></dd></div></dl>`);
}
