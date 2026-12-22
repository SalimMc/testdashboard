/**
 * @file The buddies of a person (`settings.buddies`) on the second screen, read live and shown as a scene: what people did on GitHub in
 * the last days, in any public repository, and what happened in the repositories and the organizations that are followed. One search
 * covers the pull requests and issues of all the people; the rest is searched one buddy at a time, so they take turns.
 */

import { ago, baseName, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { pictureOf } from '../core/identity.js';
import { avatar, nameOf } from '../core/ui.js';
import { eventLink, KINDS, peopleOf, textOf } from './event-view.js';
import { commitEvents, itemEvents, itemKey, mergeFeed, search } from './github.js';
import { scene } from './scene.js';

const DAY = 86400000;
/** Days of news. */
const RECENT_DAYS = 7;
/** Time during which a row stands out. */
const FRESH_MS = 15 * 60000;
/** More rows than any screen can hold: those that do not fit are hidden by the style sheet. */
const MAX_ROWS = 14;
/** Rows of a buddy before those of the others: somebody busy does not hide them. */
const FIRST_ROWS = 3;
/** Commits read at once. A row of as many can stand for more. */
const MAX_COMMITS = 30;
/** Events kept per buddy, before the commits of a same repository are put together. */
const MAX_EVENTS = 60;

/**
 * Searches of one minute: four at most, whatever the number of buddies.
 * @param {number} minute - Minutes since the screen opened.
 * @param {{people: string[], places: string[]} | null} buddies - Logins of people; organizations and "owner/name".
 * @param {number} [now] - Time (ms).
 * @returns {{kind: 'buddyItems'|'buddyCommits', limit: 'search', path: string}[]} What to read.
 */
export function buddyReads(minute, buddies, now = Date.now()) {
  const { people = [], places = [] } = buddies || {};
  const since = new Date(now - RECENT_DAYS * DAY).toISOString().slice(0, 10);
  const items = (who) => search('buddyItems', 'issues?sort=updated', `${who} updated:>=${since}`);
  const commits = (who) => search('buddyCommits', 'commits?sort=committer-date', `${who} committer-date:>=${since}`, MAX_COMMITS);
  const reads = [];
  if (people.length) {
    const even = minute % 2 === 0;
    const turn = Math.floor(minute / 2) * 3 + (even ? 0 : 1); // three people every two minutes
    const picked = [...new Set((even ? [turn] : [turn, turn + 1]).map((i) => people[i % people.length]))];
    if (even) reads.push(items(people.map((login) => `author:${login}`).join(' ')));
    reads.push(...picked.map((login) => commits(`author:${login}`)));
  }
  if (places.length) {
    const place = places[minute % places.length];
    const where = `${place.includes('/') ? 'repo' : 'org'}:${place}`;
    reads.push(items(where), commits(where));
  }
  return reads;
}

/**
 * Events of the buddies in an answer. GitHub ignores a login that does not exist and then answers with anybody's work: only
 * what is followed is kept. Bots are left out of the repositories and organizations, where they would hide what people do.
 * @param {'buddyItems'|'buddyCommits'} kind - What was read.
 * @param {object[]} found - Items of the search.
 * @param {{people: string[], places: string[]}} buddies - See buddyReads().
 * @param {number} [now] - Time (ms).
 * @returns {object[]} Events (github.js), with `place`, the repository or organization followed they come from, if any. An open item counts
 *   from the day it was opened: later activity can be anybody's.
 */
export function buddyEvents(kind, found, { people, places }, now = Date.now()) {
  const known = new Set(people.map((login) => login.toLowerCase()));
  const placeOf = (repo) => places.find((place) => `${repo}/`.toLowerCase().startsWith(`${place}/`.toLowerCase()));
  const events = kind === 'buddyCommits'
    ? commitEvents(found.filter((c) => c.author || placeOf(c.repository.full_name))) // without an account, the name can be anybody's
    : itemEvents(found.map((i) => (i.state === 'open' ? { ...i, updated_at: i.created_at } : i)));
  return events.filter((e) => Date.parse(e.time) > now - RECENT_DAYS * DAY).flatMap((event) => {
    const place = placeOf(event.repo);
    if (place) return event.login?.endsWith('[bot]') ? [] : [{ ...event, place }];
    return known.has(event.login?.toLowerCase()) ? [event] : [];
  });
}

/** Buddy an event is the news of. */
const buddyOf = ({ place, login }) => place || login;

/**
 * Adds what was just read to the news, and keeps the last events of each buddy.
 * @param {object[]} news - Events shown, newest first.
 * @param {object[]} found - Events just read.
 * @param {Set<string>} met - See mergeFeed().
 * @returns {{news: object[], changed: boolean}} Newest first, and whether one had never been met.
 */
export function addNews(news, found, met) {
  const { feed, fresh } = mergeFeed(news, found, met, Infinity);
  const kept = new Map();
  return {
    news: feed.filter((event) => {
      kept.set(buddyOf(event), (kept.get(buddyOf(event)) || 0) + 1);
      return kept.get(buddyOf(event)) <= MAX_EVENTS;
    }),
    changed: fresh.length > 0,
  };
}

/**
 * Rows of the scene: the commits of a buddy in a repository share one, a pull request or an issue only shows its last step.
 * @param {object[]} news - Events, newest first.
 * @returns {object[]} Events with `times`, how many commits the row stands for; newest first, but the fourth row of a buddy and the
 *   next ones come last.
 */
export function buddyRows(news) {
  const rows = new Map();
  for (const event of news) {
    const key = { commit: `${buddyOf(event)} ${event.repo}`, release: event.id }[event.kind] || itemKey(event);
    const row = rows.get(key);
    if (row) row.times += event.kind === 'commit' ? 1 : 0;
    else rows.set(key, { ...event, times: 1 });
  }
  const shown = new Map();
  const [first, rest] = [[], []];
  for (const row of rows.values()) {
    const buddy = buddyOf(row);
    shown.set(buddy, (shown.get(buddy) || 0) + 1);
    (shown.get(buddy) <= FIRST_ROWS ? first : rest).push(row);
  }
  return [...first, ...rest];
}

/**
 * Row of the scene: a person and where they worked, or a followed repository and who worked there.
 * @param {object} event - From buddyRows().
 * @param {number} i - Place in the list.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function rowHtml(event, i, page) {
  const people = peopleOf(event, page);
  const [name, repo] = [event.login && nameOf(event.login, people), baseName(event.repo)];
  const [title, detail] = event.place ? [repo, name] : [name, repo];
  const face = event.place ? `<img class="avatar" src="${esc(pictureOf({ kind: 'user', login: event.repo.split('/')[0] }))}" alt="">` : avatar(event.login, people);
  const what = event.times > 1 ? `${event.times >= MAX_COMMITS ? '≥ ' : ''}${count(event.times, 'commit')}` : textOf(event);
  return `<li style="--i:${i}"${Date.now() - Date.parse(event.time) < FRESH_MS ? ' class="fresh"' : ''}><span class="buddy-face">${face}<i>${KINDS[event.kind][0]}</i></span>
    <div><p><b><bdi>${esc(title)}</bdi></b> <span class="muted">${esc(what)}</span></p>${eventLink(event, page)}<span class="muted">${detail ? `<bdi>${esc(detail)}</bdi> · ` : ''}${esc(ago(event.time))}</span></div></li>`;
}

/**
 * The scene: what is new, as many rows as fit.
 * @param {{buddies: {news: object[]} | null}} facts - Facts (facts.js).
 * @param {object} page - Page context.
 * @returns {string} HTML; empty until something is known.
 */
export function buddies({ buddies: known }, page) {
  if (!known?.news.length) return '';
  return scene(t('News from your buddies'), `<ul class="wall-buddies">${buddyRows(known.news).slice(0, MAX_ROWS).map((event, i) => rowHtml(event, i, page)).join('')}</ul>`);
}
