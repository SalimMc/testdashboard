/**
 * @file Small drawings that need no library: the skyline of daily counts, sparklines, the clock of the hours of work,
 * a bar split in shares and outlined icons. Like the charts, time goes from left to right in every language.
 */

import { fmtDate, fmtHour } from './dates.js';
import { esc, fmtNum } from './format.js';
import { count } from './i18n.js';

/** Days of a skyline: half a year, so that each one stays wide enough to be pointed at. */
const SKYLINE_DAYS = 182;

/**
 * One bar per day, today on the right.
 * @param {[string, number][]} days - [YYYY-MM-DD, count] in chronological order.
 * @param {(n: number) => string} say - Writes a count, for the tooltip.
 * @returns {string} HTML; empty when nothing happened.
 */
export function skyline(days, say) {
  const shown = days.slice(-SKYLINE_DAYS);
  const max = Math.max(...shown.map(([, n]) => n), 0);
  if (!max) return '';
  return `<div class="skyline">${shown.map(([day, n], i) => `<span title="${esc(`${fmtDate(day)} · ${say(n)}`)}"><i style="height:${n ? Math.max(4, (n / max) * 100).toFixed(1) : 0}%;--i:${i}"></i></span>`).join('')}</div>`;
}

/**
 * Curve of a series without axes.
 * @param {number[]} values - Values in chronological order.
 * @returns {string} SVG, as wide as its container.
 */
export function sparkline(values) {
  const series = values.length > 1 ? values : [0, ...values, 0];
  const max = Math.max(...series, 1);
  const points = series.map((v, i) => `${((i / (series.length - 1)) * 100).toFixed(2)},${(30 - (v / max) * 28).toFixed(2)}`);
  return `<svg class="spark" viewBox="0 0 100 31" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,31 ${points.join(' ')} 100,31"/><polyline points="${points.join(' ')}"/></svg>`;
}

/**
 * Slice of a ring.
 * @param {number} from - Start, in hours.
 * @param {number} to - End, in hours.
 * @param {number} inner - Inner radius.
 * @param {number} outer - Outer radius.
 * @returns {string} SVG path.
 */
function slice(from, to, inner, outer) {
  const at = (hour, r) => {
    const angle = (hour / 24) * 2 * Math.PI - Math.PI / 2;
    return `${(Math.cos(angle) * r).toFixed(2)} ${(Math.sin(angle) * r).toFixed(2)}`;
  };
  return `M${at(from, inner)}L${at(from, outer)}A${outer} ${outer} 0 0 1 ${at(to, outer)}L${at(to, inner)}A${inner} ${inner} 0 0 0 ${at(from, inner)}Z`;
}

/**
 * Clock of 24 hours: the longer the ray, the more commits.
 * @param {number[]} hours - 24 counts, from midnight.
 * @param {string} title - Text in the middle, under the busiest hour.
 * @param {number} [now] - Current hour: gives it a mark, and a hand that goes round (css/wall-scenes.css).
 * @returns {string} SVG; the middle is empty without commits.
 */
export function dayClock(hours, title, now) {
  const max = Math.max(...hours, 1);
  const rays = hours.map((n, h) => {
    const outer = 46 + (n / max) * 52;
    return `<g style="--i:${h}"${h === now ? ' class="now"' : ''}><title>${esc(`${fmtHour(h)} · ${count(n, 'commit')}`)}</title><path class="zone" d="${slice(h, h + 1, 46, 98)}"/><path class="ray" d="${slice(h + 0.08, h + 0.92, 46, Math.max(outer, 47.5))}"/></g>`;
  });
  const marks = [[0, 0, -104], [6, 112, 4], [12, 0, 113], [18, -112, 4]].map(([h, x, y]) => `<text x="${x}" y="${y}">${h}</text>`);
  return `<svg class="clock" viewBox="-122 -118 244 236" role="img" aria-label="${esc(title)}">${rays.join('')}${marks.join('')}${now == null ? '' : `<path class="hand" d="${slice(-1.6, 0, 46, 98)}"/>`}
    ${hours.includes(max) ? `<text class="big" y="4">${esc(fmtHour(hours.indexOf(max)))}</text><text class="note" y="18">${esc(title)}</text>` : ''}</svg>`;
}

/**
 * A bar split between a few names, with its legend.
 * @param {{name: string, value: number}[]} parts - Parts, biggest first (8 at most: one color each).
 * @param {(n: number) => string} [say] - Writes a value.
 * @returns {string} HTML.
 */
export function shareBar(parts, say = fmtNum) {
  const total = parts.reduce((sum, p) => sum + p.value, 0) || 1;
  const percent = (p) => `${fmtNum(Number(((p.value / total) * 100).toFixed(p.value / total < 0.1 ? 1 : 0)))}%`;
  const tone = (i) => `--tone:var(--cat-${i + 1})`;
  return `<div class="shares">${parts.map((p, i) => `<i style="flex-grow:${p.value};${tone(i)}" title="${esc(`${p.name} · ${percent(p)}`)}"></i>`).join('')}</div>
    <ul class="share-legend">${parts.map((p, i) => `<li><i style="${tone(i)}"></i><span class="grow">${esc(p.name)}</span><span class="muted small">${esc(say(p.value))}</span><b>${percent(p)}</b></li>`).join('')}</ul>`;
}

/** Outlines of the icons, on a grid of 24. */
const OUTLINES = {
  folder: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z',
  star: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
  fork: 'M8 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm-6 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM6 7v2c0 2 1 3 3 3h6c2 0 3-1 3-3V7m-6 5v5',
};

/**
 * Small outlined icon, in the color of the text.
 * @param {'folder'|'star'|'fork'} name - Icon.
 * @returns {string} SVG, ignored by screen readers.
 */
export const icon = (name) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${OUTLINES[name]}"/></svg>`;
