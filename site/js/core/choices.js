/**
 * @file Fields made of a few buttons, one of which is chosen, and the texts of the settings that are a choice. Used
 * by the setup page and by the Settings page of the dashboard.
 */

import { weekdayName } from './dates.js';
import { esc } from './format.js';
import { t } from './i18n.js';
import { WEEKDAYS } from '../shared/settings.js';

/**
 * Values of a setting that is a choice, with their text.
 * @param {'period'|'weekStart'|'dateFormat'|'clock'} key - Setting.
 * @returns {[string, string][]} [value, text].
 */
export const settingOptions = (key) => ({
  period: () => [['week', t('Week')], ['month', t('Month (1st to last day)')]],
  weekStart: () => WEEKDAYS.map((day, i) => [day, weekdayName(i)]),
  dateFormat: () => [['day-month', t('7 Dec')], ['month-day', t('Dec 7')], ['numeric', '07/12'], ['week-number', t('W{n}', { n: 50 })]],
  clock: () => [['24h', '14:30'], ['12h', '2:30 PM']],
})[key]();

/**
 * The field.
 * @param {string} name - Name of its inputs.
 * @param {string} legend - Text above (plain text).
 * @param {[string, string, string?][]} options - [value, text, picture before it (HTML)].
 * @param {string} value - Current value.
 * @returns {string} HTML.
 */
export const choice = (name, legend, options, value) => `<fieldset class="field" data-field="${esc(name)}"><legend>${esc(legend)}</legend><div class="segments">
  ${options.map(([id, text, picture = '']) => `<label><input type="radio" name="${esc(name)}" value="${esc(id)}"${id === value ? ' checked' : ''}><span>${picture}${esc(text)}</span></label>`).join('')}</div></fieldset>`;
