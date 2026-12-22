/**
 * @file Settings page of the dashboard (#settings): reconfigure it, choose how it looks for oneself, and what it runs
 * on. Personal choices stay in the browser (core/preferences.js, theme.js, i18n.js).
 */

import { choice, settingOptions } from '../core/choices.js';
import { fmtDateTime } from '../core/dates.js';
import { $, ago, esc } from '../core/format.js';
import { count, language, LANGUAGES, t } from '../core/i18n.js';
import { labelOf } from '../core/identity.js';
import { flag } from '../core/language-menu.js';
import { readPreferences, savePreference } from '../core/preferences.js';
import { setTheme, themeChoice } from '../core/theme.js';
import { DEFAULT_THEME, themeGallery } from './themes.js';
import { card, link } from '../core/ui.js';

/** Hash of the page. */
export const SETTINGS = 'settings';

/**
 * The page.
 * @param {object} data - data.json content.
 * @returns {string} HTML.
 */
function settingsHtml(data) {
  const { host, settings } = data;
  const mine = readPreferences();
  const look = themeChoice();
  const orDefault = (key) => [['', t('As configured')], ...settingOptions(key)];
  const repos = new Set(data.sections.filter((s) => s.repo).map((s) => s.repo)).size;
  const facts = [labelOf(data.target), data.target.org && count(repos, 'repository', 'repositories'), count(data.sections.filter((s) => !s.repo).length, 'section'), settings.timezone];
  return `<h2 class="part">${esc(t('Settings'))}</h2>
    <div class="card callout"><div class="grow"><h3>${esc(t('Reconfigure this dashboard'))}</h3>
      <p class="muted">${esc(t('Change the repositories, the sections of each page, the title, the time zone, or count per week or per month. Your current choices are already filled in, and one commit applies the new ones.'))}</p>
      <p class="muted small"><bdi>${esc(facts.filter(Boolean).join(' · '))}</bdi></p></div>
      <a class="btn primary" href="setup.html">${esc(t('Reconfigure'))}</a></div>
    ${card(t('Theme'), `${choice('mode', t('Light or dark'), [['auto', t('Automatic')], ['light', t('Light')], ['dark', t('Dark')]], look.mode)}
      ${themeGallery(look.palette || DEFAULT_THEME)}`, t('only for you, in this browser'))}
    ${card(t('Display'), `<div class="fields">
      ${choice('language', t('Language'), LANGUAGES.map((l) => [l.id, l.name, flag(l.id)]), language().id)}
      ${choice('dateFormat', t('Dates are written'), orDefault('dateFormat').filter(([id]) => id !== 'week-number' || settings.period === 'week'), mine.dateFormat || '')}
      ${choice('clock', t('Hours'), orDefault('clock'), mine.clock || '')}</div>`, t('only for you, in this browser'))}
    ${card(t('About'), `<ul class="list">
      <li><span class="grow">${esc(t('Last update'))}</span><span class="muted">${esc(fmtDateTime(data.generatedAt))} (${esc(ago(data.generatedAt))})</span></li>
      <li><span class="grow">${esc(t('Engine'))}</span><span class="muted">${link('https://github.com/SalimMc/Dashboard-maker', `Dashboard-maker ${data.engine}`)}</span></li>
      ${host?.repo ? `<li><span class="grow">${esc(t('Repository of this dashboard'))}</span><span class="muted">${link(`https://github.com/${host.repo}`, host.repo)}</span></li>` : ''}</ul>`)}`;
}

/**
 * Shows the page.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} data - data.json content.
 * @param {{setLanguage: (id: string) => void, redraw: () => void}} actions - Apply a language, or the other choices.
 * @returns {void}
 */
export function renderSettings(el, data, { setLanguage, redraw }) {
  el.innerHTML = settingsHtml(data);
  el.addEventListener('change', ({ target }) => {
    const apply = () => {
      redraw();
      $(`#section [name="${target.name}"][value="${target.value}"]`)?.focus({ preventScroll: true }); // the arrow keys go on from here
    };
    if (target.name === 'language') setLanguage(target.value);
    else if (target.name === 'mode') setTheme({ mode: target.value }, target.closest('label'), apply);
    else if (target.name === 'palette') setTheme({ palette: target.value === DEFAULT_THEME ? null : target.value }, target.closest('label'), apply);
    else {
      savePreference(target.name, target.value);
      apply();
    }
  });
}
