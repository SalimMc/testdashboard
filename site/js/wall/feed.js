/**
 * @file Live part of the second screen: the feed of what happens in the repositories, the announcement of what is new,
 * and the state of the checks. It starts with the commits of data.json, then reads GitHub every minute (github.js).
 */

import { $, ago, baseName, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { nameOf } from '../core/ui.js';
import { addNews, buddyEvents, buddyReads } from './buddies.js';
import { eventLink, KINDS, newsOf, peopleOf, textOf } from './event-view.js';
import { commitEvents, itemEvents, itemKey, mergeFeed, mergeOpen, nextReads, openItems, readGitHub, runState } from './github.js';
import { everyMinute } from './loop.js';
import { newsAmong } from './news.js';

const MINUTE = 60000;

/**
 * Row of the feed.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @param {Set<string>} [fresh] - Events that have just arrived.
 * @returns {string} HTML.
 */
export function eventRow(event, page, fresh) {
  const [mark] = KINDS[event.kind];
  return `<li${fresh?.has(event.id) ? ' class="fresh"' : ''}><span class="feed-mark" title="${esc(textOf(event))}">${mark}</span><div>${eventLink(event, page)}
    <span class="muted small"><bdi>${esc(nameOf(event.login, peopleOf(event, page)))}</bdi>${event.repo ? ` · <bdi>${esc(baseName(event.repo))}</bdi>` : ''} · ${esc(ago(event.time))}</span></div></li>`;
}

/**
 * Follows the repositories until the page closes.
 * @param {HTMLElement} wall - Page.
 * @param {{repos: string[], facts: object, page: object, since: string, signal: AbortSignal, onChange: (scenes: string[]) => void, announce: (news: object) => void}} options - Repositories
 *   followed, facts whose count of today goes up with each new commit, page context, date of data.json, what ends it, what to do when the facts of
 *   these scenes changed, and how to announce something (news.js).
 * @returns {void}
 */
export function followGitHub(wall, { repos, facts, page, since, signal, onChange, announce: tell }) {
  let feed = facts.commits.map((c) => ({ id: c.sha, kind: 'commit', repo: c.repo, sha: c.sha, title: c.subject, login: c.login || page.target.login, time: new Date(c.time * 1000).toISOString() }));
  const seen = new Set(feed.map((e) => e.id));
  const started = Date.now();
  const until = { search: 0, core: 0 }; // when GitHub refuses, per limit

  const draw = (fresh = []) => {
    const ids = new Set(fresh.map((e) => e.id));
    $('.wall-feed ol', wall).innerHTML = feed.map((e) => eventRow(e, page, ids)).join('') || `<li class="muted">${esc(t('Nothing yet.'))}</li>`;
  };
  const announce = (event) => tell(newsOf(event, page));
  const receive = (events) => {
    const merged = mergeFeed(feed, events.filter((e) => e.time), seen);
    feed = merged.feed;
    const isNew = (e) => Date.parse(e.time) > started - MINUTE; // what happened before the page opened is not news
    const today = new Date().toISOString().slice(0, 10);
    const mine = (e) => !facts.me || e.login === facts.me.login;
    const more = merged.fresh.filter((e) => e.kind === 'commit' && e.time > since && e.time.startsWith(today) && mine(e)).length;
    if (more && facts.today?.word === 'commit') {
      facts.today.n += more;
      onChange(['today', 'days']);
    }
    draw(merged.fresh.filter(isNew));
    const news = newsAmong(merged.fresh, started);
    if (news) announce(news);
  };
  let asked = null; // reviews known from GitHub
  const showReviews = (found) => {
    const news = asked && found.find((c) => !asked.has(itemKey(c)));
    const { items, changed } = mergeOpen(facts.waiting, found, repos);
    asked = new Set(found.map(itemKey));
    facts.waiting = items;
    if (changed) onChange(['reviews']);
    if (news) announce({ ...news, kind: 'review' });
  };
  const showIssues = (found) => {
    const { items, changed } = mergeOpen(facts.me.issues, found, repos);
    facts.me.issues = items;
    if (changed) onChange(['issues']);
  };
  const met = new Set(); // news of the buddies
  const showBuddies = (kind) => ({ items }) => {
    const { news, changed } = addNews(facts.buddies.news, buddyEvents(kind, items, facts.buddies), met);
    facts.buddies.news = news;
    if (changed) onChange(['buddies']);
  };
  const showChecks = (run) => {
    if (!run) return;
    wall.dataset.checks = run.state; // the edge of the screen says it; only a failure is written
    Object.assign($('.wall-ci', wall), { hidden: run.state !== 'bad', href: run.url, textContent: `${t('Checks failed')} · ${run.branch}`, title: run.name });
  };
  const use = {
    items: (data) => receive(itemEvents(data.items)), commits: (data) => receive(commitEvents(data.items)), runs: (data) => showChecks(runState(data)),
    reviews: (data) => showReviews(openItems(data.items)), issues: (data) => showIssues(openItems(data.items)),
    buddyItems: showBuddies('buddyItems'), buddyCommits: showBuddies('buddyCommits'),
  };

  draw();
  everyMinute(async (minute) => {
    const reads = [...nextReads(minute, repos, since.slice(0, 10), facts.me?.login), ...buddyReads(minute, facts.buddies)];
    for (const { kind, limit, path } of reads) {
      if (Date.now() < until[limit]) continue;
      const answer = await readGitHub(path);
      if (signal.aborted) return;
      if (answer.data) use[kind](answer.data);
      if (answer.until) until[limit] = answer.until;
      $('.live-dot', wall).classList.toggle('off', !answer.data);
    }
    draw(); // the ages go on
  }, signal);
}
