/**
 * @file Renderer of the "Contributions" section (data: scripts/analyzers/user/contributions.js).
 */

import { calendar } from '../core/charts.js';
import { count, t } from '../core/i18n.js';
import { card, kpis } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const k = data.kinds;
  const note = data.source === 'graphql' ? t('last 12 months, public contributions') : t('last 90 days of public events (no token available)');
  el.innerHTML = `
    ${kpis([[t('Contributions'), data.total], [t('Longest streak'), count(data.longestStreak, 'day')], [t('Current streak'), count(data.currentStreak, 'day')],
    ...(k ? [[t('Commits'), k.commits], [t('Pull requests'), k.pullRequests], [t('Issues'), k.issues], [t('Reviews'), k.reviews]] : [])])}
    ${card(t('Contribution calendar'), calendar(data.days), note)}`;
}
