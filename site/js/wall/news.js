/**
 * @file Announcements: what has just happened, one after the other, in large over everything on the second screen and in a corner of
 * the other pages.
 */

import { $, esc } from '../core/format.js';
import { burst } from '../core/motion.js';

/** Length of one; also in css/wall.css. */
const NEWS_MS = 7000;
/** Announcements that wait: when a lot happened at once, the first ones are enough. */
const MAX_WAITING = 5;

/** Delay GitHub may take before it tells what happened. */
const DELAY_MS = 60000;
/** Events already announced, or passed over for a newer one: changing page does not announce them again. */
const said = new Set();

/**
 * What there is to announce among events.
 * @param {object[]} events - Events (github.js), newest first.
 * @param {number} from - Time (ms) since which the page follows GitHub: what happened before is not news.
 * @returns {object | undefined} The newest one that is news; the others are not announced later.
 */
export function newsAmong(events, from) {
  const news = events.filter((e) => e.kind !== 'updated' && Date.parse(e.time) > from - DELAY_MS && !said.has(e.id));
  for (const { id } of news) said.add(id);
  return news[0];
}

/**
 * Prepares the announcements of a page.
 * @param {HTMLElement} el - Where they show up.
 * @param {AbortSignal} [signal] - Ends them.
 * @returns {(news: {icon: string, label: string, title: string, symbols?: string[], by?: string, picture?: string, url?: string}) => void}
 *   Announces something: mark, what it is, title (plain texts), what is thrown around the mark, who did it (HTML), a picture and the page
 *   the title leads to (URLs).
 */
export function createNews(el, signal) {
  const waiting = [];
  let timer = null;
  const next = () => {
    const news = waiting.shift();
    timer = news ? setTimeout(next, NEWS_MS) : null;
    if (!news) {
      el.replaceChildren();
      return;
    }
    const { icon, label, title, symbols, by = '', picture, url } = news;
    const name = `<bdi>${esc(title)}</bdi>`;
    el.innerHTML = `<div class="card">${picture ? `<img class="news-picture" src="${esc(picture)}" alt="">` : ''}<span class="wall-icon">${icon}</span><div><b>${esc(label)}</b><h2>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${name}</a>` : name}</h2>${by}</div></div>`;
    if (symbols) burst($('.wall-icon', el), symbols, 22);
  };
  signal?.addEventListener('abort', () => clearTimeout(timer));
  return (news) => {
    if (signal?.aborted || waiting.length >= MAX_WAITING) return;
    waiting.push(news);
    if (!timer) next();
  };
}
