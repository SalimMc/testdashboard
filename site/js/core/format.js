/**
 * @file Generic browser helpers: DOM shortcuts, HTML escaping, numbers and relative times (dates: dates.js).
 * Nothing here knows about the dashboard data. Numbers and times follow the language (i18n.js).
 */

import { intl, later, t } from './i18n.js';

/**
 * First element matching a CSS selector.
 * @param {string} sel - Selector.
 * @param {ParentNode} [root=document] - Where to search.
 * @returns {Element | null} The element.
 */
export const $ = (sel, root = document) => root.querySelector(sel);

/**
 * All elements matching a CSS selector.
 * @param {string} sel - Selector.
 * @param {ParentNode} [root=document] - Where to search.
 * @returns {Element[]} The elements.
 */
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/**
 * HTML-escapes a value. Every piece of GitHub data inserted with innerHTML must go through it.
 * @param {unknown} s - Value to escape.
 * @returns {string} Safe HTML text.
 */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Formats a number with thousands separators ("1,234"); "—" for null.
 * @param {number | null | undefined} n - Number.
 * @returns {string} Formatted number.
 */
export const fmtNum = (n) => (n == null ? '—' : intl('NumberFormat').format(n));

/**
 * Relative time ("3 days ago"); accepts unix seconds or an ISO string.
 * @param {number | string | null} time - Date.
 * @param {number} [now=Date.now()] - Reference time in milliseconds.
 * @returns {string} Relative time, or "—".
 */
export function ago(time, now = Date.now()) {
  if (time == null) return '—';
  const ms = typeof time === 'number' ? time * 1000 : Date.parse(time);
  const s = Math.max(0, (now - ms) / 1000);
  const units = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  const unit = units.find(([size]) => s >= size);
  return unit ? intl('RelativeTimeFormat').format(-Math.floor(s / unit[0]), unit[1]) : t('just now');
}

/**
 * A change with its sign ("+1,234", "−5").
 * @param {number} n - Number.
 * @returns {string} Signed number.
 */
export const fmtSigned = (n) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmtNum(Math.abs(n))}`;

/**
 * Last part of a path or of "owner/name".
 * @param {string} path - Path.
 * @returns {string} Its last segment.
 */
export const baseName = (path) => path.slice(path.lastIndexOf('/') + 1);

/**
 * Human file size ("1.2 MB").
 * @param {number} bytes - Size in bytes.
 * @returns {string} Formatted size.
 */
export function fmtBytes(bytes) {
  const units = [later('B'), later('KB'), later('MB'), later('GB')];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const digits = v >= 10 || i === 0 ? 0 : 1;
  return `${intl('NumberFormat', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)} ${t(units[i])}`;
}

/**
 * Color that Chart.js can read: one beyond sRGB, "color(display-p3 …)", becomes the closest hexadecimal one.
 * @param {string} value - Color.
 * @returns {string} The same color when it is written in another way.
 */
export const plainColor = (value) => value.replace(/^color\(display-p3 ([\d. ]+)\)$/, (_, parts) => `#${parts.split(' ').map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`);

/**
 * Current value of a CSS custom property, e.g. css('--muted'); used to give charts the theme colors.
 * @param {string} name - Property name.
 * @returns {string} The value.
 */
export const css = (name) => plainColor(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
