/**
 * @file How an event of GitHub (github.js) is shown on the second screen: its mark, its text, its link and its person. Shared by the
 * feed, the announcements and the scene of the buddies.
 */

import { esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { commitUrl, itemUrl, releaseUrl } from '../core/links.js';
import { person } from '../core/ui.js';

/** Per kind of event: mark, text (for an issue, then for a pull request when it differs), and what is thrown around its announcement. */
export const KINDS = {
  merged: ['🚀', [later('Pull request merged')], ['🎉', '✨', '🚀']],
  closed: ['✅', [later('Issue closed'), later('Pull request closed')], ['✅', '✨']],
  opened: ['💡', [later('New issue'), later('New pull request')], ['💡']],
  updated: ['💬', [later('New activity')]],
  commit: ['🔨', [later('New commit')]],
  release: ['📦', [later('New release')], ['📦', '✨']],
  review: ['👀', [later('Your review is requested')], ['👀', '✨']],
};

/**
 * Person of an event: known by the dashboard, or with the picture GitHub gave.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @returns {Record<string, object>} People, for the helpers of ui.js.
 */
export const peopleOf = ({ login, avatar }, page) => (page.people[login] ? page.people : { [login]: { name: login, avatar } });

/**
 * What an event is.
 * @param {object} event - Event.
 * @returns {string} Plain text.
 */
export const textOf = ({ kind, pull }) => {
  const [issue, pullRequest = issue] = KINDS[kind][1];
  return t(pull ? pullRequest : issue);
};

/**
 * Address of an event on GitHub.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @returns {string} URL, not escaped.
 */
export const eventUrl = (event, page) => ({ commit: commitUrl, release: releaseUrl }[event.kind] || itemUrl)(page, event);

/**
 * Announcement of an event.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @returns {object} See createNews() in news.js.
 */
export const newsOf = (event, page) => ({
  icon: KINDS[event.kind][0], label: textOf(event), title: event.title, symbols: KINDS[event.kind][2], by: person(event.login, peopleOf(event, page)), url: eventUrl(event, page),
});

/**
 * Link of the title of an event.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
export const eventLink = (event, page) => `<a class="item" dir="auto" href="${esc(eventUrl(event, page))}" target="_blank" rel="noopener">${esc(event.title)}</a>`;
