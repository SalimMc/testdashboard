/**
 * @file Renderer of the "Achievements" section (data: scripts/analyzers/user/achievements.js): a collection of medals that
 * go from bronze to diamond, how many reached each metal, and how far the next level is.
 */

import { fmtDate } from '../core/dates.js';
import { esc, fmtNum } from '../core/format.js';
import { t } from '../core/i18n.js';
import { counter } from '../core/motion.js';
import { ACHIEVEMENTS, LEVELS, UNITS } from './awards-catalog.js';

/** Days during which a level is new. */
const NEW_DAYS = 7;

/**
 * Levels reached.
 * @param {{days: (string | null)[]}} a - Achievement.
 * @returns {number} From 0 to 4.
 */
const reached = (a) => a.days.filter(Boolean).length;

/**
 * A medal: its metal is the level reached.
 * @param {string} icon - What is in it: an icon, or HTML.
 * @param {number} level - Level reached, 0 when locked.
 * @returns {string} HTML.
 */
export const medal = (icon, level) => `<span class="medal metal-${level}" aria-hidden="true"><i>${icon}</i></span>`;

/**
 * Card of an achievement.
 * @param {object} a - Achievement.
 * @param {string} since - First day whose levels are new.
 * @returns {string} HTML.
 */
function achievementCard(a, since) {
  const [icon, name, rule, unit] = ACHIEVEMENTS[a.id];
  const level = reached(a);
  const next = a.levels[level];
  const steps = a.levels.map((need, i) => `<li class="metal-${a.days[i] ? i + 1 : 0}" title="${esc(`${t(LEVELS[i])} · ${UNITS[unit](need)}${a.days[i] ? ` · ${fmtDate(a.days[i])}` : ''}`)}"></li>`).join('');
  return `<article class="card award${level ? '' : ' locked'}">${a.days.some((d) => d > since) ? `<span class="new">${esc(t('New'))}</span>` : ''}
    ${medal(icon, level)}<div><h3>${esc(t(name))}</h3><p class="muted small">${esc(t(rule))}</p>
    <div class="progress"><i class="metal-${Math.min(4, level + 1)}" style="width:${next ? Math.min(100, (a.value / next) * 100).toFixed(1) : 100}%"></i></div>
    <div class="small award-value"><b>${fmtNum(a.value)}</b>${next ? `<span class="muted">/ ${fmtNum(next)}</span>` : `<span class="muted">${esc(t('complete'))}</span>`}<ol class="steps">${steps}</ol></div></div></article>`;
}

/**
 * How many achievements reached a metal.
 * @param {string} name - Name of the level, in English.
 * @param {number} level - From 1 to 4.
 * @param {object[]} list - Achievements.
 * @returns {string} HTML.
 */
function tier(name, level, list) {
  const [n, all] = [list.filter((a) => a.days[level - 1]).length, list.length].map(fmtNum);
  return `<li aria-label="${esc(`${t(name)}: ${n} / ${all}`)}">${medal(`<b>${n}</b>`, level)}<b>${esc(t(name))}</b><span class="muted small">/ ${all}</span></li>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const won = data.list.reduce((n, a) => n + reached(a), 0);
  const all = data.list.length * LEVELS.length;
  const since = new Date(Date.now() - NEW_DAYS * 86400000).toISOString().slice(0, 10);
  const inOrder = [...data.list].sort((a, b) => reached(b) - reached(a));
  el.innerHTML = `
    <div class="card collection"><div class="collection-total"><div class="ring" style="--part:${((won / all) * 100).toFixed(1)}%"><b>${counter(won)}</b><span class="muted small">/ ${fmtNum(all)}</span></div>
      <div><h3>${esc(t('Collection'))}</h3><p class="muted small">${esc(t('Each achievement has four levels. Once reached, a level is kept forever.'))}</p></div></div>
      <ol class="tiers">${LEVELS.map((name, i) => tier(name, i + 1, data.list)).join('')}</ol></div>
    <div class="awards">${inOrder.map((a) => achievementCard(a, since)).join('')}</div>`;
}
