/**
 * @file Time helpers for the analyzers: series per period (week or month), time-zone aware weekday and hour.
 * All timestamps are unix seconds unless the name says otherwise.
 */

import { DEFAULT_PERIOD } from '../../site/js/shared/period.js';

const WEEKDAY_INDEX = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/**
 * Unix seconds of an ISO date string.
 * @param {string | null | undefined} iso - ISO 8601 date.
 * @returns {number | null} Seconds since the epoch, or null when missing.
 */
export function unix(iso) {
  return iso ? Math.floor(Date.parse(iso) / 1000) : null;
}

/**
 * Counts values per period, filling the periods with no value with zeros.
 * @param {{t: number, v?: number}[]} items - Dated items; `v` is the amount (1 when missing).
 * @param {{from?: number, to?: number}} [range] - Optional bounds (unix seconds) to extend the series.
 * @param {import('../../site/js/shared/period.js').Period} [period] - Week or month (ctx.period).
 * @returns {{start: string, v: number}[]} One entry per period, oldest first; `start` is its first day as YYYY-MM-DD.
 */
export function periodSeries(items, range = {}, period = DEFAULT_PERIOD) {
  const sums = new Map();
  for (const { t, v = 1 } of items) {
    const p = period.start(t);
    sums.set(p, (sums.get(p) || 0) + v);
  }
  if (!sums.size && range.from == null) return [];
  const keys = [...sums.keys()];
  const last = period.start(range.to ?? Math.max(...keys));
  const out = [];
  for (let p = period.start(range.from ?? Math.min(...keys)); p <= last; p = period.next(p)) out.push({ start: isoDay(p), v: sums.get(p) || 0 });
  return out;
}

/**
 * YYYY-MM-DD of a timestamp, in UTC.
 * @param {number} t - Unix seconds.
 * @returns {string} The date.
 */
export function isoDay(t) {
  return new Date(t * 1000).toISOString().slice(0, 10);
}

/**
 * Creates a function giving the weekday (0 = Monday), hour, minute and day (a number that grows by one) of a timestamp in a
 * time zone.
 * The formatter is built once and the answers are kept: formatting is slow on thousands of commits.
 * @param {string} timeZone - IANA time zone, e.g. "Europe/Zurich".
 * @returns {(t: number) => {weekday: number, hour: number, minute: number, day: number}} The converter.
 */
export function zonedClock(timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
  const known = new Map();
  const read = (t) => {
    const parts = fmt.formatToParts(new Date(t * 1000));
    const get = (type) => parts.find((p) => p.type === type).value;
    return { weekday: WEEKDAY_INDEX[get('weekday')], hour: Number(get('hour')) % 24, minute: Number(get('minute')), day: Date.UTC(get('year'), get('month') - 1, get('day')) / 86400000 };
  };
  return (t) => known.get(t) || known.set(t, read(t)).get(t);
}
