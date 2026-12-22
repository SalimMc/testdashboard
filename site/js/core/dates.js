/**
 * @file Dates, hours and chart periods written the way the settings ask (site/js/shared/settings.js), in the language
 * of the page (i18n.js).
 * The page calls setDateStyle() once, then every renderer uses the same functions without passing settings around.
 */

import { intl, isRtl, language, t } from './i18n.js';
import { DEFAULT_SETTINGS, WEEKDAYS } from '../shared/settings.js';

const DAY_MS = 86400000;
let style = DEFAULT_SETTINGS;

/**
 * Sets how dates are written from now on.
 * @param {object} [settings] - Dashboard settings; missing keys take their default.
 * @returns {void}
 */
export function setDateStyle(settings = {}) {
  style = { ...DEFAULT_SETTINGS, ...settings };
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * ISO week number; a week starting on another day than Monday takes the number of its fourth day.
 * @param {Date} start - First day of the week.
 * @returns {{week: number, year: number}} Number, and the year it belongs to.
 */
function weekNumber(start) {
  const middle = new Date(start.getTime() + 3 * DAY_MS);
  const year = middle.getUTCFullYear();
  return { week: Math.floor((middle - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1, year };
}

/**
 * Writes the fields of a UTC date in the language of the page.
 * @param {Date} d - Date.
 * @param {Intl.DateTimeFormatOptions} fields - Fields wanted.
 * @returns {string} For example "Dec" or "Mon".
 */
const inWords = (d, fields) => intl('DateTimeFormat', { timeZone: 'UTC', ...fields }).format(d);

/**
 * Writes a day of the calendar (UTC fields).
 * @param {Date} d - Day.
 * @param {boolean} withYear - Whether to add the year.
 * @returns {string} "7 Dec 2026", "Dec 7, 2026" or "07/12/2026"; week numbers are for periods only.
 */
function writeDay(d, withYear) {
  const [day, year] = [d.getUTCDate(), d.getUTCFullYear()];
  if (style.dateFormat === 'numeric') return `${pad(day)}/${pad(d.getUTCMonth() + 1)}${withYear ? `/${year}` : ''}`;
  const month = inWords(d, { month: 'short' });
  if (style.dateFormat === 'month-day') return `${month} ${day}${withYear ? `, ${year}` : ''}`;
  if (language().id !== 'en') return inWords(d, { day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }) });
  return `${day} ${month}${withYear ? ` ${year}` : ''}`;
}

/**
 * Formats a date ("7 Nov 2026"); accepts unix seconds or an ISO string; "—" when missing.
 * @param {number | string | null} time - Date.
 * @returns {string} Formatted date.
 */
export function fmtDate(time) {
  if (time == null) return '—';
  const d = typeof time === 'number' ? new Date(time * 1000) : new Date(time);
  return writeDay(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), true); // the visitor's day
}

/**
 * Chart labels of days or periods. The year is added when they are not all in the same one.
 * @param {string[]} starts - First day of each period (YYYY-MM-DD), oldest first.
 * @param {'week'|'month'|'day'} [unit] - What each label stands for; the period of the settings by default.
 * @returns {string[]} Labels such as "7 Dec", "W50" or "Dec 2026".
 */
export function periodLabels(starts, unit = style.period) {
  const withYear = starts.length > 0 && starts[0].slice(0, 4) !== starts[starts.length - 1].slice(0, 4);
  return starts.map((iso) => {
    const d = new Date(`${iso}T00:00:00Z`);
    if (unit === 'month') return inWords(d, { month: 'short', year: 'numeric' });
    if (unit === 'week' && style.dateFormat === 'week-number') {
      const { week, year } = weekNumber(d);
      return `${t('W{n}', { n: week })}${withYear ? ` ${year}` : ''}`;
    }
    return writeDay(d, withYear);
  });
}

/**
 * A period in words, with its days of the week: "Mon 7 Dec → Sun 13 Dec", or "Dec 2026" for a month.
 * @param {{start: string, end: number}} p - First day (YYYY-MM-DD) and end (unix seconds, excluded).
 * @returns {string} The words.
 */
export function fmtSpan({ start, end }) {
  if (style.period === 'month') return periodLabels([start])[0];
  const day = (d) => `${inWords(d, { weekday: 'short' })} ${writeDay(d, false)}`;
  return `${day(new Date(`${start}T00:00:00Z`))} ${isRtl() ? '←' : '→'} ${day(new Date(end * 1000 - DAY_MS))}`;
}

/**
 * A title about each period: perPeriod('Commits') is "Commits per week" or "Commits per month".
 * @param {string} what - What is counted, in English: dictionaries translate the whole title.
 * @returns {string} The title.
 */
export const perPeriod = (what) => t(`${what} per ${style.period}`);

/**
 * A title about the current period: thisPeriod('Merged') is "Merged this week" or "Merged this month".
 * @param {string} what - What happened, in English.
 * @returns {string} The title.
 */
export const thisPeriod = (what) => t(`${what} this ${style.period}`);

/**
 * An hour of the day.
 * @param {number} hour - 0 to 23.
 * @returns {string} "14:00" or "2 PM".
 */
export const fmtHour = (hour) => (style.clock === '12h' ? `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}` : `${hour}:00`);

/**
 * Writes a time of the day.
 * @param {number} hour - Hour, 0 to 23.
 * @param {number} minute - Minute.
 * @returns {string} "14:30" or "2:30 PM".
 */
const writeTime = (hour, minute) => (style.clock === '12h' ? `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}` : `${pad(hour)}:${pad(minute)}`);

/**
 * Time on the clock of the visitor, unlike the other functions of this file.
 * @param {Date} now - Instant.
 * @returns {string} "14:30" or "2:30 PM".
 */
export const fmtTime = (now) => writeTime(now.getHours(), now.getMinutes());

/**
 * Day on the calendar of the visitor, in words.
 * @param {Date} now - Instant.
 * @returns {string} For example "Saturday, December 12".
 */
export const fmtLongDay = (now) => new Intl.DateTimeFormat(language().locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

/**
 * Date and time of an instant, in the time zone of the dashboard.
 * @param {string} iso - ISO date.
 * @returns {string} For example "12 Dec 2026, 14:30".
 */
export function fmtDateTime(iso) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: style.timezone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return `${writeDay(new Date(Date.UTC(get('year'), get('month') - 1, get('day'))), true)}, ${writeTime(get('hour'), get('minute'))}`;
}

/**
 * Name of a day of the week.
 * @param {number} index - Index in WEEKDAYS (Monday = 0).
 * @param {'short'|'long'} [weekday] - Length.
 * @returns {string} For example "Mon".
 */
export const weekdayName = (index, weekday = 'short') => inWords(new Date(Date.UTC(2024, 0, 1 + index)), { weekday }); // 1 January 2024 was a Monday

/**
 * Days of the week in display order.
 * @returns {{index: number, name: string}[]} Index in WEEKDAYS (Monday = 0) and short name, first day of the week first.
 */
export function weekdayOrder() {
  const first = WEEKDAYS.indexOf(style.weekStart);
  return WEEKDAYS.map((_, i) => (first + i) % 7).map((index) => ({ index, name: weekdayName(index) }));
}
