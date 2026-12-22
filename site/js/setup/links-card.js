/**
 * @file Cards of the config page that are lists of links: for a person, what their second screen follows (buddies, accounts on other
 * sites, YouTube channels); for every dashboard, its music. Each one is a list of links (shared/link-lists.js) given one by one (link-rows.js).
 */

import { pictureOf } from '../core/identity.js';
import { $, $$, esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { LINK_LISTS, parseAccount, PLATFORMS, readLinks } from '../shared/link-lists.js';
import { parseMusic } from '../shared/youtube-links.js';
import { linkRows, pillHtml, wireRows } from './link-rows.js';
import { modesHtml, withMode } from './music-modes.js';

/** Time without typing after which the links are read. */
const WAIT_MS = 600;

/** Per list: title, explanation, text of the button, examples, link written in the field, mark of a link that was understood, and what comes after the field. */
const CARDS = {
  buddies: {
    title: later('Buddies'), note: later('Their new commits, pull requests and issues show up on your second screen. Paste links of people, organizations or repositories on GitHub.'), add: later('Add a buddy'),
    examples: ['https://github.com/…', 'https://github.com/…/…'], linkOf: (name) => `https://github.com/${name}`, mark: (name) => ({ picture: pictureOf({ kind: 'user', login: name.split('/')[0] }) }),
  },
  accounts: {
    title: later('My accounts'), add: later('Add an account'),
    note: later('Your followers, games, reputation and activity show up on your second screen. Paste the links of your profiles on Chess.com, Lichess, GitHub, GitLab or Stack Overflow, or the invitation of a Discord server that never expires.'),
    examples: ['https://www.chess.com/member/…', 'https://lichess.org/@/…', 'https://stackoverflow.com/users/…', 'https://gitlab.com/…', 'https://discord.gg/…', 'https://github.com/…'],
    linkOf: (url) => url, mark: (url) => ({ text: PLATFORMS[parseAccount(url).platform].name }),
  },
  channels: {
    title: later('YouTube channels'), note: later('Their new videos show up on your second screen, without the Shorts.'), add: later('Add a channel'),
    examples: ['https://www.youtube.com/@…'], linkOf: (url) => url, mark: () => ({ text: 'YouTube' }),
  },
  music: {
    title: later('Music'), add: later('Add a channel or a video'),
    note: later('The playlist of your dashboard, played in this order. Paste links of YouTube videos, lives or channels; for a channel, choose between its lives, its videos or both. Without any link, there is no music.'),
    examples: ['https://www.youtube.com/@…', 'https://www.youtube.com/watch?v=…'], linkOf: (url) => url, mark: (url) => ({ text: parseMusic(url).video ? t('Video') : t('Channel') }), side: modesHtml,
  },
};

/**
 * What is wrong with the links of a list.
 * @param {string} key - Key of LINK_LISTS.
 * @param {{values: string[], wrong: string[]}} read - From readLinks().
 * @returns {string} Message, empty when they are fine.
 */
export function linksAlert(key, { values, wrong }) {
  if (wrong.length) return t('Not recognized: {links}', { links: wrong.join(', ') });
  const { max } = LINK_LISTS[key];
  return values.length > max ? t('Up to {max} links: the next ones are left out.', { max }) : '';
}

/**
 * What a field says about its link.
 * @param {string} key - Key of LINK_LISTS.
 * @param {string} link - Link, as typed.
 * @returns {object} See pillHtml(); nothing for an empty field.
 */
function markOf(key, link) {
  if (!link.trim()) return {};
  const value = LINK_LISTS[key].read(link.trim());
  return value ? CARDS[key].mark(value) : { text: t('Unknown'), bad: true };
}

/**
 * Fields of a card.
 * @param {string} key - Key of LINK_LISTS.
 * @param {string[]} links - Links, as typed.
 * @returns {string} HTML.
 */
const rowsHtml = (key, links) => linkRows(links, {
  max: LINK_LISTS[key].max, add: t(CARDS[key].add), label: (n) => `${t(CARDS[key].title)} ${n}`, example: (i) => CARDS[key].examples[i % CARDS[key].examples.length], mark: (link) => markOf(key, link), side: CARDS[key].side,
});

/** Links of a list, as written in the fields: one empty field without any. */
const typedLinks = (key, settings) => (settings[key].length ? settings[key].map(CARDS[key].linkOf) : ['']);

/**
 * The cards.
 * @param {Record<string, string[]>} settings - Settings.
 * @param {string[]} [keys] - Lists to show.
 * @returns {string} HTML.
 */
export const linkCards = (settings, keys = Object.keys(CARDS)) => keys.map((key) => [key, CARDS[key]]).map(([key, { title, note }]) => `<section class="card links-card" data-list="${key}"><div class="card-head"><div><h3>${esc(t(title))}</h3>
  <p class="muted small">${esc(t(note))} ${esc(t('{max} at most. The list is public, like the rest of the configuration.', { max: LINK_LISTS[key].max }))}</p></div></div>
  <div class="links-fields">${rowsHtml(key, typedLinks(key, settings))}</div><div class="alert" role="alert" hidden></div></section>`).join('');

/**
 * Keeps the list of a card up to date with its fields.
 * @param {string} key - Key of LINK_LISTS.
 * @param {object} settings - Settings, changed in place.
 * @param {() => void} onChange - Called after each change.
 * @returns {void}
 */
function wireCard(key, settings, onChange) {
  const card = $(`.links-card[data-list=${key}]`);
  const alert = $('.alert', card);
  const links = typedLinks(key, settings);
  let timer;
  const read = () => {
    clearTimeout(timer);
    const found = readLinks(key, links.map((l) => l.trim()).filter(Boolean));
    alert.textContent = linksAlert(key, found);
    alert.hidden = !alert.textContent;
    const values = found.values.slice(0, LINK_LISTS[key].max);
    if (values.join() === settings[key].join()) return;
    settings[key] = values;
    onChange();
  };
  const markRow = (i) => { // the field stays, so that typing goes on
    const row = $$('.link-row', card)[i];
    if (!row) return;
    const mark = markOf(key, links[i]);
    row.classList.toggle('bad', Boolean(mark.bad));
    $('.link-mark', row)?.remove();
    $('.link-field', row).insertAdjacentHTML('beforeend', pillHtml(mark));
    const side = CARDS[key].side?.(links[i], i) ?? '';
    if (row.dataset.side === side) return; // left in place: it may be what is being clicked
    row.dataset.side = side;
    $('.link-modes', row)?.remove();
    $('.link-field', row).insertAdjacentHTML('afterend', side);
  };
  wireRows(card, '.links-fields', () => links, {
    draw: () => {
      $('.links-fields', card).innerHTML = rowsHtml(key, links);
      read();
    },
    typed: (i) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        markRow(i);
        read();
      }, WAIT_MS);
    },
  });
  card.addEventListener('change', ({ target }) => { // a field left before the end of the wait, or what to take from a channel
    const row = target.closest('.link-row');
    const i = $$('.link-row', card).indexOf(row);
    if (target.type === 'radio') {
      links[i] = withMode(links[i], target.value);
      $('[name=link]', row).value = links[i];
    } else markRow(i);
    read();
  });
  card.addEventListener('error', ({ target }) => { // no picture: no such account
    if (!target.matches('.link-mark')) return;
    target.closest('.link-row').classList.add('bad');
    target.outerHTML = pillHtml({ text: t('Not found on GitHub'), bad: true });
  }, true);
}

/**
 * Wires the cards.
 * @param {object} settings - Settings, changed in place.
 * @param {string[]} keys - Lists shown.
 * @param {() => void} onChange - Called after each change.
 * @returns {void}
 */
export const wireLinkCards = (settings, keys, onChange) => keys.forEach((key) => wireCard(key, settings, onChange));
