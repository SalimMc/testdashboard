/**
 * @file Language menu of the top bar, shared by both pages: the flag and the code of the language, then the list of
 * all of them. It is not a <select> because its options cannot hold pictures, and the flags are pictures
 * (site/flags/<language>.svg) because Windows has no flag emoji.
 */

import { $ } from './format.js';
import { chooseLanguage, language, LANGUAGES } from './i18n.js';

/**
 * Flag of a language.
 * @param {string} id - Language id.
 * @returns {string} HTML.
 */
export const flag = (id) => `<img class="flag" src="flags/${id}.svg" alt="">`;

/**
 * Letters shown next to the flag: those people know, which are not always the code of the language.
 * @param {{id: string, code?: string}} l - Language.
 * @returns {string} Plain text.
 */
const letters = ({ id, code = id }) => code.toUpperCase();

/**
 * Fills the menu and applies the choices made in it.
 * @param {HTMLDetailsElement} menu - Menu: a <summary> and a .menu-list.
 * @param {string[]} parts - Dictionary files of the page.
 * @param {() => void} onChange - Redraws the page.
 * @returns {void}
 */
export function wireLanguage(menu, parts, onChange) {
  const summary = $('summary', menu);
  const draw = () => {
    const { id } = language();
    summary.innerHTML = `${flag(id)}<span>${letters(language())}</span>`;
    $('.menu-list', menu).innerHTML = LANGUAGES.map((l) => `<button type="button" value="${l.id}"${l.id === id ? ' aria-current="true"' : ''}>${flag(l.id)}<b>${letters(l)}</b>
      <span class="muted" lang="${l.id}">${l.name}</span></button>`).join('');
  };
  const close = () => { menu.open = false; };
  menu.addEventListener('click', async ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    if (menu.contains(document.activeElement)) summary.focus(); // the button is about to be replaced
    close();
    await chooseLanguage(parts, button.value);
    draw();
    onChange();
  });
  menu.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape' || !menu.open) return;
    close();
    summary.focus();
  });
  document.addEventListener('click', ({ target }) => {
    if (!menu.contains(target)) close();
  });
  draw();
}
