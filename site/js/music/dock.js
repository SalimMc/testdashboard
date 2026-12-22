/**
 * @file The music on the pages of the dashboard: a button in the top bar opens the list, and what is picked plays in a corner, with its bar. The
 * same player goes on in the second screen, which has a place of its own for it.
 */

import { $ } from '../core/format.js';
import { barHtml, wireBar } from './bar.js';
import { hasMusic, setSources } from './library.js';
import { openPicker } from './picker.js';
import { attach, playing, watchPlayer } from './player.js';

let open = null; // the list, see openPicker()

/** Opens the list under the button of the top bar, or closes it. */
function toggleList() {
  if (open) {
    open.close();
    return;
  }
  const button = $('#musicBtn');
  open = openPicker(button, {
    onClose: (focused) => {
      open = null;
      button.ariaExpanded = 'false';
      if (focused) button.focus({ preventScroll: true });
    },
  });
  button.ariaExpanded = 'true';
}

/**
 * Wires the music of the page, once.
 * @returns {(music: object[]) => void} Draws it again, with `music` of data.json, when the data or the language changes.
 */
export function wireDock() {
  const button = $('#musicBtn');
  const dock = Object.assign(document.createElement('section'), { className: 'music-dock' });
  dock.innerHTML = `<div class="music-screen"></div><div class="music-bar">${barHtml()}</div>`;
  document.body.append(dock);
  const drawBar = wireBar(dock, { onList: toggleList });
  attach($('.music-screen', dock), { pinned: true });
  button.addEventListener('click', toggleList);
  document.addEventListener('click', ({ target }) => {
    if (open && target.isConnected && !target.closest('.music-list, #musicBtn, [data-music=list]')) open.close();
  });
  const mark = () => button.classList.toggle('on', Boolean(playing()));
  watchPlayer(mark);
  return (music) => {
    open?.close();
    setSources(music);
    button.hidden = !hasMusic();
    $('.music-bar', dock).innerHTML = barHtml();
    drawBar();
  };
}
