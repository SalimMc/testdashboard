/**
 * @file Ranking of a record of the "Badges" section: who holds it, and the window with everybody's place.
 */

import { openDialog } from '../core/dialog.js';
import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { burst } from '../core/motion.js';
import { person } from '../core/ui.js';
import { UNITS } from './awards-catalog.js';
import { LIVE } from './awards-live.js';

/**
 * People of a row of a ranking: one, or two when a pair holds the record.
 * @param {[string, number, number?, string?]} row - [login, value, value to show, partner].
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
export const who = ([login, , , partner], page) => [login, partner].filter(Boolean).map((l) => person(l, page.people)).join(' ');

/**
 * Value of a row of a ranking, with its unit.
 * @param {string} id - Record.
 * @param {[string, number, number?]} row - Row.
 * @returns {string} Plain text.
 */
export const valueOf = (id, [, value, shown]) => UNITS[LIVE[id][3]](shown ?? value);

/**
 * Rows at the top of a ranking: several when there is a tie.
 * @param {{ranking: Array[]}} badge - Live badge.
 * @returns {Array[]} Rows.
 */
export const holdersOf = ({ ranking }) => ranking.filter(([, value]) => value === ranking[0][1]);

/**
 * Place of each row of a ranking; equal values share the best one.
 * @param {Array[]} ranking - Rows, best first.
 * @returns {number[]} Places, from 1.
 */
export const places = (ranking) => ranking.map(([, value]) => ranking.findIndex((r) => r[1] === value) + 1);

/**
 * Opens the ranking of a record.
 * @param {object} badge - Live badge.
 * @param {object} page - Page context.
 * @param {HTMLElement} from - Its card, which the window grows from.
 * @returns {void}
 */
export function openRanking({ id, ranking }, page, from) {
  const [icon, name, rule] = LIVE[id];
  const place = places(ranking);
  const rows = ranking.map((row, i) => `<li class="metal-${Math.max(0, 4 - place[i])}"><b class="place">${place[i]}</b><span class="grow">${who(row, page)}</span><b>${esc(valueOf(id, row))}</b></li>`);
  const dialog = openDialog(`<header class="ranking-head"><span class="badge-icon" aria-hidden="true">${icon}</span><div><h2>${esc(t(name))}</h2><p class="muted">${esc(t(rule))}</p></div></header>
    <ol class="ranking">${rows.join('')}</ol>`, from, t(name));
  Promise.allSettled(dialog.getAnimations().map((a) => a.finished)).then(() => dialog.open && burst($('.badge-icon', dialog), [icon], 10)); // while it grows, the window is the frame of what it holds
}
