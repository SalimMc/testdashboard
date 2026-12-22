/**
 * @file The `settings` of the config: allowed values, defaults and validation.
 * Shared between the browser and Node: standard JavaScript only.
 */

import { LINK_LISTS, readLinks } from './link-lists.js';
import { LOGIN_RE } from './targets.js';
import { DEFAULT_MUSIC } from './youtube-links.js';

/** Days of the week, Monday first: allowed values of `weekStart`, and the row order of the activity heatmap. */
export const WEEKDAYS = Object.freeze(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

/** Allowed values of the settings that are a choice. */
export const CHOICES = Object.freeze({
  period: Object.freeze(['week', 'month']), // one point of the charts: a week, or a month from its 1st to its last day
  weekStart: WEEKDAYS,
  dateFormat: Object.freeze(['day-month', 'month-day', 'numeric', 'week-number']), // 7 Dec, Dec 7, 07/12, W50
  clock: Object.freeze(['24h', '12h']),
});

/**
 * Default settings. `account` is the login whose picture and name a group of picked repositories takes: the group
 * was picked from that profile. `buddies` (logins and "owner/name"), `accounts` and `channels` (links)
 * are what the second screen of a person follows (link-lists.js); `music` holds the links the music of any dashboard is made of, and an
 * empty list turns it off.
 */
export const DEFAULT_SETTINGS = Object.freeze({
  title: null, timezone: 'UTC', hideBots: true, account: null, period: 'week', weekStart: 'monday', dateFormat: 'day-month', clock: '24h',
  buddies: Object.freeze([]), accounts: Object.freeze([]), channels: Object.freeze([]), music: DEFAULT_MUSIC,
});

/**
 * Whether a string is a time zone name the runtime knows (e.g. "Europe/Zurich").
 * @param {unknown} tz - Candidate time zone.
 * @returns {boolean} True when Intl accepts it.
 */
export function isTimeZone(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates the settings of a config and fills in the defaults. Unknown keys are ignored.
 * @param {object | null | undefined} raw - The `settings` value of the file.
 * @param {string[]} errors - Receives a message per invalid value.
 * @returns {typeof DEFAULT_SETTINGS} The settings.
 */
export function readSettings(raw, errors) {
  const s = raw || {};
  const out = { ...DEFAULT_SETTINGS };
  if (s.title != null) out.title = String(s.title).slice(0, 120);
  if (s.timezone != null) isTimeZone(s.timezone) ? (out.timezone = s.timezone) : errors.push(`Unknown time zone "${s.timezone}".`);
  if (s.hideBots != null) out.hideBots = Boolean(s.hideBots);
  if (s.account != null) LOGIN_RE.test(s.account) ? (out.account = s.account) : errors.push('"settings.account" must be a GitHub login.');
  for (const [key, { max }] of Object.entries(LINK_LISTS)) {
    if (s[key] == null) continue;
    const { values, wrong } = readLinks(key, [s[key]].flat());
    if (wrong.length) errors.push(`"settings.${key}" has links that are not recognized: ${wrong.join(', ')}.`);
    else if (values.length > max) errors.push(`"settings.${key}" must be a list of ${max} links at most.`);
    else out[key] = values;
  }
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (s[key] == null) continue;
    if (allowed.includes(s[key])) out[key] = s[key];
    else errors.push(`"settings.${key}" must be one of ${allowed.join(', ')}.`);
  }
  return out;
}
