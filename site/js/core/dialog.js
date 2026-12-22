/**
 * @file A window over the page that grows from the element that opened it. Escape, its button and a click outside
 * close it, and the focus goes back where it was.
 */

import { $, esc } from './format.js';
import { t } from './i18n.js';
import { isStill } from './motion.js';

const GROW = { duration: 480, easing: 'cubic-bezier(.2, 1.25, .4, 1)' };

/**
 * Opens a window. It belongs to the page, so drawing the page again closes it.
 * @param {string} body - Content (HTML).
 * @param {HTMLElement} from - Element it grows from.
 * @param {string} title - Name of the window, for screen readers (plain text).
 * @returns {HTMLDialogElement} The window.
 */
export function openDialog(body, from, title) {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal card';
  dialog.ariaLabel = title;
  dialog.innerHTML = `<button type="button" class="icon-btn modal-close" aria-label="${esc(t('Close'))}" title="${esc(t('Close'))}">✕</button><div class="modal-body">${body}</div>`;
  $('main').append(dialog);
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog || target.closest('.modal-close')) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  if (!isStill()) {
    const [start, end] = [from.getBoundingClientRect(), dialog.getBoundingClientRect()];
    const move = `translate(${start.left + start.width / 2 - end.left - end.width / 2}px, ${start.top + start.height / 2 - end.top - end.height / 2}px)`;
    dialog.animate([{ transform: `perspective(1200px) ${move} scale(${start.width / end.width}) rotateY(-170deg)`, opacity: 0.4 }, { transform: 'perspective(1200px)', opacity: 1 }], GROW);
  }
  return dialog;
}
