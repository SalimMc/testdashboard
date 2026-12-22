/**
 * @file Theme of both pages: its colors (dashboard/themes.js lists them) and its mode, light or dark. The choices are saved in localStorage;
 * without one the mode is that of the system. They are written on <html>: data-palette (absent for the default theme) and
 * data-theme, which css/base.css and css/themes.css read. The new look spreads in a circle from the button (View
 * Transitions API); browsers without it, and people who ask for less motion, get a plain switch.
 */

import { isStill } from './motion.js';

const MODE = 'dashboard-theme'; // its name since the first version, when the mode was the only choice
const PALETTE = 'dashboard-palette';
const DARK = '(prefers-color-scheme: dark)';
const SPREAD = { duration: 600, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' };

/**
 * Runs a change of the page and reveals its result in a circle growing from an element.
 * @param {HTMLElement} origin - Element at the center of the circle.
 * @param {() => void} change - Synchronous change of the page.
 * @returns {void}
 */
function spreadFrom(origin, change) {
  if (!document.startViewTransition || isStill()) {
    change();
    return;
  }
  const box = origin.getBoundingClientRect();
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const circle = (r) => `circle(${r}px at ${x}px ${y}px)`;
  document.startViewTransition(change).ready
    .then(() => document.documentElement.animate({ clipPath: [circle(0), circle(radius)] }, SPREAD))
    .catch(() => {}); // skipped transition (hidden tab, quick second click): the theme has changed anyway
}

/**
 * What the visitor chose.
 * @returns {{mode: 'auto'|'light'|'dark', palette: string | null}} "auto" follows the system; no palette: the default theme.
 */
export const themeChoice = () => ({ mode: localStorage.getItem(MODE) || 'auto', palette: localStorage.getItem(PALETTE) });

/**
 * Writes the choices on the page.
 * @returns {void}
 */
export function applyTheme() {
  const { mode, palette } = themeChoice();
  const { dataset } = document.documentElement;
  dataset.theme = mode === 'auto' ? (matchMedia(DARK).matches ? 'dark' : 'light') : mode;
  if (palette) dataset.palette = palette;
  else delete dataset.palette;
}

/**
 * Remembers a choice, or forgets it.
 * @param {string} key - MODE or PALETTE.
 * @param {string | null} value - Value; nothing is kept for the default one.
 * @returns {void}
 */
const save = (key, value) => (value ? localStorage.setItem(key, value) : localStorage.removeItem(key));

/**
 * Changes the theme and remembers it.
 * @param {{mode?: 'auto'|'light'|'dark', palette?: string | null}} choice - What changes; `null` is the default theme.
 * @param {HTMLElement} origin - Element the new theme spreads from.
 * @param {() => void} onChange - Called once it is applied.
 * @returns {void}
 */
export function setTheme(choice, origin, onChange) {
  if ('mode' in choice) save(MODE, choice.mode === 'auto' ? null : choice.mode);
  if ('palette' in choice) save(PALETTE, choice.palette);
  spreadFrom(origin, () => {
    applyTheme();
    onChange();
  });
}

/**
 * Wires the light / dark button, and follows the system while no mode is chosen.
 * @param {HTMLElement} button - The ◐ button.
 * @param {() => void} [onChange] - Called after a switch (e.g. to redraw charts with the new colors).
 * @returns {void}
 */
export function initTheme(button, onChange = () => {}) {
  applyTheme();
  button.addEventListener('click', () => setTheme({ mode: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' }, button, onChange));
  matchMedia(DARK).addEventListener('change', () => {
    if (themeChoice().mode !== 'auto') return;
    applyTheme();
    onChange();
  });
}
