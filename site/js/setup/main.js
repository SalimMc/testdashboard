/**
 * @file Entry point of the setup (setup.html), in two pages of the same document:
 *   1. the links (links-page.js): one repository, profile or organization, or several repositories. Analyze checks
 *      that they go together and reads them from the public API (read-target.js);
 *   2. the config (#config, config-page.js): repositories, sections and display, then "Save on GitHub".
 * Reconfiguring (the Settings page of the dashboard) fills page 1 from the current config and goes straight to page 2.
 * Everything happens in the browser: nothing is sent anywhere except the read-only GitHub requests.
 */

import { $, esc } from '../core/format.js';
import { loadLanguage, t, translatePage } from '../core/i18n.js';
import { wireLanguage } from '../core/language-menu.js';
import { LOGO, showPicture } from '../core/identity.js';
import { initTheme } from '../core/theme.js';
import { parseTargets } from '../shared/targets.js';
import { drawConfigPage } from './config-page.js';
import { linksOf } from './current.js';
import { wireRows } from './link-rows.js';
import { linksPage, linksProblem } from './links-page.js';
import { openMemory } from './memory.js';
import { MAX_PROBED } from './probe.js';
import { readTarget, setScope, takeTop } from './read-target.js';
import { createState, resetTarget } from './state.js';

/** Dictionary files this page needs (site/js/i18n/). */
const TEXTS = ['common', 'catalog', 'setup'];

let state;
let links = [''];

/**
 * Draws page 1.
 * @param {string} [problem] - Why the links were refused.
 * @returns {void}
 */
function drawLinks(problem = '') {
  const errors = state.errors.length ? `<div class="card error links-errors"><h3>${esc(t('Your configuration has problems'))}</h3><ul>${state.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
    <p class="muted">${esc(t('Fix the file on GitHub, or make a new configuration below.'))}</p></div>` : '';
  $('#main').innerHTML = errors + linksPage(links, { max: MAX_PROBED, problem });
  $('#back').hidden = true;
  showPicture(LOGO);
}

/**
 * Draws page 2.
 * @returns {void}
 */
function drawConfig() {
  drawConfigPage($('#main'), state, {
    onScope: (scope) => run(() => setScope(state, scope)),
    onTop: (newPeriod) => run(() => takeTop(state, newPeriod)),
  });
  $('#back').hidden = false;
}

/**
 * Shows the page named in the URL hash.
 * @returns {void}
 */
function showPage() {
  translatePage();
  document.title = t('Set up your dashboard');
  if (location.hash === '#config' && state.scope) drawConfig();
  else drawLinks();
  scrollTo(0, 0);
}

/**
 * Runs an action of page 2 that reads GitHub, then draws the page again at the same place.
 * @param {() => Promise<void>} action - Action changing the state.
 * @returns {Promise<void>} Resolves when the page is drawn.
 */
async function run(action) {
  const { detections } = state;
  $('#config').classList.add('busy');
  state.notice = '';
  await action().catch((err) => { state.notice = err.message; });
  if (state.detections !== detections || location.hash !== '#config') return; // the person left or changed the links
  const y = scrollY;
  drawConfig();
  scrollTo(0, y);
}

/**
 * Handles Analyze: checks the links, reads them, then opens page 2.
 * @returns {Promise<void>} Resolves when page 2, or the problem, is shown.
 */
async function analyze() {
  const filled = links.map((l) => l.trim()).filter(Boolean);
  const problem = linksProblem(filled, MAX_PROBED);
  if (problem) {
    drawLinks(problem);
    return;
  }
  Object.assign($('#linksForm [type=submit]'), { disabled: true, textContent: t('Reading GitHub…') });
  resetTarget(state);
  try {
    await readTarget(state, parseTargets(filled.join(' ')));
    if (location.hash === '#config') showPage();
    else location.hash = 'config';
  } catch (err) {
    resetTarget(state);
    drawLinks();
    Object.assign($('#problem'), { hidden: false, textContent: err.message });
  }
}

/**
 * Wires page 1 (its fields are drawn again when links are added or removed).
 * @returns {void}
 */
function wireLinks() {
  const main = $('#main');
  wireRows(main, '#linksForm', () => links, { draw: drawLinks });
  main.addEventListener('submit', (e) => {
    e.preventDefault();
    analyze();
  });
}

initTheme($('#themeBtn'));
const reading = fetch('data.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})); // at the same time as the language
loadLanguage(TEXTS)
  .then(() => reading)
  .then((data) => {
    openMemory(window.localStorage, data);
    state = createState(data, Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    links = linksOf(state.saved);
    wireLanguage($('#language'), TEXTS, showPage); // what was typed and ticked is in `links` and `state`
    wireLinks();
    showPage();
    window.addEventListener('hashchange', showPage);
    if (state.saved) analyze(); // reconfiguring: show the current choices at once
  });
