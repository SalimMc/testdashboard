/**
 * @file What a visitor changes for themselves on the Settings page: how dates and hours are written. Kept in their
 * browser, over the settings of the dashboard (theme: theme.js, language: i18n.js).
 */

import { CHOICES } from '../shared/settings.js';

const KEY = 'dashboard-preferences';

/** Settings a visitor can change; the others are part of the data. */
export const PERSONAL = ['dateFormat', 'clock'];

/**
 * Preferences of the visitor.
 * @returns {Record<string, string>} Known settings with a valid value only.
 */
export function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return Object.fromEntries(PERSONAL.filter((key) => CHOICES[key].includes(saved[key])).map((key) => [key, saved[key]]));
  } catch {
    return {}; // not ours
  }
}

/**
 * Saves a preference.
 * @param {string} key - One of PERSONAL.
 * @param {string} value - Value; empty to follow the dashboard again.
 * @returns {void}
 */
export function savePreference(key, value) {
  localStorage.setItem(KEY, JSON.stringify({ ...readPreferences(), [key]: value }));
}
