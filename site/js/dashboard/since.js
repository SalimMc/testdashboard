/**
 * @file Strip above the sections: what happened on GitHub since the data was built ("5 commits · 1 pull request"), and the
 * list when it is opened. What happens while the page is open is also announced in a corner (js/wall/news.js). The numbers of
 * the sections stay those of data.json: only a build can count them again.
 */

import { $, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { wallRepos } from '../wall/facts.js';
import { newsOf } from '../wall/event-view.js';
import { eventRow } from '../wall/feed.js';
import { commitEvents, itemEvents, readGitHub, searches } from '../wall/github.js';
import { createNews, newsAmong } from '../wall/news.js';

const PERIOD = 60000;
/** Most results read for each search: the most GitHub gives at once. */
const MAX = 100;
/** Rows of the list. */
const ROWS = 12;

/**
 * What happened since a date.
 * @param {{items?: object, commits?: object}} answers - Answers of the searches (js/wall/github.js).
 * @param {string} since - ISO date.
 * @returns {{commits: number, pulls: number, issues: number, events: object[]}} Commits, pull requests and issues touched, and the
 *   events, newest first.
 */
export function eventsSince({ items, commits }, since) {
  const after = (events) => events.filter((e) => Date.parse(e.time) > Date.parse(since));
  const touched = after(itemEvents(items?.items || []));
  const made = after(commitEvents(commits?.items || []));
  const pulls = touched.filter((e) => e.pull).length;
  return {
    commits: commits?.total_count > MAX ? commits.total_count : made.length, // beyond a page, merge commits are counted too
    pulls,
    issues: touched.length - pulls,
    events: [...touched, ...made].sort((a, b) => Date.parse(b.time) - Date.parse(a.time)),
  };
}

/**
 * Follows GitHub for the strip: every minute while the page can be seen.
 * @param {HTMLDetailsElement} box - Strip: a <summary> and an <ol>.
 * @param {HTMLElement} corner - Where what has just happened is announced.
 * @returns {(data: object | null, page?: object, options?: {quiet?: boolean}) => void} Shows the strip for this data.json and this page context,
 *   in the current language, or only announces when `quiet`; null hides it and stops the requests.
 */
export function watchSince(box, corner) {
  const started = Date.now();
  const announce = createNews(corner);
  let data = null;
  let page;
  let silent = false;
  let answers = {}; // of the searches, for the data built at `version`
  let version;
  let readAt = 0;
  let until = 0; // when GitHub refuses

  const draw = () => {
    const { commits, pulls, issues, events } = data ? eventsSince(answers, version) : { events: [] };
    const news = newsAmong(events, started);
    if (news) announce(newsOf(news, page));
    box.hidden = silent || !events.length;
    if (box.hidden) return;
    const counts = [commits && count(commits, 'commit'), pulls && count(pulls, 'pull request'), issues && count(issues, 'issue')].filter(Boolean);
    $('summary', box).innerHTML = `<span class="live-dot"></span><span class="muted">${esc(t('Since this update'))}</span> <b>${counts.map(esc).join(' · ')}</b>`;
    $('ol', box).innerHTML = events.slice(0, ROWS).map((e) => eventRow(e, page)).join('');
  };
  const read = async () => {
    if (!data || document.hidden || Date.now() < Math.max(readAt + PERIOD, until)) return;
    readAt = Date.now();
    const asked = version;
    for (const { kind, path } of searches(wallRepos(data), { commits: asked, items: asked, max: MAX })) {
      const answer = await readGitHub(path);
      if (version !== asked) return; // newer data arrived
      if (answer.data) answers[kind] = answer.data;
      if (answer.until) {
        until = answer.until;
        break;
      }
    }
    draw();
  };
  setInterval(read, PERIOD / 4);
  document.addEventListener('visibilitychange', read);

  return (next, context, { quiet = false } = {}) => {
    if (next && next.generatedAt !== version) {
      version = next.generatedAt;
      answers = {};
      readAt = 0;
    }
    data = next;
    page = context;
    silent = quiet;
    draw();
    read();
  };
}
