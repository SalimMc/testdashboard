/**
 * @file Links given one by one, each in its own field with a button to remove it: those of the first page of the setup
 * (links-page.js) and the lists of the config page (links-card.js).
 */

import { esc } from '../core/format.js';
import { t } from '../core/i18n.js';

/**
 * Splits pasted text into links, so that several links pasted at once get one field each.
 * @param {string} text - Pasted or typed text.
 * @returns {string[]} Links.
 */
export const splitLinks = (text) => String(text ?? '').split(/[\s,]+/).filter(Boolean);

/**
 * What a field says about its link.
 * @param {{text?: string, picture?: string, bad?: boolean}} [mark] - Short text, or picture.
 * @returns {string} HTML, empty without anything to say.
 */
export const pillHtml = ({ text, picture, bad } = {}) => (picture ? `<img class="link-mark" src="${esc(picture)}" alt="">` : text ? `<span class="link-mark pill${bad ? ' bad' : ''}">${esc(text)}</span>` : '');

/**
 * Fields of a list of links, and the button that adds one.
 * @param {string[]} links - One value per field (at least one).
 * @param {{max: number, add: string, label: (n: number) => string, example: (i: number) => string, mark: (link: string) => object, side?: (link: string, i: number) => string}} options -
 *   Most fields, text of the button, name and example of a field, what to say about its link (see pillHtml()), and what comes after the field (HTML).
 * @returns {string} HTML.
 */
export function linkRows(links, { max, add, label, example, mark, side = () => '' }) {
  const rows = links.map((link, i) => {
    const said = mark(link);
    return `<div class="link-row${said?.bad ? ' bad' : ''}"><div class="link-field" dir="ltr"><input type="text" name="link" value="${esc(link)}" placeholder="${esc(example(i))}" aria-label="${esc(label(i + 1))}" autocomplete="off" spellcheck="false">${pillHtml(said)}</div>${side(link, i)}
      ${links.length > 1 || link.trim() ? `<button class="icon-btn remove" type="button" data-remove="${i}" aria-label="${esc(t('Remove link {n}', { n: i + 1 }))}" title="${esc(t('Remove'))}"><span>✕</span></button>` : ''}</div>`;
  });
  return `<div class="link-rows">${rows.join('')}${links.length < max ? `<button class="add-link" type="button" data-add>+ ${esc(add)}</button>` : ''}</div>`;
}

/**
 * Keeps a list of links up to date with its fields, which are drawn again when one is added or removed.
 * @param {HTMLElement} root - Element that holds the fields and stays on the page.
 * @param {string} scope - Selector of the fields to follow in it; others may come and go there.
 * @param {() => string[]} linksOf - Gives the list, changed in place.
 * @param {{draw: () => void, typed?: (i: number) => void}} actions - Draws the fields, and what to do when one was typed in.
 * @returns {void}
 */
export function wireRows(root, scope, linksOf, { draw, typed = () => {} }) {
  const fields = () => [...root.querySelectorAll(`${scope} [name=link]`)];
  const redraw = (focused) => {
    draw();
    fields()[focused]?.focus();
  };
  root.addEventListener('input', ({ target }) => {
    const i = fields().indexOf(target);
    if (i < 0) return;
    const found = splitLinks(target.value);
    const several = found.length > 1; // several links pasted at once: one field each
    linksOf().splice(i, 1, ...(several ? found : [target.value]));
    if (several) redraw(i + found.length - 1);
    else typed(i);
  });
  root.addEventListener('click', ({ target }) => {
    const button = target.closest(`${scope} :is([data-remove], [data-add])`);
    if (!button) return;
    const links = linksOf();
    if ('add' in button.dataset) {
      redraw(links.push('') - 1);
      return;
    }
    const i = Number(button.dataset.remove);
    links.splice(i, 1);
    if (!links.length) links.push('');
    redraw(Math.min(i, links.length - 1));
  });
}
