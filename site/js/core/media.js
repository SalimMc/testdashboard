/**
 * @file Buttons of what plays: the scenes of the second screen and the music. The symbol always says what a click does.
 */

import { esc } from './format.js';
import { t } from './i18n.js';

/** Symbols, drawn the same on every system (the characters ▶ and ⏸ are emojis on some). */
const SHAPES = { play: 'M7 4.5v15l12.5-7.5z', pause: 'M6 4.5h4.3v15H6zM13.7 4.5H18v15h-4.3z', next: 'M5 5v14l10.5-7zM16.5 5H19v14h-2.5z', previous: 'M19 5v14L8.5 12zM5 5h2.5v14H5z' };

/**
 * Symbol of a button.
 * @param {'play'|'pause'|'next'|'previous'} name - Symbol.
 * @returns {string} HTML.
 */
export const mediaIcon = (name) => `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="${SHAPES[name]}"/></svg>`;

/**
 * Small button.
 * @param {string} group - Name of its data attribute.
 * @param {string} act - What it does, value of this attribute.
 * @param {string} icon - Symbol (HTML).
 * @param {string} text - What it says when it is pointed at, translated.
 * @returns {string} HTML.
 */
export const iconButton = (group, act, icon, text) => `<button type="button" class="icon-btn" data-${group}="${act}" title="${esc(text)}" aria-label="${esc(text)}">${icon}</button>`;

/**
 * Shows on a button what a click does now.
 * @param {HTMLElement} button - Button that pauses or goes on.
 * @param {boolean} paused - Whether it is paused.
 * @returns {void}
 */
export function drawToggle(button, paused) {
  const text = paused ? t('Play') : t('Pause');
  button.innerHTML = mediaIcon(paused ? 'play' : 'pause');
  Object.assign(button, { title: text, ariaLabel: text });
}
