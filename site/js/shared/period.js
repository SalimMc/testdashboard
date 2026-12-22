/**
 * @file Periods of the charts: the week (starting on any day) or the calendar month, from `settings.period` and
 * `settings.weekStart`. Every series counted over time goes through a period, so they all change together.
 * Periods start at 00:00 UTC; timestamps are unix seconds. Shared: the build counts with it, the setup page previews it.
 */

import { DEFAULT_SETTINGS, WEEKDAYS } from './settings.js';

const DAY = 86400;

/**
 * @typedef {object} Period
 * @property {(t: number) => number} start - Start of the period containing a timestamp.
 * @property {(start: number) => number} next - Start of the period after the one starting at `start`.
 */

/**
 * Creates the period of a dashboard.
 * @param {{period?: string, weekStart?: string}} [settings] - Normalized settings (site/js/shared/settings.js).
 * @returns {Period} The period.
 */
export function createPeriod({ period = DEFAULT_SETTINGS.period, weekStart = DEFAULT_SETTINGS.weekStart } = {}) {
  if (period === 'month') {
    const month = (t, shift) => {
      const d = new Date(t * 1000);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + shift, 1) / 1000;
    };
    return { start: (t) => month(t, 0), next: (start) => month(start, 1) };
  }
  const first = WEEKDAYS.indexOf(weekStart);
  return {
    start: (t) => {
      const day = Math.floor(t / DAY);
      return (day - ((day + 10 - first) % 7)) * DAY; // day 0 was a Thursday: (day + 3) % 7 is 0 on Mondays
    },
    next: (start) => start + 7 * DAY,
  };
}

/** Weeks starting on Monday, the default. */
export const DEFAULT_PERIOD = createPeriod();
