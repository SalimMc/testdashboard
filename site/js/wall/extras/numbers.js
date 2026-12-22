/**
 * @file Extra scenes that say one number: what the code would be in the real world, habits, past days, and the last weeks in columns.
 */

import { fmtDate, perPeriod, periodLabels, weekdayName } from '../../core/dates.js';
import { esc, fmtNum } from '../../core/format.js';
import { count, later, t } from '../../core/i18n.js';
import { counter } from '../../core/motion.js';
import { columns, scene } from '../scene.js';
import { memoriesOf, rhythmsOf, totalsOf } from './facts.js';

/** Lines on a printed page and its height in metres, pages of a novel, and most books drawn. */
const [PAGE, PAGE_HIGH, NOVEL, MAX_BOOKS] = [50, 0.297, 300, 60];
/** Seconds to type a line. */
const TYPING = 10;
/** Periods drawn. */
const MAX_COLUMNS = 6;

/**
 * Scene with one number.
 * @param {string} title - Title.
 * @param {string} icon - Icon.
 * @param {string} big - The number (HTML).
 * @param {string} text - What it counts.
 * @returns {string} HTML.
 */
const number = (title, icon, big, text) => scene(title, `<div class="wall-number"><span class="wall-icon">${icon}</span><b class="wall-big">${big}</b><p>${esc(text)}</p></div>`);

/** The lines written, as books on shelves. */
function books(written) {
  const pages = Math.round(written / PAGE);
  const novels = Math.round(pages / NOVEL);
  const spine = (i) => `<i style="--i:${i};--tone:var(--cat-${(i % 8) + 1});--tall:${72 + ((i * 37) % 28)}%;--wide:${(1.5 + ((i * 13) % 5) / 5).toFixed(1)}em"></i>`;
  return scene(t('Printed, this code would be…'), `<p class="wall-sum"><b>${esc(count(novels, 'novel'))}</b> <span class="muted">${esc(`${count(written, 'line')} · ${count(pages, 'page')}`)}</span></p>
    <div class="wall-books" aria-hidden="true">${Array.from({ length: Math.min(novels, MAX_BOOKS) }, (_, i) => spine(i)).join('')}</div>`);
}

/**
 * Cards of one number.
 * @param {object} data - data.json content.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export function numberCards(data) {
  const n = totalsOf(data);
  const metres = Math.round((n.written / PAGE) * PAGE_HIGH);
  const hours = Math.round((n.written * TYPING) / 3600);
  const best = n.perDay?.indexOf(Math.max(...n.perDay));
  const percent = (part) => `${fmtNum(Math.round(part * 100))}%`;
  const say = (icon, big, text) => () => number(t('Did you know?'), icon, big(), text());
  return [
    ['books', n.written >= (PAGE * NOVEL) / 2, () => books(n.written)],
    ['paper', metres > 9, say('📜', () => counter(metres), () => t('metres of paper, if these lines were printed on one long strip'))],
    ['typing', hours > 1, say('⌨️', () => counter(hours), () => t('hours to type all these lines again, at one every ten seconds'))],
    ['deleted', n.deleted > 99, say('🧹', () => counter(n.deleted), () => t('lines deleted: these will never have a bug again'))],
    ['weekday', n.perDay?.[best] > 9, say('📅', () => esc(weekdayName(best, 'long')), () => t('the day of the week with the most commits: {n}', { n: fmtNum(n.perDay[best]) }))],
    ['night', n.night > 4, say('🦉', () => counter(n.night), () => t('commits written between midnight and 5:00'))],
    ['weekend', n.weekend > 0.01, say('🏖️', () => percent(n.weekend), () => t('of the commits are written on a weekend'))],
    ['tests', n.tests > 0.01, say('🧪', () => percent(n.tests), () => t('of the code is there to test the rest'))],
    ['average', n.activeDays > 2, say('🔨', () => counter(Math.round(n.commits / n.activeDays)), () => t('commits per day of work, on average'))],
    ['merge', n.hoursToMerge > 0, say('⏱️', () => fmtNum(Math.round(n.hoursToMerge * 10) / 10), () => t('hours from a pull request to its merge, for half of them'))],
    ['first', n.first, say('🌱', () => counter(Math.floor((Date.now() / 1000 - n.first) / 86400)), () => t('days since the first commit, on {date}', { date: fmtDate(n.first) }))],
    ['words', n.words > 999, say('✍️', () => counter(n.words), () => t('words written in the course notes'))],
  ].filter(([, known]) => known).map(([id, , draw]) => ({ id, draw }));
}

/**
 * Cards of past days.
 * @param {{today: object | null}} facts - Facts (js/wall/facts.js).
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const memoryCards = ({ today: work }, today) => memoriesOf(work, today).map(({ ago, day, n }) => ({
  id: String(ago),
  draw: () => {
    const date = fmtDate(day);
    return number(t('A look back'), '🕰️', counter(n), `${work.word === 'commit' ? t('commits on {date}', { date }) : t('contributions on {date}', { date })} · ${t('{n} days ago', { n: fmtNum(ago) })}`);
  },
}));

/** Title of the columns, per series. */
const RHYTHMS = { commits: () => perPeriod('Commits'), added: () => perPeriod('Lines added'), merged: () => perPeriod('Pull requests merged'), solved: () => perPeriod('Solved') };

/** Remark about the last whole period against the one before: more, less, the same. */
const TRENDS = [later('It speeds up.'), later('It slows down.'), later('A steady pace.')];

/**
 * Cards of the last periods.
 * @param {object} data - data.json content.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const rhythmCards = (data) => rhythmsOf(data).map(({ id, starts, values }) => ({
  id,
  draw: () => {
    const labels = periodLabels(starts).slice(-MAX_COLUMNS);
    const shown = values.slice(-MAX_COLUMNS);
    const [before, last] = [0, ...values].slice(-3, -1); // the current one is not over
    const trend = last > before * 1.1 ? 0 : last < before * 0.9 ? 1 : 2;
    return scene(RHYTHMS[id](), `<p class="wall-mood">${esc(t(TRENDS[trend]))}</p>${columns(shown.map((n, i) => ({ n, label: labels[i], now: i === shown.length - 1 })))}`);
  },
}));
