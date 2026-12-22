/**
 * @file Entry point of the dashboard page (index.html).
 *
 * Loads data.json, then:
 *   - not configured  -> redirects to setup.html;
 *   - fatal error     -> shows it (repository not found, too big…), but the second screen of a person still opens;
 *   - otherwise       -> shows the section named in the URL hash (#code), or the first one. Tabs and the
 *                        "By repository" page are described in tabs.js, the Settings page (#settings) in settings.js,
 *                        the second screen (#live) in js/wall/.
 * The music (js/music/) goes on whatever the page shows.
 * An open page takes the new data after each build (live.js), and says above the sections what happened since, and announces what happens (since.js).
 * Only the open section is in the page: it is drawn when it opens, and again when the theme or the language changes. A section
 * with a `repo` is rendered as if the dashboard were about that repository.
 */

import { RENDERERS } from '../sections/index.js';
import { drawIn } from '../core/charts.js';
import { fmtDateTime, setDateStyle } from '../core/dates.js';
import { $, $$, ago, esc } from '../core/format.js';
import { loadLanguage, t, translatePage } from '../core/i18n.js';
import { defaultTitle, labelOf, pictureOf, showPicture } from '../core/identity.js';
import { wireLanguage } from '../core/language-menu.js';
import { enter, isStill } from '../core/motion.js';
import { readPreferences } from '../core/preferences.js';
import { initTheme } from '../core/theme.js';
import { errorCard } from '../core/ui.js';
import { wireDock } from '../music/dock.js';
import { playing } from '../music/player.js';
import { targetUrl } from '../shared/targets.js';
import { openWall, WALL } from '../wall/index.js';
import { ownerOf } from '../wall/owner-facts.js';
import { firstData, readData } from './data.js';
import { updateFor, watchData } from './live.js';
import { renderSettings, SETTINGS } from './settings.js';
import { watchSince } from './since.js';
import { fitTabs, onPage, repoHash, repoNav, resolveHash, tabLinks } from './tabs.js';

/** Dictionary files this page needs (site/js/i18n/). */
const TEXTS = ['common', 'catalog', 'dashboard', 'sections', 'awards', 'records', 'project', 'special', 'wall'];

/** Shows what happened since the data was built, or hides it. */
const showSince = watchSince($('#since'), $('#news'));

/** Draws the music, see wireDock(). */
const drawMusic = wireDock();

/** Ends the second screen when it is open. */
let closeWall = () => {};

/**
 * Repositories of a group, for the filters.
 * @param {object} data - data.json content.
 * @returns {string[]} "owner/name", in alphabetical order.
 */
const reposOf = (data) => [...new Set([...(data.target.repos || []), ...data.sections.filter((s) => s.repo).map((s) => s.repo)])].sort();

/**
 * Page context of a section: those of one repository see it as the target.
 * @param {object} section - Entry of data.sections.
 * @param {object} page - Page context of the dashboard.
 * @returns {object} Page context for the renderer.
 */
const pageFor = (section, page) => (section.repo ? { ...page, target: { kind: 'repo', repo: section.repo }, repos: [], detection: section.detection || null } : page);

/**
 * Renders one section into an element, catching renderer errors so one bad section never blanks the page.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} section - Entry of data.sections.
 * @param {object} page - Page context.
 * @returns {void}
 */
function renderSection(el, section, page) {
  if (section.error) {
    el.innerHTML = errorCard(t('{section} could not be built', { section: t(section.title) }), section.error);
    return;
  }
  try {
    RENDERERS[section.id].render(el, section.data, pageFor(section, page));
  } catch (err) {
    console.error(err);
    el.innerHTML = errorCard(t('{section} could not be displayed', { section: t(section.title) }), err.message);
  }
}

/**
 * Shows what the URL hash names.
 * @param {object} data - data.json content.
 * @param {object} page - Page context.
 * @param {boolean} opening - Whether the visitor has just come to this page, rather than changed how it looks.
 * @returns {void}
 */
