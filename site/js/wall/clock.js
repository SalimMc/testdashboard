/**
 * @file Clock of the second screen: when the time changes, the new digits come down from above and push the old ones out.
 */

import { esc } from '../core/format.js';

/**
 * The time, digit by digit.
 * @param {string} time - Time to show.
 * @param {string} [before] - Time shown until now; nothing rolls without one.
 * @returns {string} HTML: only the digits that changed hold the old one too. Digits are compared from the right, since "9:59" is
 *   followed by "10:00".
 */
export function clockHtml(time, before = '') {
  const old = [...before.padStart(time.length)].slice(-time.length);
  return [...time].map((digit, i) => (before && old[i] !== digit ? `<span class="rolls"><i>${esc(digit)}</i><i aria-hidden="true">${esc(old[i])}</i></span>` : `<span>${esc(digit)}</span>`)).join('');
}

/**
 * Shows the time, if it is not the one already shown.
 * @param {HTMLElement} el - Clock.
 * @param {string} time - Time.
 * @returns {boolean} Whether it has changed.
 */
export function showTime(el, time) {
  if (el.dataset.time === time) return false;
  el.innerHTML = clockHtml(time, el.dataset.time);
  el.dataset.time = time;
  return true;
}
