/**
 * @file Parts of a page that can be folded. What each visitor folds is remembered in their browser.
 */

import { $, $$, esc, fmtNum } from './format.js';
import { t } from './i18n.js';

const KEY = 'dashboard-folded';

/**
 * Names of the parts folded by the visitor.
 * @returns {string[]} Names.
 */
function folded() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return []; // not ours
  }
}

/**
 * A part of the page under a title that folds it.
 * @param {string} name - Name of the part, unique in the site.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @param {{note?: string, card?: boolean}} [options] - Grey note next to the title, and whether the part is a card itself
 *   rather than a group of cards.
 * @returns {string} HTML; wire it with wireFolds().
 */
export const fold = (name, title, body, { note = '', card = false } = {}) => `<details class="fold${card ? ' card' : ''}" data-fold="${esc(name)}"${folded().includes(name) ? '' : ' open'}>
  <summary><h3>${esc(title)}</h3>${note ? `<span class="muted small">${esc(note)}</span>` : ''}</summary><div class="stack">${body}</div></details>`;

/** Items of a list shown at once: the others are folded. */
export const LISTED = 12;

/**
 * The first items of a list, then the others under "8 more".
 * @param {any[]} items - Items.
 * @param {(part: any[], from: number) => string} html - HTML of consecutive items, the first one having the index `from`.
 * @param {number} [listed] - Items shown at once.
 * @returns {string} HTML.
 */
export function foldRest(items, html, listed = LISTED) {
  const rest = items.slice(listed);
  return html(items.slice(0, listed), 0) + (rest.length ? `<details class="rest"><summary>${esc(t('{n} more', { n: fmtNum(rest.length) }))}</summary>${html(rest, listed)}</details>` : '');
}

/**
 * Button that folds every part of a section at once, or opens them all. Wire it with wireFolds().
 * @returns {string} HTML.
 */
export const foldAllButton = () => '<button type="button" class="btn end" data-fold-all></button>';

/**
 * Remembers the parts that are folded and opened, and wires the button of foldAllButton(). Call it once per drawing of the
 * section: it also follows the parts that are drawn later.
 * @param {HTMLElement} el - Element holding the folds, made again with each drawing.
 * @returns {void}
 */
export function wireFolds(el) {
  const button = $('[data-fold-all]', el);
  const isOpen = () => $$('[data-fold]', el).some((part) => part.open);
  const name = () => {
    if (button) button.textContent = isOpen() ? t('Only show the board') : t('Show everything');
  };
  el.addEventListener('toggle', ({ target: part }) => { // it does not bubble: listened to on its way down
    if (!part.dataset.fold) return;
    const others = folded().filter((other) => other !== part.dataset.fold);
    localStorage.setItem(KEY, JSON.stringify(part.open ? others : [...others, part.dataset.fold]));
    name();
  }, true);
  button?.addEventListener('click', () => {
    const open = !isOpen();
    for (const part of $$('[data-fold]', el)) part.open = open;
    name();
  });
  name();
}
