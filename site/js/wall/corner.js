/**
 * @file Bottom corner of the second screen: the focus timer, and the music. A button opens the list in place of the feed of GitHub; what is picked plays
 * there, above the timer. The player itself belongs to the whole dashboard (js/music/).
 */

import { $, $$, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { barHtml, wireBar } from '../music/bar.js';
import { hasMusic } from '../music/library.js';
import { openPicker } from '../music/picker.js';
import { attach, cover } from '../music/player.js';
import { focusHtml } from './focus.js';

/**
 * The corner.
 * @returns {string} HTML; wire it with wireCorner(), and its timer with wireFocus().
 */
export const cornerHtml = () => `<section class="corner"><div class="music-screen"></div><div class="corner-bar">${focusHtml()}${hasMusic() ? `<button type="button" class="music-open" data-music="list"><span aria-hidden="true">🎧</span>${esc(t('Music'))}</button>` : ''}
    <div class="music-bar">${barHtml()}</div></div></section>`;

/** List to open again, when the screen was drawn again under it: { wide }. */
let reopen = null;

/**
 * Wires the corner.
 * @param {HTMLElement} wall - Second screen.
 * @param {AbortSignal} signal - Ends it.
 * @returns {void}
 */
export function wireCorner(wall, signal) {
  const corner = $('.corner', wall);
  const side = $('.wall-side', wall);
  let open = null; // the list, see openPicker()
  const buttons = () => $$('[data-music=list]', corner);
  const expanded = () => buttons().forEach((b) => Object.assign(b, { ariaExpanded: String(Boolean(open)) }));
  const list = ({ wide = false } = {}) => {
    if (open) {
      open.close();
      return;
    }
    side.classList.add('picking');
    open = openPicker($('.wall-feed', side), {
      canGrow: true, wide, signal,
      onClose: () => {
        open = null;
        side.classList.remove('picking');
        expanded();
        cover();
        corner.scrollIntoView({ block: 'nearest' }); // on a phone, the page is longer than the screen
        buttons().find((b) => b.offsetParent)?.focus({ preventScroll: true });
      },
    });
    expanded();
  };
  wireBar(corner, { onList: list, signal });
  attach($('.music-screen', corner), { signal });
  cover();
  expanded();
  signal.addEventListener('abort', () => {
    if (!open) return;
    reopen = { wide: open.isWide() };
    setTimeout(() => { reopen = null; }); // the screen is closed, not drawn again
  });
  if (reopen) list(reopen);
}