function show(data, page, opening) {
  const settings = location.hash === `#${SETTINGS}`;
  const wall = location.hash === `#${WALL}`;
  showSince(wall ? null : data, page, { quiet: settings }); // the second screen reads GitHub itself
  if (wall) {
    closeWall = openWall($('#main'), data, page);
    return;
  }
  const { tab, section } = settings ? {} : resolveHash(data.sections, location.hash.slice(1));
  $('#tabs').innerHTML = tabLinks(data.sections, tab);
  fitTabs($('#tabs'));
  $('#settingsBtn').classList.toggle('on', settings);
  if (settings) {
    $('#main').innerHTML = '<section class="stack" id="section"></section>';
    renderSettings($('#section'), data, { setLanguage, redraw: () => draw(data) });
    if (opening) enter($('#main'));
    return;
  }
  if (!section) {
    $('#main').innerHTML = `<p class="loading">${esc(t('No section is selected. Open the settings to pick some.'))}</p>`;
    return;
  }
  const shown = onPage(data.sections, section);
  $('#main').innerHTML = `${section.repo ? `<div class="repo-nav">${repoNav(data.sections, section)}</div>` : ''}<div class="stack">${shown.map((s, i) => `${i ? `<h2 class="part">${esc(t(s.title))}</h2>` : ''}<section class="stack"></section>`).join('')}</div>`;
  const together = Object.fromEntries(shown.map((s) => [s.id, s.data]));
  drawIn($('#main'), opening && !isStill());
  $$('section', $('#main')).forEach((el, i) => renderSection(el, shown[i], { ...page, section: `${shown[i].id} ${shown[i].repo || ''}`, together, repoHash: (repo) => repoHash(data.sections, repo) }));
  if (opening) enter($('#main'));
}

/**
 * Changes the language with the menu of the top bar, which redraws the page.
 * @param {string} id - Language.
 * @returns {void}
 */
function setLanguage(id) {
  $(`#language button[value="${id}"]`).click();
}

/**
 * Writes how old the data is.
 * @param {object} data - data.json content.
 * @returns {void}
 */
function showAge(data) {
  Object.assign($('#updated'), { textContent: t('updated {when}', { when: ago(data.generatedAt) }), title: fmtDateTime(data.generatedAt) });
}

/**
 * Draws the whole page in the current language, theme and preferences.
 * @param {object} data - data.json content.
 * @param {boolean} [opening=false] - See show().
 * @returns {void}
 */
function draw(data, opening = false) {
  closeWall();
  closeWall = () => {};
  setDateStyle({ ...data.settings, ...readPreferences() });
  translatePage();
  drawMusic(data.music);
  const title = data.settings.title || defaultTitle(data.target, data.settings);
  document.title = `${title} · Dashboard`;
  $('#title').textContent = title;
  const label = labelOf(data.target);
  Object.assign($('#targetLink'), { href: targetUrl(data.target), textContent: label === title ? t('View on GitHub') : label });
  showAge(data);
  if (data.fatal && !(location.hash === `#${WALL}` && ownerOf(data))) {
    showSince(null);
    $('#main').innerHTML = errorCard(t('The dashboard could not be built'), data.fatal);
    return;
  }
  show(data, { title, target: data.target, repos: reposOf(data), host: data.host, settings: data.settings, detection: data.detection, people: data.people || {}, owner: data.owner }, opening);
}

/**
 * Builds the page from data.json, and redraws it when something it depends on changes.
 * @param {object} first - data.json content.
 * @returns {void}
 */
function build(first) {
  let data = first;
  const redraw = () => draw(data);
  showPicture(pictureOf(data.target, data.settings));
  wireLanguage($('#language'), TEXTS, redraw);
  initTheme($('#themeBtn'), redraw); // charts take the colors of the theme
  window.addEventListener('resize', () => fitTabs($('#tabs')));
  document.fonts.addEventListener('loadingdone', () => fitTabs($('#tabs')));
  window.addEventListener('hashchange', () => {
    draw(data, true);
    scrollTo(0, 0);
  });
  watchData(readData, (found) => {
    const update = updateFor(data, found);
    if (update === 'reload') {
      if (!playing()) location.reload(); // it would stop the music; a later check does it
    } else if (update === 'keep') showAge(data);
    else {
      const y = scrollY;
      data = found;
      redraw();
      scrollTo(0, y);
    }
  });
  draw(data, true);
}

loadLanguage(TEXTS)
  .then(() => firstData)
  .then((data) => (data.configured ? build(data) : location.replace('setup.html')))
  .catch((err) => {
    $('#main').innerHTML = errorCard(t('Could not load the dashboard'), err.message);
  });
