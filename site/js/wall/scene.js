/**
 * @file Frame shared by the scenes of the second screen.
 */

import { esc } from '../core/format.js';
import { counter } from '../core/motion.js';

/**
 * Frame of a scene.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @returns {string} HTML.
 */
export const scene = (title, body) => `<h2>${esc(title)}</h2>${body}`;

/**
 * Scene with nothing to do: an icon and a sentence.
 * @param {string} title - Title (plain text).
 * @param {string} icon - Emoji.
 * @param {string} text - Sentence (plain text).
 * @returns {string} HTML.
 */
export const restScene = (title, icon, text) => scene(title, `<div class="wall-empty"><span class="wall-icon">${icon}</span><p>${esc(text)}</p></div>`);

/**
 * Values as columns that grow, the biggest one in color.
 * @param {{n: number, label: string, now?: boolean, title?: string, more?: string}[]} list - Values, oldest first; `now`: the one that
 *   goes on, `more`: HTML after its label.
 * @returns {string} HTML.
 */
export function columns(list) {
  const best = Math.max(...list.map((c) => c.n), 1);
  return `<ol class="wall-days" style="--n:${list.length}">${list.map(({ n, label, now, title, more = '' }, i) => `<li class="${[n === best && 'best', now && 'now'].filter(Boolean).join(' ')}" style="--i:${i};--high:${((n / best) * 100).toFixed(1)}%"${title ? ` title="${esc(title)}"` : ''}>
      <div><b>${counter(n)}</b><i></i></div><span>${esc(label)}</span>${more}</li>`).join('')}</ol>`;
}

/**
 * Part of a list shown this time, when it is too long for one scene.
 * @template T
 * @param {T[]} list - List.
 * @param {number} size - How many fit.
 * @param {number} turn - Rounds already shown.
 * @returns {T[]} A full page, or the whole list when it is short.
 */
export function pageOf(list, size, turn) {
  const at = (turn % Math.max(1, Math.floor(list.length / size))) * size;
  return list.slice(at, at + size);
}
