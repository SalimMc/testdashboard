/**
 * @file Themes the visitor can choose, and the tiles that show them. Their colors are in css/themes.css, for light and dark:
 * a theme is an id here, its two blocks there, and effects in css/themes-special.css or themes-armor.css when it has some.
 */

import { esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';

/** Theme of the dashboard until another one is chosen; its colors are in css/base.css. */
export const DEFAULT_THEME = 'violet';

/** Themes, in the order of the gallery. Names of known palettes are the same in every language. */
export const THEMES = [
  { id: DEFAULT_THEME, name: later('Violet') },
  { id: 'github', name: 'GitHub' },
  { id: 'jarvis', name: 'Jarvis' },
  { id: 'mark3', name: 'Mark III' },
  { id: 'jazz', name: later('Jazz lounge') },
  { id: 'pixel', name: later('Pixel art') },
  { id: 'forest', name: later('Woodland') },
  { id: 'scarlet', name: later('Scarlet') },
  { id: 'catppuccin', name: 'Catppuccin' },
  { id: 'tokyo', name: 'Tokyo Night' },
  { id: 'dracula', name: 'Dracula' },
  { id: 'nord', name: 'Nord' },
  { id: 'rosepine', name: 'Rosé Pine' },
  { id: 'gruvbox', name: 'Gruvbox' },
  { id: 'everforest', name: 'Everforest' },
  { id: 'solarized', name: 'Solarized' },
  { id: 'one', name: 'One' },
  { id: 'ocean', name: later('Ocean') },
  { id: 'dusk', name: later('Dusk') },
  { id: 'sakura', name: 'Sakura' },
  { id: 'mono', name: later('Ink') },
];

/**
 * A page in miniature, in one mode of a theme.
 * @param {string} id - Theme.
 * @param {'light'|'dark'} mode - Mode.
 * @returns {string} HTML.
 */
const miniature = (id, mode) => `<span class="mini"${id === DEFAULT_THEME ? '' : ` data-palette="${id}"`} data-theme="${mode}"><span class="mini-card"><b>Aa</b><i></i><i></i>
  <span class="mini-bars">${[55, 90, 40, 70, 100].map((height, i) => `<s style="height:${height}%;background:var(--cat-${i + 1})"></s>`).join('')}</span></span></span>`;

/**
 * The gallery: one tile per theme, light on one side and dark on the other.
 * @param {string} chosen - Theme in use.
 * @returns {string} HTML; its inputs are named "palette".
 */
export const themeGallery = (chosen) => `<div class="theme-grid" role="radiogroup" aria-label="${esc(t('Theme'))}">${THEMES.map(({ id, name }) => `<label class="theme-tile">
  <input type="radio" name="palette" value="${id}"${id === chosen ? ' checked' : ''}><span class="minis" aria-hidden="true">${miniature(id, 'light')}${miniature(id, 'dark')}</span><span class="theme-name">${esc(t(name))}</span></label>`).join('')}</div>`;
