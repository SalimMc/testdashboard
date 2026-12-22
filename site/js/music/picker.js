/**
 * @file List of the music to pick from: under the button of the top bar, or on the second screen, where it can be enlarged.
 */

import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { iconButton } from '../core/media.js';
import { thumbnail } from '../core/youtube.js';
import { playlist, readingState, refresh, watchPlaylist } from './library.js';
import { play, playing, watchPlayer } from './player.js';

/**
 * Writes the length of a video.
 * @param {number} length - Seconds.
 * @returns {string} For example "3:07" or "1:02:45".
 */
export function lengthText(length) {
  const [h, m, s] = [length / 3600, (length / 60) % 60, length % 60].map(Math.floor);
  const two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/**
 * Tracks of the list.
 * @param {object[]} tracks - Tracks (library.js).
 * @returns {string} HTML.
 */
export const tracksHtml = (tracks) => tracks.map(({ id, title, length }) => `<li><button type="button" value="${esc(id)}"><img src="${esc(thumbnail(id))}" alt="" loading="lazy">
  <span><strong dir="auto">${esc(title)}</strong>${length ? `<span class="muted" dir="ltr">${lengthText(length)}</span>` : `<span class="on-air">${esc(t('Live now'))}</span>`}</span></button></li>`).join('');

/**
 * Draws the tracks in a list, leaving in place those already there: the pointer or the focus may be on them.
 * @param {HTMLElement} ul - List.
 * @param {object[]} tracks - Tracks.
 * @param {string} [current] - The one that is played.
 * @returns {void}
 */
function drawTracks(ul, tracks, current) {
  const idOf = (li) => li.firstElementChild.value;
  for (const li of [...ul.children]) if (!tracks.some((track) => track.id === idOf(li))) li.remove();
  tracks.forEach((track, i) => {
    const here = ul.children[i];
    if (here && idOf(here) === track.id) return;
    const moved = [...ul.children].find((li) => idOf(li) === track.id);
    if (moved) ul.insertBefore(moved, here);
    else if (here) here.insertAdjacentHTML('beforebegin', tracksHtml([track]));
    else ul.insertAdjacentHTML('beforeend', tracksHtml([track]));
  });
  for (const li of ul.children) li.firstElementChild.ariaCurrent = idOf(li) === current ? 'true' : null;
}

/** Texts under the title, per state of the reading; nothing once it is done and something can be played. */
const stateTexts = () => ({ reading: t('Asking YouTube what there is to play…'), silent: t('YouTube does not answer. Try again in a moment.'), done: playlist().length ? '' : t('Nothing to play right now.') });

/**
 * Opens the list. What was found last time shows at once, while YouTube says what there is now.
 * @param {HTMLElement} after - Element the list comes after.
 * @param {{canGrow?: boolean, wide?: boolean, signal?: AbortSignal, onClose: (focused: boolean) => void}} options - Whether it can be enlarged, whether it starts
 *   so, what ends it, and what to do when it closes, told whether the focus was in it.
 * @returns {{close: () => void, isWide: () => boolean}} Closes it; tells whether it is enlarged.
 */
export function openPicker(after, { canGrow = false, wide = false, signal, onClose }) {
  const end = new AbortController();
  after.insertAdjacentHTML('afterend', `<section class="card music-list" aria-labelledby="music-title"><header><h2 id="music-title"><span aria-hidden="true">🎧</span> ${esc(t('Music'))}</h2>${canGrow ? iconButton('list', 'size', '⤢', t('Larger')) : ''}${iconButton('list', 'close', '✕', t('Close'))}</header><p class="muted" role="status"></p><ul></ul></section>`);
  const el = after.nextElementSibling;
  const isWide = () => el.classList.contains('wide');
  const draw = () => {
    drawTracks($('ul', el), playlist(), playing()?.track.id);
    const text = stateTexts()[readingState()];
    Object.assign($('p', el), { textContent: text, hidden: !text });
  };
  const resize = (larger) => {
    el.classList.toggle('wide', larger);
    const side = el.parentElement;
    for (const other of [...side.children, ...side.parentElement.children]) if (other !== el && other !== side) other.inert = larger; // under the shade
    const text = larger ? t('Smaller') : t('Larger');
    Object.assign($('[data-list=size]', el), { textContent: larger ? '⤡' : '⤢', title: text, ariaLabel: text });
  };
  const close = () => {
    if (end.signal.aborted) return;
    end.abort();
    if (isWide()) resize(false);
    const focused = el.contains(document.activeElement);
    el.remove();
    onClose(focused);
  };
  const pick = (id) => {
    const now = playing();
    if (id !== now?.track.id || now.state === 'error') play(playlist().find((track) => track.id === id));
    close();
  };
  el.addEventListener('click', ({ target }) => {
    const pressed = target.closest('button');
    if (!pressed) return;
    if (pressed.value) pick(pressed.value);
    else if (pressed.dataset.list === 'close') close();
    else resize(!isWide());
  });
  document.addEventListener('keydown', ({ key }) => key === 'Escape' && close(), { signal: end.signal });
  signal?.addEventListener('abort', () => end.abort(), { signal: end.signal });
  watchPlaylist(draw, end.signal);
  watchPlayer(draw, end.signal);
  draw();
  refresh();
  if (wide) resize(true);
  $('[data-list=close]', el).focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest' });
  return { close, isWide };
}
