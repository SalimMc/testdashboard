/**
 * @file "Display" card of the config page: title, time zone, how time is grouped and written, with a preview that
 * follows the choices. Pure functions returning strings, except wireDisplay().
 */

import { choice, settingOptions } from '../core/choices.js';
import { fmtDateTime, periodLabels, perPeriod, setDateStyle } from '../core/dates.js';
import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { createPeriod } from '../shared/period.js';
import { timezoneField, wireTimezone } from './timezone-field.js';

/** Heights (%) of the example bars of the preview. */
const SAMPLE = [35, 90, 62, 20, 74, 48];

/**
 * Example chart drawn with the chosen period and date format.
 * @param {object} settings - Settings.
 * @param {number} [now] - Unix seconds.
 * @returns {string} HTML.
 */
export function previewView(settings, now = Math.floor(Date.now() / 1000)) {
  setDateStyle(settings);
  const period = createPeriod(settings);
  const starts = [period.start(now)];
  while (starts.length < SAMPLE.length) starts.unshift(period.start(starts[0] - 1));
  const labels = periodLabels(starts.map((start) => new Date(start * 1000).toISOString().slice(0, 10)));
  return `<div class="card-head"><h3>${esc(perPeriod('Commits'))}</h3><span class="muted small">${esc(t('example, {date}', { date: fmtDateTime(new Date(now * 1000).toISOString()) }))}</span></div>
    <div class="preview-bars">${SAMPLE.map((h, i) => `<div><i style="height:${h}%"></i><span>${esc(labels[i])}</span></div>`).join('')}</div>`;
}

/**
 * The card.
 * @param {object} settings - Current settings.
 * @param {{title: string, bots: boolean}} options - Title used when the field is empty, and whether hiding bots applies.
 * @returns {string} HTML.
 */
export function displayCard(settings, { title, bots }) {
  const setting = (key, legend) => choice(key, legend, settingOptions(key), settings[key]);
  return `<section class="card"><div class="card-head"><h3>${esc(t('Display'))}</h3></div><div class="display">
  <div class="fields" data-period="${settings.period}">
    <label class="field"><span>${esc(t('Title'))}</span><input type="text" id="title" maxlength="120" placeholder="${esc(title)}" value="${esc(settings.title || '')}"></label>
    <div class="field"><label for="timezone">${esc(t('Time zone'))}</label>${timezoneField(settings.timezone)}</div>
    ${setting('period', t('Charts count per'))}${setting('clock', t('Hours'))}
    ${setting('weekStart', t('Weeks start on'))}${setting('dateFormat', t('Dates are written'))}
    ${bots ? `<label class="tick"><input type="checkbox" id="hideBots"${settings.hideBots ? ' checked' : ''}> ${esc(t('Hide bots from the rankings'))}</label>` : ''}
  </div><div class="preview" id="preview">${previewView(settings)}</div></div></section>`;
}

/**
 * Keeps the settings and the preview up to date with the fields.
 * @param {object} settings - Settings, changed in place.
 * @param {() => void} onChange - Called after each change.
 * @returns {void}
 */
export function wireDisplay(settings, onChange) {
  const fields = $('.display .fields');
  const update = () => {
    if (settings.period === 'month' && settings.dateFormat === 'week-number') { // a month has no week number
      settings.dateFormat = 'day-month';
      $('[name=dateFormat][value=day-month]').checked = true;
    }
    fields.dataset.period = settings.period;
    $('#preview').innerHTML = previewView(settings);
    onChange();
  };
  fields.addEventListener('input', (e) => {
    const { id, name, value, checked } = e.target;
    if (id === 'timezone') return;
    if (id === 'title') settings.title = value.trim() || null;
    else if (id === 'hideBots') settings.hideBots = checked;
    else settings[name] = value;
    update();
  });
  wireTimezone(settings.timezone, (zone) => {
    settings.timezone = zone;
    update();
  });
}
