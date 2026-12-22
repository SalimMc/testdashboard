/**
 * @file What is played and its buttons, below the player: in the corner of the second screen (js/wall/corner.js) and on the other pages (dock.js).
 */

import { $ } from '../core/format.js';
import { t } from '../core/i18n.js';
import { drawToggle, iconButton, mediaIcon } from '../core/media.js';
import { playing, skip, stop, toggle, watchPlayer } from './player.js';
import { isLive } from './reading.js';

/**
 * The bar.
 * @returns {string} HTML; wire it with wireBar().
 */
export function barHtml() {
  const button = (...what) => iconButton('music', ...what);
  return `<div class="music-now"><strong dir="auto"></strong><span role="status"></span></div>
    <div class="music-buttons">${button('previous', mediaIcon('previous'), t('Previous'))}${button('toggle', mediaIcon('pause'), t('Pause'))}${button('next', mediaIcon('next'), t('Next'))}${button('list', '☰', t('Pick something else'))}${button('stop', '✕', t('Stop the music'))}</div>`;
}

/**
 * Text of a state.
 * @param {{track: object, state: string}} now - From playing().
 * @returns {string} Plain text.
 */
const stateText = ({ track, state }) => ({
  starting: t('Starting, maybe after an ad…'), paused: t('Paused'), error: t('YouTube cannot play this: pick something else.'),
}[state] ?? (isLive(track) ? t('Live now') : t('Playing')));

/**
 * Wires a bar, whose buttons may also be elsewhere in the same element, and keeps it up to date.
 * @param {HTMLElement} root - Element that holds it: gets the class "playing" and the state.
 * @param {{onList: () => void, signal?: AbortSignal}} options - Opens the list, and what ends it.
 * @returns {() => void} Draws it, to be called when its HTML was replaced.
 */
export function wireBar(root, { onList, signal }) {
  const draw = () => {
    const now = playing();
    root.classList.toggle('playing', Boolean(now));
    if (!now) return;
    Object.assign(root.dataset, { state: now.state, live: isLive(now.track) });
    $('.music-now strong', root).textContent = now.track.title;
    $('.music-now [role=status]', root).textContent = stateText(now);
    const button = $('[data-music=toggle]', root);
    drawToggle(button, now.state === 'paused');
    button.disabled = now.state === 'error';
  };
  const acts = { list: onList, toggle, stop, previous: () => skip(-1), next: () => skip(1) };
  root.addEventListener('click', ({ target }) => acts[target.closest('[data-music]')?.dataset.music]?.());
  watchPlayer(draw, signal);
  draw();
  return draw;
}
