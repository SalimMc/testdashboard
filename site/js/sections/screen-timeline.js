/**
 * @file Timeline of the screens: one row per screen, one segment per status over time, with the first issue and the first
 * file as dots. Time runs from left to right in every language.
 */

import { fmtDate } from '../core/dates.js';
import { esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { STATUSES, statusName } from './screen-status.js';

const DAY = 86400;
const MAX_TICKS = 8;

/**
 * Dates written above the rows, a whole number of weeks apart.
 * @param {number} from - Unix seconds.
 * @param {number} to - Unix seconds.
 * @returns {number[]} Dates.
 */
export function ticks(from, to) {
  const step = Math.max(1, Math.ceil((to - from) / (7 * DAY) / MAX_TICKS)) * 7 * DAY;
  return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
}

/**
 * The timeline.
 * @param {object[]} units - Units, grouped by feature.
 * @returns {string} HTML.
 */
export function timeline(units) {
  const dated = units.filter((u) => u.periods.length);
  if (!dated.length) return `<div class="card empty">${esc(t('Nothing yet.'))}</div>`;
  const created = (u) => Math.min(...[u.screen, u.viewModel].filter(Boolean).map((f) => f.created));
  const now = Math.max(...dated.map((u) => u.periods.at(-1).to));
  const from = Math.min(...dated.flatMap((u) => [u.periods[0].from, u.asked || Infinity])) - DAY;
  const to = now + DAY;
  const x = (time) => `${((100 * (time - from)) / (to - from)).toFixed(2)}%`;
  const dot = (time, kind, text) => (Number.isFinite(time) && time ? `<b class="${kind}" style="left:${x(time)}" title="${esc(`${text} · ${fmtDate(time)}`)}"></b>` : '');
  const bar = (p) => `<i class="status-${p.status}" style="left:${x(p.from)};width:${((100 * (p.to - p.from)) / (to - from)).toFixed(2)}%"
    title="${esc(`${statusName(p.status)} · ${fmtDate(p.from)} → ${p.to === now ? t('today') : fmtDate(p.to)}`)}"></i>`;
  const row = (u) => `<div class="tl-row"><span class="tl-name" dir="auto" title="${esc(`${u.key} · ${statusName(u.status)}`)}">${esc(u.key)}</span>
    <div class="tl-track" dir="ltr">${u.periods.map(bar).join('')}${dot(u.asked, 'asked', t('First issue'))}${dot(created(u), 'created', t('First file'))}</div></div>`;
  const features = [...new Set(dated.map((u) => u.feature))];
  return `<div class="card timeline"><div class="tl-row tl-axis"><span></span><div class="tl-track" dir="ltr">${ticks(from, now - 5 * DAY).map((time) => `<span style="left:${x(time)}">${esc(fmtDate(time))}</span>`).join('')}</div></div>
    <div class="tl-body">${features.map((f) => `<div class="tl-feature">${esc(f)}</div>${dated.filter((u) => u.feature === f).map(row).join('')}`).join('')}
      <div class="tl-row tl-now" aria-hidden="true"><span></span><div class="tl-track" dir="ltr"><em style="left:${x(now)}">${esc(t('today'))}</em></div></div></div>
    <p class="status-legend small">${STATUSES.map(([id, name]) => `<span><i class="status-${id}"></i>${esc(t(name))}</span>`).join('')}<span><b class="asked"></b>${esc(t('First issue'))}</span><span><b class="created"></b>${esc(t('First file'))}</span></p></div>`;
}
