/**
 * @file Applies the saved theme before the page is drawn: both pages load it first, and browsers that know
 * `blocking="render"` wait for it.
 */

import { applyTheme } from './theme.js';

applyTheme();
